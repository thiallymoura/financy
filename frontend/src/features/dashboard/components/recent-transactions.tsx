import { Plus } from 'lucide-react';

import { FeedbackState } from '@/components/shared/feedback-state';
import { TransactionIndicator } from '@/components/shared/transaction-indicator';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useTransactionModal } from '@/features/transactions/transaction-modal-context';
import { formatBrl, formatCivilDate } from '@/lib/format-finance';

import type { RecentTransaction } from '../dashboard-operations';
import {
  DashboardCategoryIcon,
  DashboardCategoryTag,
} from './category-presentation';
import { WidgetHeader } from './widget-header';

export function RecentTransactions({
  transactions,
}: {
  transactions: RecentTransaction[];
}) {
  const { openTransaction } = useTransactionModal();
  return (
    <Card className="min-w-0 lg:col-span-2">
      <WidgetHeader
        title="Transações recentes"
        action="Ver todas"
        to="/transacoes"
      />
      {transactions.length === 0 ? (
        <div className="p-4 sm:p-6">
          <FeedbackState
            state="empty"
            message="Nenhuma transação registrada ainda."
          />
        </div>
      ) : (
        <ul aria-label="Transações recentes" className="divide-y divide-border">
          {transactions.map(
            ({ id, category, description, date, amount, type }) => (
              <li
                key={id}
                className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-center gap-x-3 gap-y-2 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,9rem)_minmax(0,9rem)] sm:px-6"
              >
                <div className="col-span-2 flex min-w-0 items-center gap-3 sm:col-span-1">
                  <DashboardCategoryIcon category={category} />
                  <div className="min-w-0">
                    <p className="wrap-anywhere text-copy font-medium">
                      {description}
                    </p>
                    <time
                      dateTime={date}
                      className="block text-label text-muted-foreground"
                    >
                      <span aria-hidden="true">{formatCivilDate(date)}</span>
                      <span className="sr-only">
                        {formatCivilDate(date, false)}
                      </span>
                    </time>
                  </div>
                </div>
                <div className="min-w-0 sm:justify-self-center">
                  <DashboardCategoryTag category={category} />
                </div>
                <div className="flex min-w-0 items-center justify-end gap-2 text-right">
                  <span className="min-w-0 wrap-anywhere text-label font-medium tabular-nums">
                    {type === 'INCOME' ? '+ ' : '− '}
                    {formatBrl(amount)}
                  </span>
                  <TransactionIndicator type={type} compact />
                </div>
              </li>
            ),
          )}
        </ul>
      )}
      <footer className="grid justify-items-center gap-1 border-t border-border p-3">
        <Button
          data-transaction-trigger
          size="small"
          variant="secondary"
          onClick={(event) => openTransaction(event.currentTarget)}
          className="border-0 bg-transparent text-primary"
        >
          <Plus aria-hidden="true" />
          Nova transação
        </Button>
      </footer>
    </Card>
  );
}
