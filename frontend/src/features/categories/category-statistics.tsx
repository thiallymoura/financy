import { ArrowDownUp, Tag } from 'lucide-react';
import type { ReactNode } from 'react';

import { Card } from '@/components/ui/card';
import {
  categoryColorStyles,
  categoryIconComponents,
  type CategoryColor,
  type CategoryIcon,
} from '@/lib/category-catalog';

import type { CategoryStatistics as Statistics } from './category-operations';

const count = new Intl.NumberFormat('pt-BR');

function Statistic({
  label,
  children,
  icon,
}: {
  label: string;
  children: ReactNode;
  icon: ReactNode;
}) {
  return (
    <Card className="flex min-h-[106px] min-w-0 items-start gap-4 p-6">
      {icon}
      <div className="relative flex min-w-0 flex-col">
        <dt className="order-2 mt-1 text-caption tracking-wide text-muted-foreground uppercase">
          {label}
        </dt>
        <dd className="order-1 wrap-anywhere text-amount font-bold">
          {children}
        </dd>
      </div>
    </Card>
  );
}

export function CategoryStatistics({ statistics }: { statistics: Statistics }) {
  const mostUsed = statistics.mostUsedCategory;
  const iconKey = mostUsed?.category.icon;
  const colorKey = mostUsed?.category.color;
  const Icon =
    iconKey && Object.hasOwn(categoryIconComponents, iconKey)
      ? categoryIconComponents[iconKey as CategoryIcon]
      : Tag;
  const tint =
    colorKey && Object.hasOwn(categoryColorStyles, colorKey)
      ? categoryColorStyles[colorKey as CategoryColor].glyph
      : 'text-muted-foreground';
  return (
    <dl className="grid min-w-0 gap-6 md:grid-cols-3">
      <Statistic
        label="Total de categorias"
        icon={
          <Tag
            aria-hidden="true"
            className="size-6 shrink-0 text-secondary-foreground"
          />
        }
      >
        {count.format(statistics.totalCategories)}
      </Statistic>
      <Statistic
        label="Total de transações"
        icon={
          <ArrowDownUp
            aria-hidden="true"
            className="size-6 shrink-0 text-category-purple-base"
          />
        }
      >
        {count.format(statistics.totalTransactions)}
      </Statistic>
      <Statistic
        label="Categoria mais utilizada"
        icon={<Icon aria-hidden="true" className={`size-6 shrink-0 ${tint}`} />}
      >
        {mostUsed ? (
          <>
            {mostUsed.category.title}
            <span className="sr-only">
              , {mostUsed.transactionCount}{' '}
              {mostUsed.transactionCount === 1 ? 'transação' : 'transações'}
            </span>
          </>
        ) : (
          'Sem movimentações'
        )}
      </Statistic>
    </dl>
  );
}
