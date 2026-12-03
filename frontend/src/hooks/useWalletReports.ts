import { useCallback } from 'react';
import { postApicoreGraphql } from '../api/apicoreReports';
import { useAuth } from '../contexts/AuthContext';
import { useClinic } from '../contexts/ClinicContext';
import { useReportSection } from './useReportSection';

export interface WalletEntry {
  entryId: string;
  transactionNumber: string;
  type: string;
  status: string;
  amount: number | null;
  comment: string | null;
  walletBalanceAfter: number | null;
  mainAccountID: string;
  walletAccount: string | null;
  senderName: string | null;
  senderPhone: string | null;
  recipientName: string | null;
  recipientPhone: string | null;
  createddate_myanmar: string;
}

export interface CustomerWalletBalance {
  customerId: string;
  name: string;
  phoneNumber: string | null;
  balance: number | null;
  transactionCount: number;
  lastActivity: string | null;
  needsReview: boolean;
}

export interface ClinicWalletBalance {
  accountId: string;
  name: string;
  balance: number | null;
}

export interface WalletBalanceOverview {
  customerLiability: number | null;
  clinicBalance: number | null;
  totalBalance: number | null;
  otherWalletCount: number;
  otherBalance: number | null;
  clinicWallets: ClinicWalletBalance[];
}

export interface WalletBalanceReport extends WalletBalanceOverview {
  customers: CustomerWalletBalance[];
}

interface WalletFilter {
  fromDay?: string;
  toDay?: string;
  customerId?: string;
  ownerName?: string;
  clinicWalletId?: string;
}

const ledgerQuery = `query WalletLedger($clinicId: String!, $fromDay: String, $toDay: String, $customerId: String, $ownerName: String, $clinicWalletId: String) {
  result: biWalletLedger(clinicId: $clinicId, fromDay: $fromDay, toDay: $toDay, customerId: $customerId, ownerName: $ownerName, clinicWalletId: $clinicWalletId) {
    entryId transactionNumber type status amount: balance comment walletBalanceAfter
    mainAccountID walletAccount: mainAccountName senderName senderPhone recipientName recipientPhone createddate_myanmar
  }
}`;
const summaryQuery = `query CustomerWalletSummary($clinicId: String!, $toDay: String!, $customerId: String, $ownerName: String) {
  result: biCustomerWalletSummary(clinicId: $clinicId, toDay: $toDay, customerId: $customerId, ownerName: $ownerName) {
    name balance
  }
}`;

const clinicBalancesQuery = `query ClinicWalletBalance($clinicId: String!, $toDay: String!, $clinicWalletId: String!) {
  result: biClinicWalletBalances(clinicId: $clinicId, toDay: $toDay, clinicWalletId: $clinicWalletId) { name balance }
}`;

const balanceReportQuery = `query WalletBalanceReport($clinicId: String!, $toDay: String!) {
  result: biWalletBalanceReport(clinicId: $clinicId, toDay: $toDay) {
    customerLiability clinicBalance totalBalance otherWalletCount otherBalance
    clinicWallets { accountId name balance }
    customers { customerId name phoneNumber balance transactionCount lastActivity needsReview }
  }
}`;

function useWalletQuery<T>(query: string, { fromDay, toDay, customerId, ownerName, clinicWalletId }: WalletFilter) {
  const { currentClinic } = useClinic();
  const { getAccessToken } = useAuth();
  const clinicId = currentClinic?.id;
  const load = useCallback(async (signal: AbortSignal) => {
    if (!clinicId) throw new Error('Select a clinic.');
    const accessToken = await getAccessToken();
    if (!accessToken) throw new Error('Your session has expired. Please sign in again.');
    const data = await postApicoreGraphql<{ result: T }>({
      query, variables: { clinicId, fromDay, toDay, customerId, ownerName, clinicWalletId }, accessToken, signal,
    });
    if (data.result == null) throw new Error('The wallet report could not be loaded.');
    return data.result;
  }, [clinicId, getAccessToken, query, fromDay, toDay, customerId, ownerName, clinicWalletId]);
  return useReportSection(load);
}

export const useWalletLedger = (filter: WalletFilter) => useWalletQuery<WalletEntry[]>(ledgerQuery, filter);
export const useWalletHistoryBalance = (filter: WalletFilter & { toDay: string }) =>
  useWalletQuery<Pick<CustomerWalletBalance, 'name' | 'balance'>[]>(filter.clinicWalletId ? clinicBalancesQuery : summaryQuery, filter);
export const useWalletBalanceReport = (toDay: string) => useWalletQuery<WalletBalanceReport>(balanceReportQuery, { toDay });
