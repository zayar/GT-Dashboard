import { utils, type WorkBook } from 'xlsx';
import type { CustomerWalletBalance, WalletEntry } from '../hooks/useWalletReports';
import { summarizeWalletAccounts } from './walletAccountReport';

function workbook(name: string, rows: (string | number | null)[][]): WorkBook {
  const book = utils.book_new();
  const sheet = utils.aoa_to_sheet(rows);
  sheet['!cols'] = rows[0].map(header => ({ wch: Math.max(20, String(header).length + 2) }));
  utils.book_append_sheet(book, sheet, name);
  return book;
}

export function buildWalletLedgerWorkbook(records: WalletEntry[]) {
  return workbook('Wallet Transactions', [
    ['Date (MMT)', 'Transaction Number', 'Type', 'Direction', 'Amount (MMK)', 'Wallet Account',
      'Balance After (MMK)', 'Comment', 'Sender Name', 'Sender Phone', 'Recipient Name', 'Recipient Phone'],
    ...records.map(row => [row.createddate_myanmar, row.transactionNumber, row.type, row.status,
      row.amount === null ? null : row.status === 'OUT' ? -Math.abs(row.amount) : row.amount,
      row.walletAccount, row.walletBalanceAfter, row.comment, row.senderName, row.senderPhone, row.recipientName, row.recipientPhone]),
  ]);
}

export function buildCustomerWalletWorkbook(records: CustomerWalletBalance[], asOf: string) {
  const summary = summarizeWalletAccounts(records);
  return workbook('Customer Wallet Summary', [
    ['Customer', 'Phone Number', 'Closing Balance (MMK)', 'Transactions', 'Last Activity (MMT)', 'Balance As Of (MMT)'],
    ...records.map(row => [row.name, row.phoneNumber, row.balance, row.transactionCount, row.lastActivity, asOf]),
    ['Total customer wallet liability', null, summary.invalidBalanceAccounts ? null : summary.totalBalance, null, null, asOf],
  ]);
}
