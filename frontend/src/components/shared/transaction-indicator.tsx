import { CircleArrowDown, CircleArrowUp } from 'lucide-react';

export function TransactionIndicator({
  type,
  compact = false,
}: {
  type: 'INCOME' | 'EXPENSE';
  compact?: boolean;
}) {
  const income = type === 'INCOME';
  const Icon = income ? CircleArrowUp : CircleArrowDown;

  return (
    <span
      className={
        income
          ? 'inline-flex items-center gap-2 text-label text-positive'
          : 'inline-flex items-center gap-2 text-label text-destructive'
      }
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span className={compact ? 'sr-only' : undefined}>
        {income ? 'Entrada' : 'Saída'}
      </span>
    </span>
  );
}
