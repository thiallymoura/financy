const integer = new Intl.NumberFormat('pt-BR', { useGrouping: true });
const monthName = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function formatBrl(decimal: string): string {
  const [whole, cents] = decimal.replace(/^-/, '').split('.');
  const magnitude = BigInt(whole);
  const negative =
    decimal.startsWith('-') && (magnitude !== 0n || cents !== '00');

  return (
    (negative ? '-' : '') + 'R$\u00a0' + integer.format(magnitude) + ',' + cents
  );
}

export function formatCivilDate(date: string, shortYear = true): string {
  const [year, month, day] = date.split('-');
  return [day, month, shortYear ? year.slice(-2) : year].join('/');
}

export function formatReferenceMonth(month: string): string {
  return monthName.format(new Date(month + '-01T00:00:00Z'));
}
