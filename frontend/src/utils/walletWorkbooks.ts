import { utils, type WorkBook } from 'xlsx';
import type { CustomerWalletBalance, WalletBalanceOverview, WalletEntry } from '../hooks/useWalletReports';
import { summarizeWalletAccounts } from './walletAccountReport';

function workbook(name: string, rows: (string | number | null)[][], headers = rows[0]): WorkBook {
  const book = utils.book_new();
  const sheet = utils.aoa_to_sheet(rows);
  sheet['!cols'] = headers.map(header => ({ wch: Math.max(20, String(header).length + 2) }));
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

interface WalletExportContext {
  overview: WalletBalanceOverview;
  clinic: string;
  asOfDay: string;
  refreshedAt: string | null;
  search: string;
}

export function buildCustomerWalletWorkbook(records: CustomerWalletBalance[], context: WalletExportContext) {
  const { overview, clinic, asOfDay, refreshedAt, search } = context;
  const rows: (string | number | null)[][] = [
    ['Clinic', clinic], ['Balance as of (MMT)', asOfDay],
    ['Customer wallet liability (MMK)', overview.customerLiability],
    ['Clinic wallet balance (MMK)', overview.clinicBalance],
    ['Total wallet balance (MMK)', overview.totalBalance],
    ...overview.clinicWallets.map(wallet => ['Clinic wallet owner', wallet.name, wallet.balance]),
  ];
  if (overview.otherWalletCount) rows.push(['Included in total · Other wallets (MMK)', overview.otherBalance]);
  if (refreshedAt) rows.push(['Last refreshed (MMT)', refreshedAt]);
  if (overview.totalBalance === null) rows.push(['Affected totals are unavailable because a wallet balance is unknown.']);
  if (search) rows.push(['Customer search', search]);

  const headers = ['Customer', 'Phone Number', 'Closing Balance (MMK)', 'Transactions', 'Last Activity (MMT)', 'Balance As Of (MMT)'];
  rows.push([], headers);
  for (const row of records) rows.push([row.name, row.phoneNumber, row.balance, row.transactionCount, row.lastActivity, asOfDay]);
  const matching = summarizeWalletAccounts(records);
  rows.push([search ? 'Matching customers subtotal' : 'Total customer wallet liability', null,
    search ? (matching.invalidBalanceAccounts ? null : matching.totalBalance) : overview.customerLiability, null, null, asOfDay]);
  const book = workbook('Customer Wallet Summary', rows, headers);
  const sheet = book.Sheets['Customer Wallet Summary'];
  sheet['!cols']![0] = { wch: 43 };
  sheet['!cols']![1] = { wch: 30 };
  for (const cell of Object.values(sheet)) {
    if (cell?.t === 'n') cell.z = Number.isInteger(cell.v) ? '#,##0' : '#,##0.00';
  }
  return book;
}
