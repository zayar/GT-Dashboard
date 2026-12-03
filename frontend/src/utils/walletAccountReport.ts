import { parseWalletNumber } from './walletTransactionReport';

export interface WalletAccountSummaryInput {
  balance: string | number | null;
  needsReview?: boolean;
}

export const summarizeWalletAccounts = (accounts: WalletAccountSummaryInput[]) => {
  let totalBalance = 0;
  let fundedAccounts = 0;
  let zeroBalanceAccounts = 0;
  let invalidBalanceAccounts = 0;
  let needsReviewAccounts = 0;

  accounts.forEach(account => {
    const balance = parseWalletNumber(account.balance);
    if (account.needsReview || balance === null) needsReviewAccounts += 1;
    if (balance === null) {
      invalidBalanceAccounts += 1;
      return;
    }

    totalBalance += balance;
    if (balance > 0) fundedAccounts += 1;
    if (balance === 0) zeroBalanceAccounts += 1;
  });

  return {
    totalAccounts: accounts.length,
    totalBalance,
    fundedAccounts,
    zeroBalanceAccounts,
    invalidBalanceAccounts,
    needsReviewAccounts,
  };
};
