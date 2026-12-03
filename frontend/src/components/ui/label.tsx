import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

export function Label({ className, ...props }: ComponentProps<'label'>) {
  return (
    <label
      {...props}
      className={cn('text-label font-medium text-gray-700', className)}
    />
  );
}
