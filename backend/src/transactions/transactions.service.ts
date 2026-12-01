import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { PublicGraphqlError } from '../common/graphql-error.js';
import { validateInput } from '../common/validate-input.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateTransactionInput } from './inputs/create-transaction.input.js';
import type { TransactionFilterInput } from './inputs/transaction-filter.input.js';
import type { UpdateTransactionInput } from './inputs/update-transaction.input.js';
import type { TransactionPage } from './models/transaction-page.js';
import type { Transaction } from './models/transaction.js';
import {
  newestTransactionsFirst,
  toTransaction,
  transactionSelect,
} from './transaction-projection.js';
import {
  createTransactionSchema,
  listTransactionsSchema,
  transactionIdSchema,
  updateTransactionSchema,
} from './transaction-validation.js';

const categoryOwnerConstraint = z.object({
  driverAdapterError: z.object({
    cause: z.object({
      constraint: z.object({
        index: z.literal('transactions_category_owner_fkey'),
      }),
    }),
  }),
});

function rethrowTransactionError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') {
      throw new PublicGraphqlError('Transação não encontrada.', 'NOT_FOUND');
    }
    if (
      error.code === 'P2003' &&
      categoryOwnerConstraint.safeParse(error.meta).success
    ) {
      throw new PublicGraphqlError(
        'Categoria inválida para esta transação.',
        'BAD_USER_INPUT',
        ['categoryId'],
      );
    }
  }
  throw error;
}

@Injectable()
export class TransactionsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(
    userId: string,
    input: TransactionFilterInput | null | undefined,
    requestedPage: number,
    requestedPageSize: number,
  ): Promise<TransactionPage> {
    const { filter, page, pageSize } = validateInput(listTransactionsSchema, {
      filter: input,
      page: requestedPage,
      pageSize: requestedPageSize,
    });
    const where: Prisma.TransactionWhereInput = {
      userId,
      ...(filter?.description && {
        description: {
          contains: filter.description.replace(/[\\%_]/g, '\\$&'),
          mode: 'insensitive',
        },
      }),
      ...(filter?.type && { type: filter.type }),
      ...(filter?.categoryId && { categoryId: filter.categoryId }),
      ...(filter?.period && { date: filter.period }),
    };

    return this.prisma.$transaction(
      async (db) => {
        const totalCount = await db.transaction.count({ where });
        const totalPages = Math.ceil(totalCount / pageSize);
        const items =
          page <= totalPages
            ? await db.transaction.findMany({
                where,
                orderBy: newestTransactionsFirst,
                skip: (page - 1) * pageSize,
                take: pageSize,
                select: transactionSelect,
              })
            : [];
        return {
          items: items.map(toTransaction),
          page,
          pageSize,
          totalCount,
          totalPages,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async create(
    userId: string,
    input: CreateTransactionInput,
  ): Promise<Transaction> {
    const data = validateInput(createTransactionSchema, input);
    try {
      const record = await this.prisma.transaction.create({
        data: { ...data, userId },
        select: transactionSelect,
      });
      return toTransaction(record);
    } catch (error) {
      rethrowTransactionError(error);
    }
  }

  async update(
    userId: string,
    id: string,
    input: UpdateTransactionInput,
  ): Promise<Transaction> {
    const where = { ...validateInput(transactionIdSchema, { id }), userId };
    const data = validateInput(updateTransactionSchema, input);
    try {
      const record = await this.prisma.transaction.update({
        where,
        data,
        select: transactionSelect,
      });
      return toTransaction(record);
    } catch (error) {
      rethrowTransactionError(error);
    }
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const where = { ...validateInput(transactionIdSchema, { id }), userId };
    try {
      await this.prisma.transaction.delete({ where, select: { id: true } });
      return true;
    } catch (error) {
      rethrowTransactionError(error);
    }
  }
}
