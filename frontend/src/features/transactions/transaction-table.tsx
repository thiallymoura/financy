import { PencilLine, Trash2 } from 'lucide-react';

import { TransactionIndicator } from '@/components/shared/transaction-indicator';
import { Button } from '@/components/ui/button';
import {
  DashboardCategoryIcon,
  DashboardCategoryTag,
} from '@/features/dashboard/components/category-presentation';
import { formatBrl, formatCivilDate } from '@/lib/format-finance';

import type { Transaction } from './transaction-operations';

export function TransactionTable({
  items,
  onEdit,
  onDelete,
}: {
  items: Transaction[];
  onEdit: (opener: HTMLElement, transaction: Transaction) => void;
  onDelete: (opener: HTMLElement, transaction: Transaction) => void;
}) {
  return (
    <div
      className="relative overflow-x-auto rounded-t-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      role="region"
      aria-label="Tabela de transações"
      tabIndex={0}
    >
      <table className="w-full min-w-[740px] table-fixed text-label">
        <colgroup>
          <col className="w-[33%]" />
          <col className="w-[13%]" />
          <col className="w-[16%]" />
          <col className="w-[11%]" />
          <col className="w-[17%]" />
          <col className="w-[10%] min-w-20" />
        </colgroup>
        <thead className="text-caption font-medium tracking-wide text-muted-foreground uppercase">
          <tr className="h-14 border-b border-border">
            <th scope="col" className="px-6 text-left font-medium">
              Descrição
            </th>
            <th scope="col" className="px-2 text-center font-medium">
              Data
            </th>
            <th scope="col" className="px-2 text-center font-medium">
              Categoria
            </th>
            <th scope="col" className="px-2 text-center font-medium">
              Tipo
            </th>
            <th scope="col" className="px-3 text-right font-medium">
              Valor
            </th>
            <th scope="col" className="pr-4 text-right font-medium lg:pr-6">
              Ações
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((transaction) => {
            const { id, description, date, category, type, amount } =
              transaction;
            return (
              <tr key={id} className="h-[72px]">
                <td className="py-3 pr-2 pl-6">
                  <div className="flex min-w-0 items-center gap-4">
                    <DashboardCategoryIcon category={category} />
                    <span className="wrap-anywhere text-copy font-medium">
                      {description}
                    </span>
                  </div>
                </td>
                <td className="px-2 py-3 text-center whitespace-nowrap text-muted-foreground">
                  <time dateTime={date}>
                    <span aria-hidden="true">{formatCivilDate(date)}</span>
                    <span className="sr-only">
                      {formatCivilDate(date, false)}
                    </span>
                  </time>
                </td>
                <td className="px-2 py-3 text-center">
                  <DashboardCategoryTag category={category} />
                </td>
                <td className="px-2 py-3 text-center whitespace-nowrap">
                  <TransactionIndicator type={type} />
                </td>
                <td className="px-3 py-3 text-right font-semibold tabular-nums">
                  <span className="wrap-anywhere">
                    {type === 'INCOME' ? '+ ' : '− '}
                    {formatBrl(amount)}
                  </span>
                </td>
                <td className="py-3 pr-4 lg:pr-6">
                  <div className="flex justify-end gap-2">
                    <Button
                      aria-label={`Excluir ${description}`}
                      tooltip="Excluir"
                      variant="icon-destructive"
                      size="square"
                      onClick={(event) =>
                        onDelete(event.currentTarget, transaction)
                      }
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                    <Button
                      aria-label={`Editar ${description}`}
                      tooltip="Editar"
                      variant="icon"
                      size="square"
                      data-transaction-edit={id}
                      onClick={(event) =>
                        onEdit(event.currentTarget, transaction)
                      }
                    >
                      <PencilLine aria-hidden="true" />
                    </Button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
