import type { ComponentProps } from 'react';

import { Field } from '@/components/shared/field';
import { formatBrl } from '@/lib/format-finance';

import { splitBrlInput } from './transaction-schemas';

type TransactionAmountFieldProps = Pick<
  ComponentProps<typeof Field>,
  'name' | 'ref' | 'onBlur' | 'error'
> & {
  value: string;
  onChange: (value: string) => void;
};

function formatAmount(whole: string, cents: string) {
  return formatBrl(whole + '.' + cents).replace(/^R\$\s*/, '');
}

function readAmount(text: string) {
  const raw = text.trim().replace(/^R\$\s*/, '');
  const parts = splitBrlInput(raw);
  return parts ? formatAmount(parts.whole, parts.cents) : raw;
}

function editAmount(raw: string, previous: string, event: InputEvent) {
  if (event.data === '.' || event.data === ',') return previous;
  if (previous && !splitBrlInput(previous)) {
    return /^\d+$/.test(raw) ? formatCents(raw, event) : readAmount(raw);
  }
  if (/[^\d.,]/.test(raw)) return raw;
  return formatCents(raw, event);
}

function formatCents(raw: string, event: InputEvent) {
  const digits = raw.replace(/[.,]/g, '').replace(/^0+(?=\d)/, '');
  if (!digits || (digits === '0' && event.inputType.startsWith('delete'))) {
    return '';
  }
  if (digits.length > 15) return raw;

  const padded = digits.padStart(3, '0');
  return formatAmount(padded.slice(0, -2), padded.slice(-2));
}

export function TransactionAmountField({
  value,
  onChange,
  ...props
}: TransactionAmountFieldProps) {
  function apply(input: HTMLInputElement, next: string) {
    input.value = next;
    input.setSelectionRange(next.length, next.length);
    if (next !== value) onChange(next);
  }

  return (
    <Field
      {...props}
      label="Valor"
      inputMode="numeric"
      placeholder="0,00"
      icon={<span className="text-label">R$</span>}
      value={value}
      onChange={(event) => {
        const input = event.currentTarget;
        const edit = event.nativeEvent;
        const typing =
          edit instanceof InputEvent &&
          (edit.inputType === 'insertText' ||
            edit.inputType.startsWith('delete'));
        apply(
          input,
          typing
            ? editAmount(input.value, value, edit)
            : readAmount(input.value),
        );
      }}
      onPaste={(event) => {
        event.preventDefault();
        const text = event.clipboardData.getData('text');
        if (!text.trim()) return;
        apply(event.currentTarget, readAmount(text));
      }}
    />
  );
}
