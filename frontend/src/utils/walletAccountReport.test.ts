import { describe, expect, it } from 'vitest';
import { summarizeWalletAccounts } from './walletAccountReport';

describe('wallet account report', () => {
  it('keeps unknown balances distinct from zero', () => {
    const summary = summarizeWalletAccounts([{ balance: null }, { balance: '0' }, { balance: 20 }]);
    expect(summary.invalidBalanceAccounts).toBe(1);
    expect(summary.needsReviewAccounts).toBe(1);
    expect(summary.zeroBalanceAccounts).toBe(1);
    expect(summary.totalBalance).toBe(20);
  });

  it('summarizes the verified De Novo wallet balances without double counting', () => {
    const summary = summarizeWalletAccounts([
      { balance: '299850000' },
      { balance: '150000' },
      { balance: '1000' },
      ...Array.from({ length: 10 }, () => ({ balance: '0' })),
      { balance: '0', needsReview: true },
      { balance: '0', needsReview: true },
    ]);

    expect(summary.totalAccounts).toBe(15);
    expect(summary.totalBalance).toBe(300001000);
    expect(summary.fundedAccounts).toBe(3);
    expect(summary.zeroBalanceAccounts).toBe(12);
    expect(summary.needsReviewAccounts).toBe(2);
    expect(summary.invalidBalanceAccounts).toBe(0);
  });
});
