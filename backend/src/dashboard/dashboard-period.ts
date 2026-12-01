export const DASHBOARD_CLOCK = Symbol('DASHBOARD_CLOCK');
export type DashboardClock = () => Date;

const recifeMonth = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Recife',
  year: 'numeric',
  month: '2-digit',
});

export function getDashboardPeriod(now: Date) {
  const parts = recifeMonth.formatToParts(now);
  const year = Number(parts.find(({ type }) => type === 'year')?.value);
  const month = Number(parts.find(({ type }) => type === 'month')?.value);
  const formatMonth = (year: number, month: number) =>
    String(year).padStart(4, '0') + '-' + String(month).padStart(2, '0');

  const current = formatMonth(year, month);
  const next =
    month === 12 ? formatMonth(year + 1, 1) : formatMonth(year, month + 1);
  return { month: current, startDate: current + '-01', endDate: next + '-01' };
}
