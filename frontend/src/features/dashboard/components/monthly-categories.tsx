import { FeedbackState } from '@/components/shared/feedback-state';
import { Card } from '@/components/ui/card';
import { formatBrl } from '@/lib/format-finance';

import type { MonthlyCategory } from '../dashboard-operations';
import { DashboardCategoryTag } from './category-presentation';
import { WidgetHeader } from './widget-header';

export function MonthlyCategories({
  categories,
  period,
  hasHistory,
}: {
  categories: MonthlyCategory[];
  period: string;
  hasHistory: boolean;
}) {
  return (
    <Card className="min-w-0">
      <WidgetHeader
        title="Categorias"
        action="Gerenciar"
        to="/categorias"
        detail={period + ' · Volume movimentado'}
      />
      {categories.length === 0 ? (
        <div className="p-4 sm:p-6">
          <FeedbackState
            state="empty"
            message={
              hasHistory
                ? 'Nenhuma movimentação em ' + period + '.'
                : 'As categorias aparecem aqui quando você registra movimentações.'
            }
          />
        </div>
      ) : (
        <ul
          aria-label="Resumo mensal por categorias"
          className="grid gap-4 p-4 sm:p-6"
        >
          {categories.map(({ category, transactionCount, volume }) => (
            <li
              key={category.id}
              className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,7rem)] items-center gap-2"
            >
              <div className="min-w-0">
                <DashboardCategoryTag category={category} />
              </div>
              <span className="text-right text-label text-muted-foreground">
                {transactionCount} {transactionCount === 1 ? 'item' : 'itens'}
              </span>
              <span className="min-w-0 wrap-anywhere text-right text-label font-medium tabular-nums">
                {formatBrl(volume)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
