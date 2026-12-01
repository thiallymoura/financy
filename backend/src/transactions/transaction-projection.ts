import type { Prisma } from '../generated/prisma/client.js';
import type { Transaction } from './models/transaction.js';

export const transactionSelect = {
  id: true,
  description: true,
  type: true,
  date: true,
  amount: true,
  category: { select: { id: true, title: true, icon: true, color: true } },
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.TransactionSelect;

export const newestTransactionsFirst = [
  { date: 'desc' },
  { id: 'desc' },
] satisfies Prisma.TransactionOrderByWithRelationInput[];

export function toTransaction({
  amount,
  date,
  ...transaction
}: Prisma.TransactionGetPayload<{
  select: typeof transactionSelect;
}>): Transaction {
  return {
    ...transaction,
    amount: amount.toFixed(2),
    date: date.toISOString().slice(0, 10),
  };
}
