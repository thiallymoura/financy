import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  newestTransactionsFirst,
  toTransaction,
  transactionSelect,
} from '../transactions/transaction-projection.js';
import type { TransactionCategory } from '../transactions/models/transaction-category.js';
import {
  DASHBOARD_CLOCK,
  getDashboardPeriod,
  type DashboardClock,
} from './dashboard-period.js';
import type { Dashboard } from './models/dashboard.js';

const dashboardListLimit = 5;

type FinancialTotals = {
  totalBalance: Prisma.Decimal;
  monthlyIncome: Prisma.Decimal;
  monthlyExpenses: Prisma.Decimal;
};

type CategoryVolumeRow = TransactionCategory & {
  transactionCount: number;
  volume: Prisma.Decimal;
};

@Injectable()
export class DashboardService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(DASHBOARD_CLOCK) private readonly now: DashboardClock,
  ) {}

  async get(userId: string): Promise<Dashboard> {
    const { month, startDate, endDate } = getDashboardPeriod(this.now());
    const inMonth = Prisma.sql`occurred_on >= ${startDate}::date AND occurred_on < ${endDate}::date`;
    const [[totals], recentTransactions, categoryVolumes] =
      await this.prisma.$transaction(
        [
          this.prisma.$queryRaw<FinancialTotals[]>`
          SELECT
            COALESCE(SUM(CASE WHEN type = 'INCOME' THEN amount ELSE -amount END), 0) AS "totalBalance",
            COALESCE(SUM(amount) FILTER (WHERE type = 'INCOME' AND ${inMonth}), 0) AS "monthlyIncome",
            COALESCE(SUM(amount) FILTER (WHERE type = 'EXPENSE' AND ${inMonth}), 0) AS "monthlyExpenses"
          FROM transactions
          WHERE user_id = ${userId}::uuid
        `,
          this.prisma.transaction.findMany({
            where: { userId },
            orderBy: newestTransactionsFirst,
            take: dashboardListLimit,
            select: transactionSelect,
          }),
          this.prisma.$queryRaw<CategoryVolumeRow[]>`
          SELECT c.id, c.title, c.icon, c.color,
                 COUNT(*)::integer AS "transactionCount", SUM(t.amount) AS volume
          FROM transactions AS t
          JOIN categories AS c ON c.id = t.category_id AND c.user_id = t.user_id
          WHERE t.user_id = ${userId}::uuid AND ${inMonth}
          GROUP BY c.id, c.title, c.icon, c.color
          ORDER BY volume DESC, c.title ASC, c.id ASC
          LIMIT ${dashboardListLimit}
        `,
        ],
        { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
      );

    return {
      month,
      totalBalance: totals.totalBalance.toFixed(2),
      monthlyIncome: totals.monthlyIncome.toFixed(2),
      monthlyExpenses: totals.monthlyExpenses.toFixed(2),
      recentTransactions: recentTransactions.map(toTransaction),
      monthlyCategorySummary: categoryVolumes.map(
        ({ transactionCount, volume, ...category }) => ({
          category,
          transactionCount,
          volume: volume.toFixed(2),
        }),
      ),
    };
  }
}
