import { describe, expect, it } from 'vitest';
import {
  buildTherapistRows,
  getTherapistReportPeriod,
} from './therapistReport';

describe('therapist report periods', () => {
  it('uses the selected calendar month instead of a rolling 30-day window', () => {
    const period = getTherapistReportPeriod({
      filterType: 'monthly',
      selectedDate: new Date(2026, 6, 21),
      customStartDate: null,
      customEndDate: null,
    });

    expect(period?.startDate.getFullYear()).toBe(2026);
    expect(period?.startDate.getMonth()).toBe(6);
    expect(period?.startDate.getDate()).toBe(1);
    expect(period?.endDate.getMonth()).toBe(6);
    expect(period?.endDate.getDate()).toBe(31);
  });
});

describe('branch therapist roster', () => {
  const roster = [
    { id: '1', name: 'No appointments', image: null, status: 'ACTIVE' },
    { id: '2', name: 'With appointments', image: 'roster.png', status: 'ACTIVE' },
    { id: '3', name: 'Inactive therapist', image: null, status: 'INACTIVE' },
  ];

  it('keeps the roster when the period is empty or the counts are loading', () => {
    expect(buildTherapistRows(roster, []).map(row => [row.name, row.bookingCount])).toEqual(
      roster.map(row => [row.name, 0]),
    );
    expect(buildTherapistRows(roster, null).map(row => row.bookingCount)).toEqual([null, null, null]);
  });

  it('adds date counts and retains historical names without changing roster photos', () => {
    const rows = buildTherapistRows(roster, [
      { name: 'With appointments', image: 'historical.png', bookingCount: 2 },
      { name: 'Former therapist', image: null, bookingCount: 1 },
    ]);
    expect(rows.map(({ name, bookingCount }) => [name, bookingCount])).toEqual([
      ['No appointments', 0], ['With appointments', 2], ['Inactive therapist', 0], ['Former therapist', 1],
    ]);
    expect(rows[1].image).toBe('roster.png');
  });
});
