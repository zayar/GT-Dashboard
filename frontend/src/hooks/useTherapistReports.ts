import { useCallback } from 'react';
import { postApicoreGraphql } from '../api/apicoreReports';
import { useAuth } from '../contexts/AuthContext';
import { useClinic } from '../contexts/ClinicContext';
import { useReportSection } from './useReportSection';

export interface TherapistRosterEntry {
  id: string;
  name: string;
  image: string | null;
  status: string;
}

export interface TherapistCount {
  name: string;
  image: string | null;
  bookingCount: number;
}

export interface TherapistAppointment {
  bookingId: string | null;
  therapistName: string;
  helperName: string | null;
  service: string | null;
  customer: string | null;
  date: string;
}

export interface TherapistServiceMonth {
  service_name: string;
  month: string;
  count: number;
}

export interface TherapistCustomerMonth {
  customer_name: string;
  customer_phone: string | null;
  month: string;
  visit_count: number;
}

export interface TherapistServiceRecord {
  checkin_time: string;
  checkin_timestamp: number;
  service_date: string;
  month: string;
  service: string;
  customer_name: string;
  customer_phone: string | null;
}

export interface TherapistProfile {
  name: string;
  image: string | null;
  total_services: number;
  total_active_days: number;
  unique_customers: number;
  first_service_date: string | null;
  last_service_date: string | null;
  servicesByMonth: TherapistServiceMonth[];
  customersByMonth: TherapistCustomerMonth[];
  serviceRecords: TherapistServiceRecord[];
}

const rosterQuery = `query TherapistRoster($clinicId: String!) {
  result: biTherapistRoster(clinicId: $clinicId) { id name image status }
}`;
const countsQuery = `query TherapistCounts($clinicId: String!, $fromDay: String!, $toDay: String!) {
  result: biTherapistCounts(clinicId: $clinicId, fromDay: $fromDay, toDay: $toDay) { name image bookingCount }
}`;
const appointmentsQuery = `query TherapistAppointments($clinicId: String!, $fromDay: String!, $toDay: String!, $name: String) {
  result: biTherapistAppointments(clinicId: $clinicId, fromDay: $fromDay, toDay: $toDay, therapistName: $name) {
    bookingId therapistName helperName service customer date
  }
}`;
const profileQuery = `query TherapistProfile($clinicId: String!, $name: String!) {
  result: biTherapistProfile(clinicId: $clinicId, name: $name) {
    name image total_services total_active_days unique_customers first_service_date last_service_date
    servicesByMonth { service_name month count }
    customersByMonth { customer_name customer_phone month visit_count }
    serviceRecords { checkin_time checkin_timestamp service_date month service customer_name customer_phone }
  }
}`;

interface QueryFilter {
  fromDay?: string;
  toDay?: string;
  name?: string;
}

function useTherapistQuery<T>(query: string, { fromDay, toDay, name }: QueryFilter, enabled: boolean, refresh = 0) {
  const { currentClinic } = useClinic();
  const { getAccessToken } = useAuth();
  const clinicId = currentClinic?.id;
  const load = useCallback(async (signal: AbortSignal) => {
    const accessToken = await getAccessToken();
    if (!accessToken) throw new Error('Your session has expired. Please sign in again.');
    const data = await postApicoreGraphql<{ result: T }>({
      query, variables: { clinicId, fromDay, toDay, name }, accessToken, signal,
    });
    return data.result;
  }, [clinicId, fromDay, getAccessToken, name, query, toDay]);
  return useReportSection(clinicId && enabled ? load : null, refresh);
}

export const useTherapistRoster = (refresh: number) =>
  useTherapistQuery<TherapistRosterEntry[]>(rosterQuery, {}, true, refresh);

export const useTherapistCounts = (filter: QueryFilter, refresh: number) =>
  useTherapistQuery<TherapistCount[]>(countsQuery, filter, Boolean(filter.fromDay && filter.toDay), refresh);

export const useTherapistAppointments = (filter: QueryFilter, refresh: number) =>
  useTherapistQuery<TherapistAppointment[]>(appointmentsQuery, filter, Boolean(filter.fromDay && filter.toDay), refresh);

export const useTherapistProfile = (name: string | undefined) =>
  useTherapistQuery<TherapistProfile | null>(profileQuery, { name }, Boolean(name));
