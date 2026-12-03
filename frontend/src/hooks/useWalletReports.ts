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

interface WalletFilter {
  fromDay?: string;
  toDay?: string;
  customerId?: string;
  ownerName?: string;
}

const ledgerQuery = `query WalletLedger($clinicId: String!, $fromDay: String, $toDay: String, $customerId: String, $ownerName: String) {
  rows: biWalletLedger(clinicId: $clinicId, fromDay: $fromDay, toDay: $toDay, customerId: $customerId, ownerName: $ownerName) {
    entryId transactionNumber type status amount: balance comment walletBalanceAfter
    mainAccountID walletAccount: mainAccountName senderName senderPhone recipientName recipientPhone createddate_myanmar
  }
}`;
const summaryQuery = `query CustomerWalletSummary($clinicId: String!, $toDay: String!, $customerId: String, $ownerName: String) {
  rows: biCustomerWalletSummary(clinicId: $clinicId, toDay: $toDay, customerId: $customerId, ownerName: $ownerName) {
    customerId name phoneNumber balance transactionCount lastActivity needsReview
  }
}`;

function useWalletRows<T>(query: string, { fromDay, toDay, customerId, ownerName }: WalletFilter) {
  const { currentClinic } = useClinic();
  const { getAccessToken } = useAuth();
  const clinicId = currentClinic?.id;
  const load = useCallback(async (signal: AbortSignal) => {
    if (!clinicId) throw new Error('Select a clinic.');
    const accessToken = await getAccessToken();
    if (!accessToken) throw new Error('Your session has expired. Please sign in again.');
    const data = await postApicoreGraphql<{ rows: T[] }>({
      query, variables: { clinicId, fromDay, toDay, customerId, ownerName }, accessToken, signal,
    });
    if (!Array.isArray(data.rows)) throw new Error('The wallet report could not be loaded.');
    return data.rows;
  }, [clinicId, getAccessToken, query, fromDay, toDay, customerId, ownerName]);
  return useReportSection(load);
}

export const useWalletLedger = (filter: WalletFilter) => useWalletRows<WalletEntry>(ledgerQuery, filter);
export const useCustomerWalletSummary = (filter: WalletFilter & { toDay: string }) =>
  useWalletRows<CustomerWalletBalance>(summaryQuery, filter);
