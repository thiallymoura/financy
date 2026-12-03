import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

export function Separator({ className, ...props }: ComponentProps<'hr'>) {
  return (
    <hr
      {...props}
      className={cn('border-0 border-t border-border', className)}
    />
  );
}
