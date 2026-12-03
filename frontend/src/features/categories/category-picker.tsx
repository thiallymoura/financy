import { Check } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';

import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export function CategoryPicker({
  label,
  options,
  register,
  error,
  columns,
}: {
  label: string;
  options: { key: string; name: string; content: ReactNode }[];
  register: UseFormRegisterReturn;
  error?: string;
  columns: string;
}) {
  const errorId = useId();
  return (
    <fieldset className="min-w-0">
      <legend
        className={cn(
          'mb-2 text-label font-medium',
          error && 'text-destructive',
        )}
      >
        {label}
      </legend>
      <div className={cn('grid grid-cols-4 gap-2', columns)}>
        {options.map(({ key, name, content }) => (
          <Tooltip key={key} label={name}>
            <label data-choice className="relative min-w-0">
              <input
                type="radio"
                value={key}
                className="peer sr-only"
                aria-label={name}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                {...register}
              />
              <span
                className="relative flex items-center justify-center rounded-control border border-input bg-card p-1 text-muted-foreground transition-colors hover:bg-muted peer-checked:border-primary peer-checked:bg-muted peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:opacity-50 [&_svg]:shrink-0"
                aria-hidden="true"
              >
                {content}
                <span className="absolute -top-1 -right-1 hidden rounded-full bg-primary p-0.5 text-primary-foreground [label:has(input:checked)_&]:block">
                  <Check className="size-2.5" />
                </span>
              </span>
            </label>
          </Tooltip>
        ))}
      </div>
      {error && (
        <p id={errorId} className="mt-2 text-caption text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
