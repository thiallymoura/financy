import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

export function Badge({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      {...props}
      className={cn(
        'inline-flex max-w-full items-center rounded-full bg-gray-200 px-2.5 py-1 text-caption font-medium text-gray-700',
        className,
      )}
    />
  );
}
