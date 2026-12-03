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

  it('exports the clinic-wide balances above the filtered customer rows and subtotal', () => {
    const customer = { customerId: 'a', name: 'A', phoneNumber: '09001', balance: 70.5, transactionCount: 3,
      lastActivity: '2026-12-02 15:00:00', needsReview: false };
    const context = { clinic: 'Clinic A', asOfDay: '2026-12-02', refreshedAt: '3 Dec 2026, 09:22', search: '09001',
      overview: { clinicWallets: [{ accountId: 'one', name: 'Wallet owner', balance: 50 }], customerLiability: 200.5,
        clinicBalance: 50, totalBalance: 260.5, otherBalance: 10, otherWalletCount: 1 } };
    const book = buildCustomerWalletWorkbook([customer], context);
    const sheet = read(write(book, { type: 'buffer', bookType: 'xlsx' })).Sheets['Customer Wallet Summary'];
    const rows = utils.sheet_to_json<(string | number)[]>(sheet, { header: 1 });
    expect(rows.slice(0, 5)).toEqual([['Clinic', 'Clinic A'], ['Balance as of (MMT)', '2026-12-02'],
      ['Customer wallet liability (MMK)', 200.5], ['Clinic wallet balance (MMK)', 50], ['Total wallet balance (MMK)', 260.5]]);
    expect(rows).toContainEqual(['Customer search', '09001']);
    expect(rows).toContainEqual(['Included in total · Other wallets (MMK)', 10]);
    expect(rows).toContainEqual(['A', '09001', 70.5, 3, customer.lastActivity, '2026-12-02']);
    expect(rows[rows.length - 1]).toEqual(expect.arrayContaining(['Matching customers subtotal', 70.5, '2026-12-02']));
    const empty = buildCustomerWalletWorkbook([], context).Sheets['Customer Wallet Summary'];
    expect(utils.sheet_to_json<unknown[]>(empty, { header: 1 }).slice(-1)[0][2]).toBe(0);
    const unknown = buildCustomerWalletWorkbook([{ ...customer, balance: null }], {
      ...context, overview: { ...context.overview, customerLiability: null, totalBalance: null },
    }).Sheets['Customer Wallet Summary'];
    expect(unknown.B3).toBeUndefined();
    expect(unknown.B5).toBeUndefined();
    expect(utils.sheet_to_json<unknown[]>(unknown, { header: 1 }).slice(-1)[0][2]).toBeUndefined();
  });
});
