import { PencilLine, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DashboardCategoryIcon,
  DashboardCategoryTag,
} from '@/features/dashboard/components/category-presentation';

import type { CategoryOption } from './category-operations';

export function CategoryCard({
  category,
  onEdit,
  onDelete,
}: {
  category: CategoryOption;
  onEdit: (trigger: HTMLElement) => void;
  onDelete: (trigger: HTMLElement) => void;
}) {
  const { title, description, transactionCount } = category;
  return (
    <Card className="flex min-h-[226px] min-w-0 flex-col gap-4 p-6">
      <div className="flex items-start justify-between gap-2">
        <DashboardCategoryIcon category={category} />
        <div className="flex gap-2">
          <Button
            size="square"
            variant="icon-destructive"
            tooltip="Excluir"
            aria-label={`Excluir ${title}`}
            onClick={(event) => onDelete(event.currentTarget)}
          >
            <Trash2 aria-hidden="true" />
          </Button>
          <Button
            size="square"
            variant="icon"
            tooltip="Editar"
            aria-label={`Editar ${title}`}
            onClick={(event) => onEdit(event.currentTarget)}
          >
            <PencilLine aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div className="min-w-0">
        <h2 className="wrap-anywhere text-copy font-semibold">{title}</h2>
        {description && (
          <p className="mt-1 wrap-anywhere text-label text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      <div className="mt-auto flex min-w-0 items-center justify-between gap-2">
        <DashboardCategoryTag category={category} />
        <span className="shrink-0 text-label text-muted-foreground">
          {transactionCount} {transactionCount === 1 ? 'item' : 'itens'}
        </span>
      </div>
    </Card>
  );
}
