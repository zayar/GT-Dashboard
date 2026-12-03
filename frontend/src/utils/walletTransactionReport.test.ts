import { describe, expect, it } from 'vitest';
import {
  walletToday,
  walletFilterDay,
  formatMyanmarWalletDateTime,
  formatSignedMmk,
  getMyanmarWalletDateKey,
  summarizeWalletTransactions,
} from './walletTransactionReport';

describe('wallet transaction report', () => {
  it('treats the source date as a Myanmar wall-clock value without timezone shifting', () => {
    const source = '2026-07-08 16:49:56';
    expect(getMyanmarWalletDateKey(source)).toBe('2026-07-08');
    expect(formatMyanmarWalletDateTime(source)).toBe('Jul 8, 2026, 4:49 PM');
  });

  it('formats ledger direction without changing the source amount', () => {
    expect(formatSignedMmk('150000.00', 'IN')).toBe('+150,000 MMK');
    expect(formatSignedMmk('150000.00', 'OUT')).toBe('−150,000 MMK');
  });

  it('does not double-count paired ledger entries as separate transfers', () => {
    const summary = summarizeWalletTransactions([
      { transactionNumber: 'A', status: 'OUT', amount: '150000' },
      { transactionNumber: 'A', status: 'IN', amount: '150000' },
      { transactionNumber: 'B', status: 'OUT', amount: '300000' },
      { transactionNumber: 'B', status: 'IN', amount: '300000' },
    ]);

    expect(summary.ledgerEntryCount).toBe(4);
    expect(summary.uniqueTransactions).toBe(2);
    expect(summary.incomingAmount).toBe(450000);
    expect(summary.outgoingAmount).toBe(450000);
    expect(summary.invalidAmountCount).toBe(0);
  });

  it('opens the report on the Myanmar calendar day at the UTC date boundary', () => {
    expect(walletToday(new Date('2026-12-02T17:29:59.999Z'))).toBe('2026-12-02');
    expect(walletToday(new Date('2026-12-02T17:30:00.000Z'))).toBe('2026-12-03');
    expect(walletFilterDay(new Date(2026, 11, 1))).toBe('2026-12-01');
    expect(walletFilterDay(null)).toBeUndefined();
  });
});
