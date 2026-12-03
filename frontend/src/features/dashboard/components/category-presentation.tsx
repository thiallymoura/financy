import { Tag } from 'lucide-react';

import { CategoryIconTile } from '@/components/shared/category-icon';
import { CategoryTag } from '@/components/shared/category-tag';
import { Badge } from '@/components/ui/badge';
import {
  categoryColorStyles,
  categoryIconComponents,
  type CategoryColor,
  type CategoryIcon,
} from '@/lib/category-catalog';

import type { DashboardCategory } from '../dashboard-operations';

function isKnownColor(color: string): color is CategoryColor {
  return Object.hasOwn(categoryColorStyles, color);
}

function isKnownIcon(icon: string): icon is CategoryIcon {
  return Object.hasOwn(categoryIconComponents, icon);
}

export function DashboardCategoryTag({
  category,
}: {
  category: DashboardCategory;
}) {
  const name = <span className="min-w-0 wrap-anywhere">{category.title}</span>;
  return isKnownColor(category.color) ? (
    <CategoryTag color={category.color}>{name}</CategoryTag>
  ) : (
    <Badge>{name}</Badge>
  );
}

export function DashboardCategoryIcon({
  category,
}: {
  category: DashboardCategory;
}) {
  if (isKnownColor(category.color) && isKnownIcon(category.icon)) {
    return <CategoryIconTile color={category.color} icon={category.icon} />;
  }

  return (
    <span
      aria-hidden="true"
      className="inline-flex size-10 shrink-0 items-center justify-center rounded-control bg-gray-200 text-muted-foreground"
    >
      <Tag className="size-4" />
    </span>
  );
}
