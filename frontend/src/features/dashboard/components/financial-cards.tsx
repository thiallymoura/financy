import { CircleArrowDown, CircleArrowUp, Wallet } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { formatBrl } from '@/lib/format-finance';
import { cn } from '@/lib/utils';

import type { DashboardData } from '../dashboard-operations';

const indicators = [
  {
    field: 'totalBalance',
    label: 'Saldo total',
    icon: Wallet,
    iconClass: 'text-category-purple-dark',
  },
  {
    field: 'monthlyIncome',
    label: 'Receitas do mês',
    icon: CircleArrowUp,
    iconClass: 'text-positive',
  },
  {
    field: 'monthlyExpenses',
    label: 'Despesas do mês',
    icon: CircleArrowDown,
    iconClass: 'text-destructive',
  },
] as const;

export function FinancialCards({
  data,
  period,
}: {
  data: Pick<
    DashboardData,
    'totalBalance' | 'monthlyIncome' | 'monthlyExpenses'
  >;
  period: string;
}) {
  return (
    <dl className="grid gap-4 sm:grid-cols-3 lg:gap-6">
      {indicators.map(({ field, label, icon: Icon, iconClass }) => (
        <Card
          key={field}
          className="grid min-h-[118px] min-w-0 content-center gap-3 p-4 lg:p-6"
        >
          <dt className="flex items-center gap-2 text-caption tracking-wide text-muted-foreground uppercase">
            <Icon
              aria-hidden="true"
              className={cn('size-4 shrink-0', iconClass)}
            />
            {label}
            {field !== 'totalBalance' && (
              <span className="sr-only"> ({period})</span>
            )}
          </dt>
          <dd className="wrap-anywhere text-amount font-bold tabular-nums">
            {formatBrl(data[field])}
          </dd>
        </Card>
      ))}
    </dl>
  );
}
