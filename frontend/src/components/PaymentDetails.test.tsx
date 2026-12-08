import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { SalesDetailRecord } from '../api/apicoreSalesReports';
import PaymentDetails from './PaymentDetails';

const sources = vi.hoisted(() => ({ graphql: vi.fn(), reportSection: vi.fn() }));

vi.mock('../api/apicoreReports', async (importOriginal) => ({
  ...await importOriginal<typeof import('../api/apicoreReports')>(),
  postApicoreGraphql: sources.graphql,
}));
vi.mock('../hooks/useReportSection', () => ({ useReportSection: sources.reportSection }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ getAccessToken: async () => 'fixture-token' }) }));
vi.mock('../contexts/ClinicContext', () => {
  const branch = { id: 'branch-a', code: 'A', name: 'Branch A', currency: 'MMK' };
  return { useClinic: () => ({ currentClinic: branch, reportBranches: [branch] }) };
});

describe('Sales Details', () => {
  it('loads and displays PASS and split payments for the selected branch', async () => {
    const date = '2026-12-07T03:00:00Z';
    const invoice = (id: string, method: string, amount: number, payments: [string, number][]) => ({
      id,
      order_id: id,
      member_id: 'fixture-member',
      status: 'ACTIVE',
      created_at: date,
      payment_method: method,
      payment_status: 'PAID',
      total: amount,
      net_total: amount,
      payments: payments.map(([paymentMethod, paymentAmount], index) => ({
        id: `${id}-${index}`,
        payment_method: paymentMethod,
        payment_amount: paymentAmount,
        payment_date: date,
      })),
    });
    sources.graphql.mockResolvedValue({
      orders: [
        invoice('SO-PASS', 'PASS', 130000, [['PASS', 130000]]),
        invoice('SO-CASH-PASS', 'SPLIT', 36000, [['CASH', 6000], ['PASS', 30000]]),
      ],
      aggregateOrder: { _count: { id: 2 } },
    });
    sources.reportSection.mockReturnValue({ loading: true, data: null, error: null });

    const page = <StaticRouter location="/payment-details"><PaymentDetails /></StaticRouter>;
    renderToStaticMarkup(page);
    const load = sources.reportSection.mock.calls[0][0] as (signal: AbortSignal) => Promise<SalesDetailRecord[]>;
    const records = await load(new AbortController().signal);

    expect(sources.graphql).toHaveBeenCalledWith(expect.objectContaining({
      variables: expect.objectContaining({
        where: expect.objectContaining({ clinic_id: { equals: 'branch-a' } }),
      }),
    }));
    expect(records.map(row => [row.PaymentMethod, row.SplitPayment, row.PaymentAmount])).toEqual([
      ['PASS', null, 130000],
      ['CASH', 'SPLIT', 6000],
      ['PASS', 'SPLIT', 30000],
    ]);
    sources.reportSection.mockReturnValue({ loading: false, data: records, error: null });

    const html = renderToStaticMarkup(page);
    expect(html).toContain('Split Payment');
    expect(html.match(/>SPLIT<\/td>/g)).toHaveLength(2);
    expect(html.match(/>PASS<\/td>/g)).toHaveLength(4);
    expect(html.match(/>36,000 MMK<\/td>/g)).toHaveLength(1);
  });
});
