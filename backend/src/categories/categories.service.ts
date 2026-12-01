import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { PublicGraphqlError } from '../common/graphql-error.js';
import { validateInput } from '../common/validate-input.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  categoryIdSchema,
  createCategorySchema,
  updateCategorySchema,
} from './category-validation.js';
import type { CreateCategoryInput } from './inputs/create-category.input.js';
import type { UpdateCategoryInput } from './inputs/update-category.input.js';
import type { CategoryStatistics } from './models/category-statistics.js';
import type { Category } from './models/category.js';

const categorySelect = {
  id: true,
  title: true,
  description: true,
  icon: true,
  color: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { transactions: true } },
} satisfies Prisma.CategorySelect;

const categoryInUse = z.object({
  driverAdapterError: z.object({
    cause: z.object({
      constraint: z.object({
        index: z.literal('transactions_category_owner_fkey'),
      }),
    }),
  }),
});

function toCategory({
  _count,
  ...category
}: Prisma.CategoryGetPayload<{
  select: typeof categorySelect;
}>): Category {
  return { ...category, transactionCount: _count.transactions };
}

function rethrowCategoryError(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2025'
  ) {
    throw new PublicGraphqlError('Categoria não encontrada.', 'NOT_FOUND');
  }
  throw error;
}

@Injectable()
export class CategoriesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<Category[]> {
    const records = await this.prisma.category.findMany({
      where: { userId },
      orderBy: [{ title: 'asc' }, { id: 'asc' }],
      select: categorySelect,
    });
    return records.map(toCategory);
  }

  async statistics(userId: string): Promise<CategoryStatistics> {
    const [totalCategories, totalTransactions, mostUsed] =
      await this.prisma.$transaction(
        [
          this.prisma.category.count({ where: { userId } }),
          this.prisma.transaction.count({ where: { userId } }),
          this.prisma.category.findFirst({
            where: { userId, transactions: { some: { userId } } },
            orderBy: [
              { transactions: { _count: 'desc' } },
              { title: 'asc' },
              { id: 'asc' },
            ],
            select: {
              id: true,
              title: true,
              icon: true,
              color: true,
              _count: { select: { transactions: true } },
            },
          }),
        ],
        { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
      );
    if (!mostUsed) {
      return { totalCategories, totalTransactions, mostUsedCategory: null };
    }
    const { _count, ...category } = mostUsed;
    return {
      totalCategories,
      totalTransactions,
      mostUsedCategory: { category, transactionCount: _count.transactions },
    };
  }

  async create(userId: string, input: CreateCategoryInput): Promise<Category> {
    const data = validateInput(createCategorySchema, input);
    const record = await this.prisma.category.create({
      data: { ...data, userId },
      select: categorySelect,
    });
    return toCategory(record);
  }

  async update(
    userId: string,
    id: string,
    input: UpdateCategoryInput,
  ): Promise<Category> {
    const where = { ...validateInput(categoryIdSchema, { id }), userId };
    const data = validateInput(updateCategorySchema, input);
    try {
      const record = await this.prisma.category.update({
        where,
        data,
        select: categorySelect,
      });
      return toCategory(record);
    } catch (error) {
      rethrowCategoryError(error);
    }
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const where = { ...validateInput(categoryIdSchema, { id }), userId };
    try {
      await this.prisma.category.delete({ where, select: { id: true } });
      return true;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003' &&
        categoryInUse.safeParse(error.meta).success
      ) {
        throw new PublicGraphqlError(
          'Esta categoria possui transações vinculadas e não pode ser excluída.',
          'CONFLICT',
          undefined,
          'CATEGORY_IN_USE',
        );
      }
      rethrowCategoryError(error);
    }
  }
}
