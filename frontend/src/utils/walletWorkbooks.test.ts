import { describe, expect, it } from 'vitest';
import { read, write, utils } from 'xlsx';
import type { WalletEntry } from '../hooks/useWalletReports';
import { buildCustomerWalletWorkbook, buildWalletLedgerWorkbook } from './walletWorkbooks';

describe('wallet Excel reports', () => {
  it('exports signed movements and their individual balances, preserving long transaction numbers and phone text', () => {
    const entry: WalletEntry = {
      entryId: 'one', transactionNumber: '0012179627275444722', type: 'Transfer', status: 'IN',
      amount: 970000, walletBalanceAfter: 970000, mainAccountID: 'a', walletAccount: 'Customer',
      comment: '', senderName: 'Clinic', senderPhone: '09001', recipientName: 'Customer',
      recipientPhone: '09002', createddate_myanmar: '2026-12-03 11:09:00',
    };
    const book = buildWalletLedgerWorkbook([entry, { ...entry, entryId: 'two', status: 'OUT', walletBalanceAfter: 0 }]);
    const sheet = read(write(book, { type: 'buffer', bookType: 'xlsx' })).Sheets['Wallet Transactions'];
    expect(sheet.B2).toMatchObject({ t: 's', v: entry.transactionNumber });
    expect(sheet.J2).toMatchObject({ t: 's', v: '09001' });
    expect([sheet.E2.v, sheet.G2.v, sheet.E3.v, sheet.G3.v]).toEqual([970000, 970000, -970000, 0]);
  });

  it('exports the selected customers, as-of day and the sum of their closing balances', () => {
    const customer = { customerId: 'a', name: 'A', phoneNumber: '09001', balance: 70.5, transactionCount: 3,
      lastActivity: '2026-12-02 15:00:00', needsReview: false };
    const book = buildCustomerWalletWorkbook([customer, { ...customer, customerId: 'b', name: 'B', balance: 0 }], '2026-12-02');
    const sheet = read(write(book, { type: 'buffer', bookType: 'xlsx' })).Sheets['Customer Wallet Summary'];
    expect(utils.sheet_to_json(sheet, { header: 1 })).toMatchObject([
      expect.any(Array), ['A', '09001', 70.5, 3, customer.lastActivity, '2026-12-02'],
      ['B', '09001', 0, 3, customer.lastActivity, '2026-12-02'],
      expect.arrayContaining(['Total customer wallet liability', 70.5, '2026-12-02']),
    ]);
    expect(buildCustomerWalletWorkbook([{ ...customer, balance: null }], '2026-12-02')
      .Sheets['Customer Wallet Summary'].C3).toBeUndefined();
  });
});
