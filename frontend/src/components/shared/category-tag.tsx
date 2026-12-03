import type { ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import {
  categoryColorStyles,
  type CategoryColor,
} from '@/lib/category-catalog';

export function CategoryTag({
  color,
  children,
}: {
  color: CategoryColor;
  children: ReactNode;
}) {
  return <Badge className={categoryColorStyles[color].tag}>{children}</Badge>;
}
