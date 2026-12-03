import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

import { Tooltip } from './tooltip';

const buttonStyles = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-control text-label font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-primary-foreground not-disabled:hover:bg-primary-hover not-disabled:active:bg-primary-hover',
        secondary:
          'border border-input bg-secondary text-secondary-foreground not-disabled:hover:bg-secondary-hover not-disabled:active:bg-secondary-hover',
        destructive:
          'bg-destructive text-white not-disabled:hover:bg-category-red-dark not-disabled:active:bg-category-red-dark',
        icon: 'border border-input bg-secondary text-secondary-foreground not-disabled:hover:bg-secondary-hover not-disabled:active:bg-secondary-hover',
        'icon-destructive':
          'border border-input bg-secondary text-destructive not-disabled:hover:bg-category-red-light not-disabled:active:bg-category-red-light',
      },
      size: {
        medium: 'min-h-control px-4 py-2',
        small: 'min-h-control-sm px-3 py-1',
        square: 'size-icon-control',
      },
    },
    defaultVariants: { variant: 'primary', size: 'medium' },
  },
);

type Variants = VariantProps<typeof buttonStyles>;
type ButtonProps = ComponentProps<'button'> &
  Variants & { tooltip?: string } & (
    | { asChild?: false; loading?: boolean }
    | { asChild: true; loading?: never; disabled?: never }
  );

export function Button({
  asChild,
  variant,
  size,
  loading,
  tooltip,
  disabled,
  className,
  children,
  type = 'button',
  ...buttonProps
}: ButtonProps) {
  const styles = cn(buttonStyles({ variant, size }), className);

  const button = asChild ? (
    <Slot {...buttonProps} className={styles}>
      {children}
    </Slot>
  ) : (
    <button
      {...buttonProps}
      type={type}
      className={styles}
      disabled={disabled || loading}
      aria-busy={loading || buttonProps['aria-busy']}
    >
      {loading && (
        <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />
      )}
      {children}
    </button>
  );
  return tooltip ? <Tooltip label={tooltip}>{button}</Tooltip> : button;
}
