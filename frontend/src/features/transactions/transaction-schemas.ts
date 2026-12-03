import { z } from 'zod';

import type {
  Transaction,
  TransactionInput,
  TransactionPeriod,
} from './transaction-operations';

export function splitBrlInput(value: string) {
  const text = value.trim().replace(/^R\$\s*/, '');
  const match = /^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(text);
  if (!match) return;
  const whole = match[1].replaceAll('.', '').replace(/^0+(?=\d)/, '');
  const cents = (match[2] ?? '').padEnd(2, '0');
  if (whole.length > 13) return;
  return { whole, cents };
}

export function parseBrlInput(value: string): string | undefined {
  const parts = splitBrlInput(value);
  if (!parts || (parts.whole === '0' && parts.cents === '00')) return;
  return parts.whole + '.' + parts.cents;
}

export function isCivilDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000'))
    return false;
  const date = new Date(value + 'T00:00:00Z');
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export const transactionSchema = z.object({
  type: z.enum(['EXPENSE', 'INCOME']),
  description: z
    .string()
    .trim()
    .refine((text) => {
      const length = [...text].length;
      return length >= 1 && length <= 240 && !text.includes('\u0000');
    }, 'Informe uma descrição válida com até 240 caracteres.'),
  date: z.string().refine(isCivilDate, 'Informe uma data válida.'),
  amount: z.string().transform((text, context) => {
    const amount = parseBrlInput(text);
    if (amount) return amount;
    context.addIssue({
      code: 'custom',
      message:
        'Informe um valor entre R$ 0,01 e R$ 9.999.999.999.999,99, com até duas casas decimais.',
    });
    return z.NEVER;
  }),
  categoryId: z.uuid({ error: 'Selecione uma categoria.' }),
}) satisfies z.ZodType<TransactionInput>;

export type TransactionFormValues = z.input<typeof transactionSchema>;

export function transactionInput(transaction: Transaction): TransactionInput {
  const { type, description, date, amount, category } = transaction;
  return { type, description, date, amount, categoryId: category.id };
}

export function changedFields(
  input: TransactionInput,
  original: TransactionInput,
) {
  return Object.fromEntries(
    Object.entries(input).filter(
      ([key, value]) => original[key as keyof TransactionInput] !== value,
    ),
  ) as Partial<TransactionInput>;
}

const recifeMonthFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Recife',
  year: 'numeric',
  month: '2-digit',
});

export function currentRecifeMonth(now = new Date()): string {
  const parts = recifeMonthFormat.formatToParts(now);
  return (
    parts.find(({ type }) => type === 'year')!.value.padStart(4, '0') +
    '-' +
    parts.find(({ type }) => type === 'month')!.value
  );
}

export function shiftMonth(month: string, offset: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const index = year * 12 + monthNumber - 1 + offset;
  return (
    String(Math.floor(index / 12)).padStart(4, '0') +
    '-' +
    String((index % 12) + 1).padStart(2, '0')
  );
}

export function monthPeriod(month: string): TransactionPeriod {
  return { startDate: month + '-01', endDate: shiftMonth(month, 1) + '-01' };
}
