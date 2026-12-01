import { describe, expect, it } from 'vitest';
import { getDashboardPeriod } from './dashboard-period.js';

describe('período mensal do Dashboard em Recife', () => {
  it.each([
    ['2026-12-01T02:59:59.999Z', '2026-11', '2026-11-01', '2026-12-01'],
    ['2026-12-01T03:00:00.000Z', '2026-12', '2026-12-01', '2027-01-01'],
    ['2027-01-01T02:59:59.999Z', '2026-12', '2026-12-01', '2027-01-01'],
    ['2027-01-01T03:00:00.000Z', '2027-01', '2027-01-01', '2027-02-01'],
    ['2028-02-29T12:00:00.000Z', '2028-02', '2028-02-01', '2028-03-01'],
  ])('determina o mês de %s', (instant, month, startDate, endDate) => {
    expect(getDashboardPeriod(new Date(instant))).toEqual({
      month,
      startDate,
      endDate,
    });
  });
});
