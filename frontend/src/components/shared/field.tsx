import { useId, type ComponentProps, type ReactNode } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export type FieldProps = ComponentProps<typeof Input> & {
  label: string;
  help?: string;
  error?: string;
  icon?: ReactNode;
  trailing?: ReactNode;
};

export function Field({
  id,
  label,
  help,
  error,
  icon,
  trailing,
  className,
  ...props
}: FieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helpId = help ? inputId + '-help' : undefined;
  const errorId = error ? inputId + '-error' : undefined;
  const describedBy = [props['aria-describedby'], helpId, errorId]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="grid min-w-0 gap-2">
      <Label
        htmlFor={inputId}
        className={error ? 'text-destructive' : undefined}
      >
        {label}
      </Label>
      <div className="relative min-w-0">
        {icon && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-gray-500 [&_svg]:size-4"
          >
            {icon}
          </span>
        )}
        <Input
          {...props}
          id={inputId}
          aria-invalid={error ? true : props['aria-invalid']}
          aria-describedby={describedBy || undefined}
          className={cn(icon && 'pl-10', trailing && 'pr-12', className)}
        />
        {trailing && (
          <span className="absolute inset-y-0 right-2 flex items-center">
            {trailing}
          </span>
        )}
      </div>
      {help && (
        <p id={helpId} className="text-caption text-muted-foreground">
          {help}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-caption text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
