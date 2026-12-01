import { z } from 'zod';
import { postgresText } from '../common/validate-input.js';
import { Prisma } from '../generated/prisma/client.js';
import { TransactionType } from '../generated/prisma/enums.js';

const finalCivilDate = '9999-12-31';
const calendarEnd = '10000-01-01';

function toUtcDate(value: string): Date {
  return new Date(value + 'T00:00:00.000Z');
}

const civilDate = z
  .string()
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/)
  .refine((value) => {
    const date = toUtcDate(value);
    return (
      !value.startsWith('0000') &&
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  });

const transactionFields = {
  description: postgresText.trim().refine((value) => {
    const length = [...value].length;
    return length >= 1 && length <= 240;
  }),
  type: z.enum(TransactionType),
  date: civilDate.transform(toUtcDate),
  amount: z
    .string()
    .regex(/^[0-9]{1,13}(?:\.[0-9]{1,2})?$(?!\s)/)
    .refine((value) => /[1-9]/.test(value))
    .transform((value) => new Prisma.Decimal(value)),
  categoryId: z.uuid(),
};

export const createTransactionSchema = z.strictObject(transactionFields);

export const updateTransactionSchema = z
  .strictObject(transactionFields)
  .partial()
  .refine((value) => Object.values(value).some((field) => field !== undefined));

export const transactionIdSchema = z.object({ id: z.uuid() });

const periodSchema = z
  .object({
    startDate: civilDate,
    endDate: z.union([civilDate, z.literal(calendarEnd)]),
  })
  .refine(
    ({ startDate, endDate }) => endDate === calendarEnd || startDate < endDate,
  )
  .transform(({ startDate, endDate }) => ({
    gte: toUtcDate(startDate),
    // The exclusive limit after year 9999 is equivalent to this inclusive DATE bound.
    ...(endDate === calendarEnd
      ? { lte: toUtcDate(finalCivilDate) }
      : { lt: toUtcDate(endDate) }),
  }));

export const listTransactionsSchema = z.object({
  filter: z
    .object({
      description: postgresText.trim().nullish(),
      type: transactionFields.type.nullish(),
      categoryId: transactionFields.categoryId.nullish(),
      period: periodSchema.nullish(),
    })
    .nullish(),
  page: z.int().min(1).max(2_147_483_647),
  pageSize: z.int().min(1).max(100),
});
