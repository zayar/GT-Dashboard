import type { TherapistCount, TherapistRosterEntry } from '../hooks/useTherapistReports';
import { getStaffReportPeriod, type StaffFilterType } from './staffReportPeriod';

export type TherapistFilterType = StaffFilterType;
export const getTherapistReportPeriod = getStaffReportPeriod;

export interface TherapistRow {
  id: string;
  name: string;
  image: string | null;
  status?: string;
  bookingCount: number | null;
}

export function buildTherapistRows(roster: TherapistRosterEntry[], counts: TherapistCount[] | null): TherapistRow[] {
  const activity = new Map(counts?.map(row => [row.name, row]));
  const rows = new Map<string, TherapistRow>();
  for (const entry of roster) {
    // Existing warehouse activity and detail links use an exact name within a clinic.
    const earlier = rows.get(entry.name);
    if (earlier && earlier.status === 'ACTIVE') continue;
    const count = activity.get(entry.name);
    rows.set(entry.name, {
      ...entry,
      image: entry.image || count?.image || null,
      bookingCount: counts === null ? null : count?.bookingCount ?? 0,
    });
  }
  for (const entry of activity.values()) {
    if (!rows.has(entry.name)) rows.set(entry.name, { ...entry, id: `history:${entry.name}` });
  }
  return [...rows.values()];
}
