import { useState, type ComponentProps } from 'react';

import { Field } from '@/components/shared/field';
import { formatCivilDate } from '@/lib/format-finance';

type TransactionDateFieldProps = Pick<
  ComponentProps<typeof Field>,
  'name' | 'ref' | 'onBlur' | 'error'
> & {
  value: string;
  onChange: (value: string) => void;
};

export function TransactionDateField({
  value,
  onChange,
  onBlur,
  ...props
}: TransactionDateFieldProps) {
  const [segmentEditing, setSegmentEditing] = useState(false);
  return (
    <div className="relative min-w-0">
      <Field
        {...props}
        label="Data"
        type="date"
        lang="pt-BR"
        min="0001-01-01"
        max="9999-12-31"
        value={value}
        aria-describedby="transaction-date-format"
        className={segmentEditing ? undefined : 'text-transparent'}
        onKeyDown={(event) => {
          if (event.altKey && event.key === 'ArrowDown')
            setSegmentEditing(false);
          if (
            !event.altKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            /^(\d|Arrow(Left|Right|Up|Down)|Backspace|Delete)$/.test(event.key)
          ) {
            setSegmentEditing(true);
          }
        }}
        onPointerDown={() => setSegmentEditing(false)}
        onBlur={(event) => {
          setSegmentEditing(false);
          onBlur?.(event);
        }}
        onChange={(event) => {
          onChange(event.target.value);
          if (!event.target.value) setSegmentEditing(false);
        }}
      />
      {!segmentEditing && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-7 left-3 flex h-control items-center ${value ? 'text-foreground' : 'text-placeholder'}`}
        >
          {value ? formatCivilDate(value, false) : 'Selecione'}
        </span>
      )}
      <span className="sr-only" id="transaction-date-format">
        Data no formato dia, mês e ano.
      </span>
    </div>
  );
}
