import {
  categoryColorStyles,
  categoryIconComponents,
  type CategoryColor,
  type CategoryIcon,
} from '@/lib/category-catalog';
import { cn } from '@/lib/utils';

type CategoryIconTileProps = {
  color: CategoryColor;
  icon: CategoryIcon;
};

export function CategoryIconTile({ color, icon }: CategoryIconTileProps) {
  const Icon = categoryIconComponents[icon];

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-10 shrink-0 items-center justify-center rounded-control',
        categoryColorStyles[color].icon,
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}
