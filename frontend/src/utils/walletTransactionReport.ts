import { format, isValid } from 'date-fns';

export const MYANMAR_TIME_ZONE_LABEL = 'MMT (UTC+06:30)';

export interface WalletTransactionSummaryInput {
  transactionNumber: string;
  status: string;
  amount: string | number | null;
}

const MYANMAR_DATE_TIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/;

export const walletToday = (now = new Date()): string =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Yangon', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

export const walletFilterDay = (date: Date | null) => date && isValid(date) ? format(date, 'yyyy-MM-dd') : undefined;

export const parseWalletNumber = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value.replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
};

export const formatMmk = (value: string | number | null | undefined): string => {
  const parsed = parseWalletNumber(value);
  if (parsed === null) return '—';

  return `${parsed.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(parsed) ? 0 : 2,
    maximumFractionDigits: 2,
  })} MMK`;
};

export const formatSignedMmk = (
  value: string | number | null | undefined,
  status: string,
): string => {
  const parsed = parseWalletNumber(value);
  if (parsed === null) return '—';
  const prefix = status === 'OUT' ? '−' : status === 'IN' ? '+' : '';
  return `${prefix}${formatMmk(Math.abs(parsed))}`;
};

export const getMyanmarWalletDateKey = (value: string): string | null => {
  const match = MYANMAR_DATE_TIME_PATTERN.exec(value);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
};

export const formatMyanmarWalletDateTime = (value: string): string => {
  const match = MYANMAR_DATE_TIME_PATTERN.exec(value);
  if (!match) return value || '—';

  const [, year, month, day, hourText, minute] = match;
  const hour = Number(hourText);
  const displayHour = hour % 12 || 12;
  const period = hour >= 12 ? 'PM' : 'AM';
  const monthName = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ][Number(month) - 1];

  return `${monthName} ${Number(day)}, ${year}, ${displayHour}:${minute} ${period}`;
};

export const summarizeWalletTransactions = (transactions: WalletTransactionSummaryInput[]) => {
  const uniqueTransactions = new Set(transactions.map(transaction => transaction.transactionNumber)).size;
  let incomingAmount = 0;
  let outgoingAmount = 0;
  let invalidAmountCount = 0;

  transactions.forEach(transaction => {
    const amount = parseWalletNumber(transaction.amount);
    if (amount === null) {
      invalidAmountCount += 1;
      return;
    }
    if (transaction.status === 'IN') incomingAmount += amount;
    if (transaction.status === 'OUT') outgoingAmount += amount;
  });

  return {
    ledgerEntryCount: transactions.length,
    uniqueTransactions,
    incomingAmount,
    outgoingAmount,
    invalidAmountCount,
  };
};
