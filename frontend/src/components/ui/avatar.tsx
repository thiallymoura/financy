import * as AvatarPrimitive from '@radix-ui/react-avatar';

import { cn } from '@/lib/utils';

type AvatarProps = {
  initials: string;
  label?: string;
  size?: 'small' | 'large';
};

export function Avatar({ initials, label, size = 'small' }: AvatarProps) {
  return (
    <AvatarPrimitive.Root
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-300 font-medium text-foreground',
        size === 'small' ? 'size-9 text-label' : 'size-16 text-page-title',
      )}
    >
      <AvatarPrimitive.Fallback>{initials}</AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
