import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { mapSalesDetailRecords } from '../api/apicoreSalesReports';
import { buildSalesDetailDisplayRows, buildSalesDetailExportRows } from './salesDetails';

const order = {
  id: 'internal-order-key',
  order_id: 'SO-001',
  member_id: 'internal-customer-key',
  member: { name: 'Customer', member_id: '', clinic_members: [{ member_id: ' ' }] },
  created_at: '2026-11-02T03:00:00.000Z',
  status: 'ACTIVE',
  payment_method: 'SPLIT',
  payment_status: 'PAID',
  total: 101500,
  net_total: 95000,
  discount: 6500,
  payments: [
    { id: 'payment-1', payment_method: 'CASH', payment_amount: 50000, payment_date: '2026-11-02T03:00:00.000Z' },
    { id: 'payment-2', payment_method: 'KPAY', payment_amount: 40000, payment_date: '2026-11-02T03:00:00.000Z' },
    { id: 'payment-3', payment_method: 'CASH', payment_amount: 5000, payment_date: '2026-11-02T03:00:00.000Z' },
  ],
  order_items: [
    { id: 'line-1', quantity: 3, price: 35000, total: 100000, metadata: '{"discount":5000}', product_stock_item: { name: 'Product' } },
    { id: 'line-2', quantity: 1, price: 1500, total: 1500, service: { name: 'Service' } },
  ],
};

const passSplit = {
  ...order,
  payments: [order.payments[0], order.payments[1], { ...order.payments[2], payment_method: 'PASS' }],
};

describe('Sales Details table and Excel rows', () => {
  it('keeps discounts on each line and existing invoice totals only on the first row', () => {
    const rows = buildSalesDetailDisplayRows(mapSalesDetailRecords([order]), 'detailed');

    expect(rows.map(row => row.ItemDiscount)).toEqual([5000, 0, null]);
    expect(rows.map(row => row.SubTotal)).toEqual([101500, null, null]);
    expect(rows.map(row => row.Discount)).toEqual([6500, null, null]);
    expect(rows.map(row => row.InvoiceNetTotal)).toEqual([95000, null, null]);
    expect(rows.map(row => row.MemberId)).toEqual(['', '', '']);
    expect(Object.keys(rows[0]).slice(10, 13)).toEqual(['ItemPrice', 'ItemDiscount', 'ItemTotal']);
  });

  it('sums item discounts once per invoice in summary view, including Excel', () => {
    const rows = mapSalesDetailRecords([{
      ...order,
      order_items: [order.order_items[0], { ...order.order_items[1], metadata: '{"discount":"1000"}' }],
    }]);
    const summary = buildSalesDetailDisplayRows(rows, 'summary');

    expect(summary).toHaveLength(1);
    expect(summary[0].ItemDiscount).toBe(6000);
    expect(summary[0].Discount).toBe(6500);
    expect(summary[0].SubTotal).toBe(101500);
    expect(buildSalesDetailExportRows(summary)[0]['Item Discount']).toBe(6000);
  });

  it('keeps a subtotal for each branch when branches use the same invoice number', () => {
    const records = mapSalesDetailRecords([order]);
    const rows = buildSalesDetailDisplayRows([
      ...records.map(row => ({ ...row, BranchId: 'main' })),
      ...records.map(row => ({ ...row, BranchId: 'yangon', SubTotal: 0 })),
    ], 'detailed');

    expect(rows.map(row => row.SubTotal)).toEqual([101500, null, null, 0, null, null]);
    expect(buildSalesDetailExportRows(rows).map(row => row['Sub Total'])).toEqual([101500, '', '', 0, '', '']);
  });

  it('keeps the split marker in summary and when filtered to one payment method', () => {
    const records = mapSalesDetailRecords([passSplit], { includePassRedemptions: true });
    expect(buildSalesDetailDisplayRows(records, 'summary')).toMatchObject([{
      SplitPayment: 'SPLIT',
      InvoiceNetTotal: 95000,
    }]);

    const passOnlyRows = records.filter(row => row.PaymentMethod === 'PASS');
    expect(buildSalesDetailDisplayRows(passOnlyRows, 'detailed')).toMatchObject([{
      PaymentMethod: 'PASS',
      SubTotal: 101500,
    }]);
    expect(buildSalesDetailExportRows(buildSalesDetailDisplayRows(passOnlyRows, 'summary'))).toMatchObject([{
      'Payment Method': 'PASS',
      'Payment Amount': 5000,
      'Split Payment': 'SPLIT',
      'Invoice Total': 95000,
    }]);
  });

  it('writes saved tenders, split markers, and numeric item discounts into the actual XLSX workbook', () => {
    const passInvoice = {
      ...order,
      order_id: 'SO-PASS',
      payment_method: 'PASS',
      total: 130000,
      net_total: 130000,
      discount: 0,
      payments: [{ ...passSplit.payments[2], payment_amount: 130000 }],
      order_items: [],
    };
    const records = mapSalesDetailRecords([passSplit, passInvoice], { includePassRedemptions: true });
    const rows = buildSalesDetailExportRows(buildSalesDetailDisplayRows(records, 'detailed'));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Payment Details');
    const parsed = XLSX.read(XLSX.write(book, { bookType: 'xlsx', type: 'buffer' }), { type: 'buffer' });
    const exported = XLSX.utils.sheet_to_json<Record<string, unknown>>(parsed.Sheets['Payment Details'], { defval: '' });

    expect(exported.map(row => row['Member ID'])).toEqual(['', '', '', '']);
    expect(exported.map(row => row['Item Discount'])).toEqual([5000, 0, '', '']);
    expect(exported.map(row => row['Sub Total'])).toEqual([101500, '', '', 130000]);
    expect(exported.map(row => row['Discount'])).toEqual([6500, '', '', '']);
    expect(exported.map(row => [row['Payment Type'], row['Split Payment'], row['Payment Amount'], row['Invoice Total']])).toEqual([
      ['CASH', 'SPLIT', 50000, 95000],
      ['KPAY', 'SPLIT', 40000, ''],
      ['PASS', 'SPLIT', 5000, ''],
      ['PASS', '', 130000, 130000],
    ]);
    const column = Object.keys(rows[0]).indexOf('Item Discount');
    expect(parsed.Sheets['Payment Details'][XLSX.utils.encode_cell({ r: 2, c: column })].t).toBe('n');
  });
});
