import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { configureApp } from '../src/app-setup.js';
import { SessionsService } from '../src/auth/sessions.service.js';
import { DASHBOARD_CLOCK } from '../src/dashboard/dashboard-period.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { TransactionType } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { requireTestDatabaseUrl } from './test-database.js';

const origin = 'http://localhost:5173';
const defaultInstant = '2026-12-15T12:00:00.000Z';
const categoryFields = 'id title icon color';
const dashboardQuery =
  'query { dashboard { month totalBalance monthlyIncome monthlyExpenses recentTransactions { id description type date amount createdAt updatedAt category { ' +
  categoryFields +
  ' } } monthlyCategorySummary { category { ' +
  categoryFields +
  ' } transactionCount volume } } }';
const statisticsQuery =
  'query { categoryStatistics { totalCategories totalTransactions mostUsedCategory { category { ' +
  categoryFields +
  ' } transactionCount } } }';
const mutable = {
  date: '2026-12-15',
  amount: '10.00',
  description: 'Movimentação',
  type: 'INCOME',
};

describe('indicadores financeiros GraphQL', () => {
  let app: INestApplication;
  let prisma: PrismaClient<'query'>;
  const owners = new Set<string>();
  const queries: string[] = [];
  const clock = vi.fn(() => new Date(defaultInstant));
  let afterDashboardTotals: (() => Promise<void>) | undefined;
  let afterCategoryCount: (() => Promise<void>) | undefined;

  beforeAll(async () => {
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: requireTestDatabaseUrl() }),
      log: [{ emit: 'event', level: 'query' }],
    });
    prisma.$on('query', ({ query }) => queries.push(query));
    const apiPrisma = prisma.$extends({
      query: {
        async $queryRaw({ args, query }) {
          const result = await query(args);
          const afterTotals = afterDashboardTotals;
          afterDashboardTotals = undefined;
          await afterTotals?.();
          return result;
        },
        category: {
          async count({ args, query }) {
            const result = await query(args);
            const afterCount = afterCategoryCount;
            afterCategoryCount = undefined;
            await afterCount?.();
            return result;
          },
        },
      },
    });
    const { AppModule } = await import('../src/app.module.js');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(apiPrisma)
      .overrideProvider(DASHBOARD_CLOCK)
      .useValue(clock)
      .compile();
    app = module.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
  });

  beforeEach(() => {
    clock.mockReset().mockImplementation(() => new Date(defaultInstant));
  });

  afterAll(async () => {
    try {
      if (prisma && owners.size) {
        const userId = { in: [...owners] };
        await prisma.$transaction([
          prisma.transaction.deleteMany({ where: { userId } }),
          prisma.category.deleteMany({ where: { userId } }),
          prisma.session.deleteMany({ where: { userId } }),
          prisma.user.deleteMany({ where: { id: userId } }),
        ]);
      }
    } finally {
      await app?.close();
      await prisma?.$disconnect();
    }
  });

  async function account() {
    const { id } = await prisma.user.create({
      data: {
        email: 'dashboard-' + randomUUID() + '@example.test',
        passwordHash: 'fixture-hash',
        fullName: 'Pessoa fictícia',
      },
      select: { id: true },
    });
    owners.add(id);
    const token = await app.get(SessionsService).issue(id, false);
    return { id, token };
  }

  function category(userId: string, title: string, id = randomUUID()) {
    return prisma.category.create({
      data: { id, userId, title, icon: 'shopping-cart', color: 'green' },
      select: { id: true, title: true, icon: true, color: true },
    });
  }

  function transaction(
    userId: string,
    categoryId: string,
    amount: string,
    date: string,
    type: TransactionType = 'INCOME',
    id = randomUUID(),
    description = 'Movimentação',
  ) {
    return prisma.transaction.create({
      data: {
        id,
        userId,
        categoryId,
        amount,
        date: new Date(date),
        type,
        description,
        createdAt: new Date('2025-06-15T12:00:00.000Z'),
        updatedAt: new Date('2025-06-16T12:00:00.000Z'),
      },
      select: { id: true },
    });
  }

  function send(query: string, token?: string, variables?: object) {
    const operation = request(app.getHttpServer())
      .post('/graphql')
      .set('Origin', origin)
      .send({ query, variables });
    if (token) operation.set('Cookie', 'financy_session=' + token);
    return operation.expect(200);
  }

  async function data(query: string, token: string, variables?: object) {
    const response = await send(query, token, variables);
    expect(response.body.errors).toBeUndefined();
    return response.body.data;
  }

  async function dashboard(token: string) {
    return (await data(dashboardQuery, token)).dashboard;
  }

  async function statistics(token: string) {
    return (await data(statisticsQuery, token)).categoryStatistics;
  }

  it('retorna zeros, listas vazias e categoria mais utilizada nula quando aplicável', async () => {
    const user = await account();
    const empty = {
      month: '2026-12',
      totalBalance: '0.00',
      monthlyIncome: '0.00',
      monthlyExpenses: '0.00',
      recentTransactions: [],
      monthlyCategorySummary: [],
    };
    expect(await dashboard(user.token)).toEqual(empty);
    expect(await statistics(user.token)).toEqual({
      totalCategories: 0,
      totalTransactions: 0,
      mostUsedCategory: null,
    });
    const food = await category(user.id, 'Alimentação');
    expect(await dashboard(user.token)).toEqual(empty);
    expect(await statistics(user.token)).toEqual({
      totalCategories: 1,
      totalTransactions: 0,
      mostUsedCategory: null,
    });
    await transaction(user.id, food.id, '0.30', '2026-11-30', 'EXPENSE');
    expect(await dashboard(user.token)).toMatchObject({
      ...empty,
      totalBalance: '-0.30',
      recentTransactions: [{ amount: '0.30', date: '2026-11-30' }],
    });
    expect(await statistics(user.token)).toEqual({
      totalCategories: 1,
      totalTransactions: 1,
      mostUsedCategory: { category: food, transactionCount: 1 },
    });
  });

  it('reproduz a amostra aprovada de dezembro e mantém os dados da segunda conta isolados', async () => {
    const user = await account();
    const [food, market, salary, transport] = await Promise.all([
      category(user.id, 'Alimentação'),
      category(user.id, 'Mercado'),
      category(user.id, 'Salário'),
      category(user.id, 'Transporte'),
    ]);
    await transaction(
      user.id,
      salary.id,
      '4250.00',
      '2026-12-01',
      'INCOME',
      undefined,
      'Pagamento de salário',
    );
    await transaction(
      user.id,
      transport.id,
      '100.00',
      '2026-12-01',
      'EXPENSE',
      undefined,
      'Posto de gasolina',
    );
    await transaction(
      user.id,
      food.id,
      '89.50',
      '2026-12-01',
      'EXPENSE',
      undefined,
      'Jantar no restaurante',
    );
    await transaction(
      user.id,
      market.id,
      '156.80',
      '2026-11-28',
      'EXPENSE',
      undefined,
      'Compras no mercado',
    );
    await transaction(
      user.id,
      salary.id,
      '2500.00',
      '2026-11-24',
      'INCOME',
      undefined,
      'Freelance',
    );
    const other = await account();
    const foreign = await category(other.id, 'Salário');
    await transaction(other.id, foreign.id, '9999', '2026-12-01');
    const result = await dashboard(user.token);
    expect(clock).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      month: '2026-12',
      totalBalance: '6403.70',
      monthlyIncome: '4250.00',
      monthlyExpenses: '189.50',
      monthlyCategorySummary: [
        { category: salary, transactionCount: 1, volume: '4250.00' },
        { category: transport, transactionCount: 1, volume: '100.00' },
        { category: food, transactionCount: 1, volume: '89.50' },
      ],
    });
    expect(result.recentTransactions).toHaveLength(5);
    expect(result.recentTransactions.slice(3)).toMatchObject([
      { description: 'Compras no mercado', category: market },
      { description: 'Freelance', category: salary },
    ]);
    expect(await statistics(user.token)).toEqual({
      totalCategories: 4,
      totalTransactions: 5,
      mostUsedCategory: { category: salary, transactionCount: 2 },
    });
    expect(await dashboard(other.token)).toMatchObject({
      totalBalance: '9999.00',
      monthlyCategorySummary: [{ category: foreign }],
    });
    expect(await statistics(other.token)).toMatchObject({
      totalCategories: 1,
      totalTransactions: 1,
    });
  });

  it('soma centavos e resultados acima da precisão individual sem arredondar ou representar zero negativo', async () => {
    const user = await account();
    const target = await category(user.id, 'Caixa');
    const maximumTransactions = Array<string>(10).fill('9999999999999.99');
    for (const amount of [...maximumTransactions, '0.01', '0.10']) {
      await transaction(user.id, target.id, amount, '2026-12-31');
    }
    expect(await dashboard(user.token)).toMatchObject({
      totalBalance: '100000000000000.01',
      monthlyIncome: '100000000000000.01',
      monthlyExpenses: '0.00',
    });
    for (const amount of [...maximumTransactions, '0.05', '0.06']) {
      await transaction(user.id, target.id, amount, '2026-12-31', 'EXPENSE');
    }
    expect(await dashboard(user.token)).toMatchObject({
      totalBalance: '0.00',
      monthlyIncome: '100000000000000.01',
      monthlyExpenses: '100000000000000.01',
      monthlyCategorySummary: [
        {
          category: target,
          transactionCount: 24,
          volume: '200000000000000.02',
        },
      ],
    });
  });

  it('usa a data civil e os limites exclusivos nas viradas de mês e de ano em Recife', async () => {
    const user = await account();
    const target = await category(user.id, 'Caixa');
    await transaction(user.id, target.id, '8.00', '2026-11-30');
    await transaction(user.id, target.id, '1.50', '2026-12-01');
    await transaction(user.id, target.id, '2.50', '2026-12-31', 'EXPENSE');
    await transaction(user.id, target.id, '4.00', '2027-01-01');
    for (const [instant, month, monthlyIncome, monthlyExpenses] of [
      ['2026-12-01T02:59:59.999Z', '2026-11', '8.00', '0.00'],
      ['2026-12-01T03:00:00.000Z', '2026-12', '1.50', '2.50'],
      ['2027-01-01T02:59:59.999Z', '2026-12', '1.50', '2.50'],
      ['2027-01-01T03:00:00.000Z', '2027-01', '4.00', '0.00'],
    ]) {
      clock.mockReturnValueOnce(new Date(instant));
      expect(await dashboard(user.token)).toMatchObject({
        month,
        monthlyIncome,
        monthlyExpenses,
        totalBalance: '11.00',
      });
    }
  });
  it('limita e desempata as listas por volume, contagem, data, título e ID', async () => {
    const user = await account();
    const low = await category(
      user.id,
      'Alfa',
      '10000000-0000-4000-8000-000000000001',
    );
    const high = await category(
      user.id,
      'Alfa',
      '10000000-0000-4000-8000-000000000002',
    );
    const beta = await category(
      user.id,
      'Beta',
      '10000000-0000-4000-8000-000000000000',
    );
    const delta = await category(user.id, 'Delta');
    const echo = await category(user.id, 'Eco');
    const zeta = await category(user.id, 'Zeta');
    await category(user.id, 'Aguardando movimento');
    const ids: string[] = [];
    for (const target of [low, high, beta]) {
      ids.push(
        (await transaction(user.id, target.id, '6.00', '2026-12-17')).id,
      );
      ids.push(
        (await transaction(user.id, target.id, '4.00', '2026-12-17', 'EXPENSE'))
          .id,
      );
    }
    for (const [target, amount] of [
      [delta, '10.00'],
      [echo, '10.00'],
      [zeta, '20.00'],
    ] as const) {
      ids.push(
        (await transaction(user.id, target.id, amount, '2026-12-17')).id,
      );
    }
    const newest = await transaction(user.id, echo.id, '1.00', '2027-01-02');
    const result = await dashboard(user.token);
    expect(
      result.recentTransactions.map(({ id }: { id: string }) => id),
    ).toEqual([newest.id, ...ids.sort().reverse().slice(0, 4)]);
    expect(result.monthlyCategorySummary).toEqual([
      { category: zeta, transactionCount: 1, volume: '20.00' },
      { category: low, transactionCount: 2, volume: '10.00' },
      { category: high, transactionCount: 2, volume: '10.00' },
      { category: beta, transactionCount: 2, volume: '10.00' },
      { category: delta, transactionCount: 1, volume: '10.00' },
    ]);
    expect(await statistics(user.token)).toEqual({
      totalCategories: 7,
      totalTransactions: 10,
      mostUsedCategory: { category: low, transactionCount: 2 },
    });
  });

  it('reflete criação, edição e exclusão pelo GraphQL nas duas consultas e na contagem da categoria', async () => {
    const user = await account();
    const first = await category(user.id, 'Alfa');
    const second = await category(user.id, 'Beta');
    const counts = async () =>
      (await data('query { categories { id transactionCount } }', user.token))
        .categories;
    const { createTransaction } = await data(
      'mutation ($input: CreateTransactionInput!) { createTransaction(input: $input) { id } }',
      user.token,
      { input: { ...mutable, categoryId: first.id } },
    );
    expect(await dashboard(user.token)).toMatchObject({
      totalBalance: '10.00',
      monthlyIncome: '10.00',
      monthlyCategorySummary: [
        { category: first, transactionCount: 1, volume: '10.00' },
      ],
    });
    expect(await statistics(user.token)).toMatchObject({
      mostUsedCategory: { category: first },
    });
    const id = createTransaction.id;
    await data(
      'mutation ($id: ID!, $input: UpdateTransactionInput!) { updateTransaction(id: $id, input: $input) { id } }',
      user.token,
      {
        id,
        input: {
          categoryId: second.id,
          date: '2026-11-25',
          type: 'EXPENSE',
          amount: '12.50',
        },
      },
    );
    expect(await dashboard(user.token)).toMatchObject({
      totalBalance: '-12.50',
      monthlyIncome: '0.00',
      monthlyExpenses: '0.00',
      recentTransactions: [{ id, category: second }],
      monthlyCategorySummary: [],
    });
    expect(await statistics(user.token)).toMatchObject({
      mostUsedCategory: { category: second },
    });
    expect(await counts()).toEqual([
      { id: first.id, transactionCount: 0 },
      { id: second.id, transactionCount: 1 },
    ]);
    await data(
      'mutation ($id: ID!) { deleteTransaction(id: $id) }',
      user.token,
      { id },
    );
    expect(await dashboard(user.token)).toMatchObject({
      totalBalance: '0.00',
      recentTransactions: [],
    });
    expect(await statistics(user.token)).toEqual({
      totalCategories: 2,
      totalTransactions: 0,
      mostUsedCategory: null,
    });
    expect(await counts()).toEqual([
      { id: first.id, transactionCount: 0 },
      { id: second.id, transactionCount: 0 },
    ]);
  });

  it('mantém cada resposta consistente quando outra conexão grava entre as leituras', async () => {
    const user = await account();
    const first = await category(user.id, 'Alfa');
    const initial = await transaction(user.id, first.id, '2.00', '2026-12-14');

    afterDashboardTotals = async () => {
      await transaction(user.id, first.id, '3.00', '2026-12-15');
    };
    try {
      expect(await dashboard(user.token)).toMatchObject({
        totalBalance: '2.00',
        recentTransactions: [{ id: initial.id }],
        monthlyCategorySummary: [
          { category: first, volume: '2.00', transactionCount: 1 },
        ],
      });
    } finally {
      afterDashboardTotals = undefined;
    }
    expect(await dashboard(user.token)).toMatchObject({
      totalBalance: '5.00',
      monthlyCategorySummary: [{ volume: '5.00', transactionCount: 2 }],
    });

    let added: Awaited<ReturnType<typeof category>> | undefined;
    afterCategoryCount = async () => {
      await prisma.$transaction(async (db) => {
        const newCategory = await db.category.create({
          data: {
            userId: user.id,
            title: 'Beta',
            icon: 'shopping-cart',
            color: 'green',
          },
          select: { id: true, title: true, icon: true, color: true },
        });
        added = newCategory;
        await db.transaction.createMany({
          data: Array.from({ length: 3 }, () => ({
            userId: user.id,
            categoryId: newCategory.id,
            description: 'Receita concorrente',
            date: new Date('2026-12-15'),
            type: 'INCOME',
            amount: '1.00',
          })),
        });
      });
    };
    try {
      expect(await statistics(user.token)).toEqual({
        totalCategories: 1,
        totalTransactions: 2,
        mostUsedCategory: { category: first, transactionCount: 2 },
      });
    } finally {
      afterCategoryCount = undefined;
    }
    expect(added).toBeDefined();
    expect(await statistics(user.token)).toEqual({
      totalCategories: 2,
      totalTransactions: 5,
      mostUsedCategory: { category: added, transactionCount: 3 },
    });
  });

  it('executa o mesmo número de consultas SQL com um ou vários registros', async () => {
    const user = await account();
    const first = await category(user.id, 'Inicial');
    await transaction(user.id, first.id, '1.00', '2026-12-10');
    async function countReads(query: string) {
      const from = queries.length;
      await data(query, user.token);
      return queries
        .slice(from)
        .filter(
          (sql) =>
            /\bSELECT\b/i.test(sql) &&
            /\b(transactions|categories)\b/i.test(sql),
        ).length;
    }
    const single = {
      dashboard: await countReads(dashboardQuery),
      statistics: await countReads(statisticsQuery),
    };
    for (let index = 0; index < 8; index++) {
      const target = await category(user.id, 'Categoria ' + index);
      await transaction(user.id, target.id, '1.00', '2026-12-12');
      await transaction(user.id, target.id, '2.00', '2026-12-13');
    }
    expect({
      dashboard: await countReads(dashboardQuery),
      statistics: await countReads(statisticsQuery),
    }).toEqual(single);
    expect(single).toEqual({ dashboard: 4, statistics: 3 });
  });

  it('exige autenticação nas duas consultas e bloqueia o acesso após logout', async () => {
    const user = await account();
    for (const query of [dashboardQuery, statisticsQuery]) {
      const response = await send(query);
      expect(response.body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    }
    expect((await data('mutation { signOut }', user.token)).signOut).toBe(true);
    for (const query of [dashboardQuery, statisticsQuery]) {
      const response = await send(query, user.token);
      expect(response.body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    }
  });
});
