import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import request, { type Response } from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { configureApp } from '../src/app-setup.js';
import { SessionsService } from '../src/auth/sessions.service.js';
import { type Prisma, PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { requireTestDatabaseUrl } from './test-database.js';

const origin = 'http://localhost:5173';
const fields =
  'id description type date amount category { id title icon color } createdAt updatedAt';
const list =
  'query ($filter: TransactionFilterInput, $page: Int! = 1, $pageSize: Int! = 10) { transactions(filter: $filter, page: $page, pageSize: $pageSize) { items { ' +
  fields +
  ' } page pageSize totalCount totalPages } }';
const create =
  'mutation ($input: CreateTransactionInput!) { createTransaction(input: $input) { ' +
  fields +
  ' } }';
const update =
  'mutation ($id: ID!, $input: UpdateTransactionInput!) { updateTransaction(id: $id, input: $input) { ' +
  fields +
  ' } }';
const remove = 'mutation ($id: ID!) { deleteTransaction(id: $id) }';
const removeCategory = 'mutation ($id: ID!) { deleteCategory(id: $id) }';
const categories = 'query { categories { id transactionCount } }';
const categoryInput = {
  title: 'Mercado',
  icon: 'shopping-cart',
  color: 'green',
};
const defaults = {
  description: 'Café',
  date: '2026-12-01',
  type: 'EXPENSE',
  amount: '89.5',
};

function errorOf(response: Response) {
  return response.body.errors?.[0];
}

describe('transações GraphQL', () => {
  let app: INestApplication;
  let prisma: PrismaClient<'query'>;
  const owners = new Set<string>();
  const queries: string[] = [];
  let afterTransactionCount: (() => Promise<void>) | undefined;

  beforeAll(async () => {
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: requireTestDatabaseUrl() }),
      log: [{ emit: 'event', level: 'query' }],
    });
    prisma.$on('query', ({ query }) => queries.push(query));
    const apiPrisma = prisma.$extends({
      query: {
        transaction: {
          async count({ args, query }) {
            const total = await query(args);
            await afterTransactionCount?.();
            return total;
          },
        },
      },
    });
    const { AppModule } = await import('../src/app.module.js');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(apiPrisma)
      .compile();
    app = module.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    try {
      if (prisma && owners.size) {
        const owner = { userId: { in: [...owners] } };
        await prisma.$transaction([
          prisma.transaction.deleteMany({ where: owner }),
          prisma.category.deleteMany({ where: owner }),
          prisma.session.deleteMany({ where: owner }),
          prisma.user.deleteMany({ where: { id: owner.userId } }),
        ]);
      }
    } finally {
      await app?.close();
      await prisma?.$disconnect();
    }
  });

  function insertCategory(userId: string, title = categoryInput.title) {
    return prisma.category.create({
      data: { ...categoryInput, userId, title },
    });
  }

  async function account() {
    const { id } = await prisma.user.create({
      data: {
        email: 'transactions-' + randomUUID() + '@example.test',
        passwordHash: 'fixture-hash',
        fullName: 'Pessoa de teste',
      },
      select: { id: true },
    });
    owners.add(id);
    const token = await app.get(SessionsService).issue(id, false);
    const category = await insertCategory(id);
    return { id, token, categoryId: category.id };
  }

  function send(
    query: string,
    token?: string,
    variables?: object,
    requestOrigin: string | null = origin,
  ) {
    const operation = request(app.getHttpServer())
      .post('/graphql')
      .send({ query, variables });
    if (requestOrigin !== null) operation.set('Origin', requestOrigin);
    if (token) operation.set('Cookie', 'financy_session=' + token);
    return operation;
  }

  async function save(
    token: string,
    categoryId: string,
    overrides: Record<string, string> = {},
  ) {
    const response = await send(create, token, {
      input: { ...defaults, ...overrides, categoryId },
    }).expect(200);
    expect(response.body.errors).toBeUndefined();
    return response.body.data.createTransaction;
  }

  async function page(token: string, variables?: object) {
    const response = await send(list, token, variables).expect(200);
    expect(response.body.errors).toBeUndefined();
    return response.body.data.transactions;
  }

  it('cria receita e despesa com precisão e preserva datas nos extremos do calendário', async () => {
    const user = await account();
    const income = await save(user.token, user.categoryId, {
      type: 'INCOME',
      description: ' Salário ',
      date: '0001-01-01',
      amount: '9999999999999.99',
    });
    const expense = await save(user.token, user.categoryId, {
      date: '0099-12-31',
    });
    const leap = await save(user.token, user.categoryId, {
      date: '0004-02-29',
      amount: '0.01',
    });
    const final = await save(user.token, user.categoryId, {
      date: '9999-12-31',
    });
    expect(income).toMatchObject({
      description: 'Salário',
      type: 'INCOME',
      date: '0001-01-01',
      amount: '9999999999999.99',
      category: { id: user.categoryId, ...categoryInput },
      createdAt: expect.stringMatching(/Z$/),
      updatedAt: expect.stringMatching(/Z$/),
    });
    expect(expense).toMatchObject({
      type: 'EXPENSE',
      date: '0099-12-31',
      amount: '89.50',
    });
    expect(leap).toMatchObject({ date: '0004-02-29', amount: '0.01' });
    const persisted = await prisma.transaction.findUniqueOrThrow({
      where: { id: income.id },
    });
    expect(persisted.amount.toFixed(2)).toBe('9999999999999.99');
    expect(persisted.date.toISOString()).toBe('0001-01-01T00:00:00.000Z');
    expect((await page(user.token)).items).toEqual([
      final,
      expense,
      leap,
      income,
    ]);
    const period = { startDate: '9999-12-01', endDate: '10000-01-01' };
    expect((await page(user.token, { filter: { period } })).items).toEqual([
      final,
    ]);
  });

  it('rejeita campos inválidos, IDs inválidos e identidade no input', async () => {
    const user = await account();
    const transaction = await save(user.token, user.categoryId);
    const input = { ...defaults, categoryId: user.categoryId };
    for (const invalid of [
      { description: '  ' },
      { date: '0099-02-29' },
      { date: '10000-01-01' },
      { amount: '0' },
      { amount: '-1' },
      { amount: 'NaN' },
      { amount: 'Infinity' },
      { amount: '1.001' },
      { amount: '1e2' },
      { amount: '1,25' },
      { amount: '1\n' },
      { amount: '10000000000000' },
      { categoryId: 'inválido' },
    ]) {
      const response = await send(create, user.token, {
        input: { ...input, ...invalid },
      }).expect(200);
      expect(errorOf(response).extensions).toEqual({
        code: 'BAD_USER_INPUT',
        fields: Object.keys(invalid),
      });
    }
    for (const invalid of [
      {},
      { description: null },
      { type: null },
      { date: null },
      { amount: null },
      { categoryId: null },
    ]) {
      const response = await send(update, user.token, {
        id: transaction.id,
        input: invalid,
      }).expect(200);
      expect(errorOf(response).extensions.code).toBe('BAD_USER_INPUT');
    }
    for (const operation of [update, remove]) {
      const response = await send(operation, user.token, {
        id: 'inválido',
        input: { description: 'Teste' },
      }).expect(200);
      expect(errorOf(response).extensions).toEqual({
        code: 'BAD_USER_INPUT',
        fields: ['id'],
      });
    }
    for (const [operation, invalid] of [
      [create, defaults],
      [create, { ...input, amount: 1 }],
      [create, { ...input, userId: user.id }],
      [update, { userId: user.id }],
      [update, { id: transaction.id }],
    ] as const) {
      const response = await send(operation, user.token, {
        id: transaction.id,
        input: invalid,
      });
      expect(errorOf(response).extensions.code).toBe('BAD_USER_INPUT');
      expect(response.body.data).toBeUndefined();
    }
    expect((await page(user.token)).items).toEqual([transaction]);
  });

  it('rejeita caractere nulo na criação, edição e busca antes de consultar ou gravar transações', async () => {
    const user = await account();
    const description = 'Café\0da manhã';
    const fromCreate = queries.length;
    const invalidCreate = await send(create, user.token, {
      input: { ...defaults, categoryId: user.categoryId, description },
    }).expect(200);
    const error = {
      message: 'Dados de entrada inválidos.',
      extensions: { code: 'BAD_USER_INPUT', fields: ['description'] },
    };
    expect(errorOf(invalidCreate)).toMatchObject(error);
    expect(
      queries.slice(fromCreate).some((sql) => sql.includes('"transactions"')),
    ).toBe(false);
    expect(await prisma.transaction.count({ where: { userId: user.id } })).toBe(
      0,
    );

    const original = 'Café  da manhã 😀';
    const transaction = await save(user.token, user.categoryId, {
      description: ' ' + original + ' ',
    });
    const fromUpdate = queries.length;
    const invalidUpdate = await send(update, user.token, {
      id: transaction.id,
      input: { description },
    }).expect(200);
    expect(errorOf(invalidUpdate)).toMatchObject(error);
    const invalidList = await send(list, user.token, {
      filter: { description },
    }).expect(200);
    expect(errorOf(invalidList)).toMatchObject({
      ...error,
      extensions: { code: 'BAD_USER_INPUT', fields: ['filter'] },
    });
    expect(
      queries.slice(fromUpdate).some((sql) => sql.includes('"transactions"')),
    ).toBe(false);

    const result = await page(user.token, {
      filter: { description: 'CAFÉ  DA MANHÃ' },
    });
    expect(result.items).toEqual([transaction]);
    expect(result.items[0].description).toBe(original);
  });

  it('combina filtros e respeita acentos, caracteres literais e a virada de ano', async () => {
    const user = await account();
    const other = await insertCategory(user.id, 'Outra');
    const primary = await save(user.token, user.categoryId, {
      description: 'Café 100%_\\ grão',
    });
    const plain = await save(user.token, user.categoryId, {
      description: 'Cafe 100abc grão',
    });
    const november = await save(user.token, user.categoryId, {
      date: '2026-11-30',
    });
    const january = await save(user.token, other.id, { date: '2027-01-01' });
    const income = await save(user.token, other.id, {
      type: 'INCOME',
      date: '2026-12-31',
    });
    const period = { startDate: '2026-12-01', endDate: '2027-01-01' };
    const filtered = async (filter: object) =>
      (await page(user.token, { filter })).items;
    expect(await filtered({ type: 'INCOME' })).toEqual([income]);
    expect(await filtered({ categoryId: other.id })).toEqual([january, income]);
    expect(await filtered({ period })).toEqual([
      income,
      ...[primary, plain].sort((a, b) => b.id.localeCompare(a.id)),
    ]);
    for (const description of ['%', '_', '\\', '%_\\']) {
      expect(await filtered({ description })).toEqual([primary]);
    }
    expect(await filtered({ description: '  afÉ  ' })).toEqual([
      january,
      income,
      primary,
      november,
    ]);
    expect(await filtered({ description: 'CAFE' })).toEqual([plain]);
    const combined = await page(user.token, {
      filter: {
        description: 'CAFÉ',
        type: 'EXPENSE',
        categoryId: user.categoryId,
        period,
      },
    });
    expect(combined).toMatchObject({
      items: [primary],
      totalCount: 1,
      totalPages: 1,
    });
    expect(
      (await page(user.token, { filter: { description: ' ', period: null } }))
        .totalCount,
    ).toBe(5);
    const invalid = await send(list, user.token, {
      filter: {
        period: { startDate: period.endDate, endDate: period.startDate },
      },
    }).expect(200);
    expect(errorOf(invalid).extensions).toEqual({
      code: 'BAD_USER_INPUT',
      fields: ['filter'],
    });
  });

  it('pagina de forma estável e mantém o número de consultas independente dos itens', async () => {
    const user = await account();
    const empty = {
      items: [],
      page: 1,
      pageSize: 10,
      totalCount: 0,
      totalPages: 0,
    };
    const initial = await send(
      'query { transactions { items { id } page pageSize totalCount totalPages } }',
      user.token,
    ).expect(200);
    expect(initial.body.data.transactions).toEqual(empty);
    const ids = await Promise.all(
      Array.from({ length: 13 }, () =>
        insertCategory(user.id).then(({ id }) => id),
      ),
    );
    const records = ids.map((categoryId, index) => ({
      id: randomUUID(),
      userId: user.id,
      categoryId,
      description: 'Transação ' + index,
      date: new Date(index === 0 ? '2026-12-02' : '2026-12-01'),
      amount: '1.00',
      type: 'INCOME' as const,
    }));
    await prisma.transaction.createMany({ data: records });
    const expectedIds = [
      records[0].id,
      ...records
        .slice(1)
        .map(({ id }) => id)
        .sort()
        .reverse(),
    ];
    const readPage = async (size: number) => {
      const from = queries.length;
      const result = await page(user.token, { pageSize: size });
      return {
        result,
        reads: queries
          .slice(from)
          .filter(
            (query) =>
              /\bSELECT\b/i.test(query) &&
              /"(transactions|categories)"/.test(query),
          ).length,
      };
    };
    const single = await readPage(1);
    const first = await readPage(10);
    expect(first.reads).toBe(single.reads);
    expect(first.reads).toBeGreaterThanOrEqual(2);
    expect(first.reads).toBeLessThanOrEqual(3);
    expect(first.result).toMatchObject({
      page: 1,
      pageSize: 10,
      totalCount: 13,
      totalPages: 2,
    });
    expect(first.result.items.map(({ id }: { id: string }) => id)).toEqual(
      expectedIds.slice(0, 10),
    );
    const second = await page(user.token, { page: 2 });
    expect(second).toMatchObject({
      page: 2,
      pageSize: 10,
      totalCount: 13,
      totalPages: 2,
    });
    expect(second.items.map(({ id }: { id: string }) => id)).toEqual(
      expectedIds.slice(10),
    );
    expect(
      await page(user.token, { page: 2_147_483_647, pageSize: 100 }),
    ).toEqual({
      items: [],
      page: 2_147_483_647,
      pageSize: 100,
      totalCount: 13,
      totalPages: 1,
    });
    for (const [variables, fields] of [
      [{ page: 0 }, ['page']],
      [{ pageSize: 0 }, ['pageSize']],
      [{ pageSize: 101 }, ['pageSize']],
    ] as const) {
      const invalid = await send(list, user.token, variables).expect(200);
      expect(errorOf(invalid).extensions).toEqual({
        code: 'BAD_USER_INPUT',
        fields,
      });
    }
  });

  it('mantém contagem e itens na mesma leitura quando uma transação é confirmada entre as consultas', async () => {
    const user = await account();
    const original = await save(user.token, user.categoryId);
    afterTransactionCount = async () => {
      await prisma.transaction.create({
        data: {
          userId: user.id,
          categoryId: user.categoryId,
          description: 'Receita concorrente',
          type: 'INCOME',
          amount: '120.00',
          date: new Date('2026-12-31'),
        },
      });
    };
    try {
      expect(await page(user.token)).toMatchObject({
        items: [original],
        totalCount: 1,
      });
    } finally {
      afterTransactionCount = undefined;
    }
    expect(await page(user.token)).toMatchObject({
      items: [{ description: 'Receita concorrente' }, original],
      totalCount: 2,
    });
  });
  it('edita parcialmente e atualiza as contagens ao trocar a categoria e excluir a transação', async () => {
    const user = await account();
    const second = await insertCategory(user.id, 'Salário');
    const transaction = await save(user.token, user.categoryId);
    const counts = async () =>
      (await send(categories, user.token).expect(200)).body.data.categories;
    expect(await counts()).toEqual([
      { id: user.categoryId, transactionCount: 1 },
      { id: second.id, transactionCount: 0 },
    ]);
    const blocked = await send(removeCategory, user.token, {
      id: user.categoryId,
    }).expect(200);
    expect(errorOf(blocked).extensions).toEqual({
      code: 'CONFLICT',
      reason: 'CATEGORY_IN_USE',
    });
    const changed = await send(update, user.token, {
      id: transaction.id,
      input: { type: 'INCOME', categoryId: second.id },
    }).expect(200);
    expect(changed.body.data.updateTransaction).toMatchObject({
      id: transaction.id,
      description: transaction.description,
      amount: transaction.amount,
      date: transaction.date,
      type: 'INCOME',
      category: { id: second.id, title: 'Salário' },
      createdAt: transaction.createdAt,
    });
    expect(await counts()).toEqual([
      { id: user.categoryId, transactionCount: 0 },
      { id: second.id, transactionCount: 1 },
    ]);
    const edited = await send(update, user.token, {
      id: transaction.id,
      input: { description: ' Novo ', date: '2027-01-01', amount: '21' },
    }).expect(200);
    expect(edited.body.data.updateTransaction).toMatchObject({
      description: 'Novo',
      date: '2027-01-01',
      amount: '21.00',
      type: 'INCOME',
      category: { id: second.id },
    });
    expect(
      (await send(remove, user.token, { id: transaction.id }).expect(200)).body,
    ).toEqual({ data: { deleteTransaction: true } });
    expect(await counts()).toEqual([
      { id: user.categoryId, transactionCount: 0 },
      { id: second.id, transactionCount: 0 },
    ]);
    expect((await page(user.token)).items).toEqual([]);
    expect(
      errorOf(
        await send(remove, user.token, { id: transaction.id }).expect(200),
      ).extensions.code,
    ).toBe('NOT_FOUND');
  });

  it('isola duas contas e equipara IDs alheios a inexistentes', async () => {
    const first = await account();
    const second = await account();
    const own = await save(first.token, first.categoryId);
    const foreign = await save(second.token, second.categoryId);
    expect((await page(first.token)).items).toEqual([own]);
    expect((await page(second.token)).items).toEqual([foreign]);
    for (const id of [second.categoryId, randomUUID()]) {
      expect(
        (await page(first.token, { filter: { categoryId: id } })).items,
      ).toEqual([]);
      for (const response of [
        await send(create, first.token, {
          input: { ...defaults, categoryId: id },
        }).expect(200),
        await send(update, first.token, {
          id: own.id,
          input: { categoryId: id },
        }).expect(200),
      ]) {
        expect(errorOf(response)).toMatchObject({
          message: 'Categoria inválida para esta transação.',
          extensions: { code: 'BAD_USER_INPUT', fields: ['categoryId'] },
        });
      }
    }
    for (const id of [foreign.id, randomUUID()]) {
      for (const operation of [update, remove]) {
        const response = await send(operation, first.token, {
          id,
          input: { description: 'Alteração' },
        }).expect(200);
        expect(errorOf(response)).toMatchObject({
          message: 'Transação não encontrada.',
          extensions: { code: 'NOT_FOUND' },
        });
      }
    }
    expect((await page(first.token)).items).toEqual([own]);
    expect((await page(second.token)).items).toEqual([foreign]);
  });

  it('exige sessão nas quatro operações e origem válida nas três mutações', async () => {
    const user = await account();
    const transaction = await save(user.token, user.categoryId);
    const operations: [string, object?][] = [
      [list],
      [create, { input: { ...defaults, categoryId: user.categoryId } }],
      [update, { id: transaction.id, input: { description: 'Alteração' } }],
      [remove, { id: transaction.id }],
    ];
    for (const [operation, variables] of operations) {
      expect(
        errorOf(await send(operation, undefined, variables).expect(200))
          .extensions.code,
      ).toBe('UNAUTHENTICATED');
      if (operation === list) continue;
      for (const supplied of [null, 'https://other.example.test']) {
        expect(
          errorOf(
            await send(operation, user.token, variables, supplied).expect(200),
          ).extensions.code,
        ).toBe('FORBIDDEN');
      }
    }
    const csrf = await request(app.getHttpServer())
      .get('/graphql')
      .query({ query: list })
      .set('Origin', origin);
    expect(csrf.status).toBe(400);
    expect(errorOf(csrf).extensions.code).toBe('BAD_REQUEST');
    expect(
      (await send('mutation { signOut }', user.token).expect(200)).body.data
        .signOut,
    ).toBe(true);
    for (const [operation, variables] of operations) {
      expect(
        errorOf(await send(operation, user.token, variables).expect(200))
          .extensions.code,
      ).toBe('UNAUTHENTICATED');
    }
  });

  async function commitWhileBlocked(
    change: (db: Prisma.TransactionClient) => Promise<unknown>,
    contender: () => Promise<Response>,
  ): Promise<Response> {
    let release!: () => void;
    let announce!: (pid: number) => void;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    const ready = new Promise<number>((resolve) => {
      announce = resolve;
    });
    const transaction = prisma.$transaction(
      async (db) => {
        const [row] = await db.$queryRaw<
          { pid: number }[]
        >`SELECT pg_backend_pid() AS pid`;
        await change(db);
        announce(row.pid);
        await hold;
      },
      { timeout: 7000 },
    );

    let pending: Promise<Response> | undefined;
    try {
      const pid = await Promise.race([
        ready,
        transaction.then(() => {
          throw new Error(
            'A transação encerrou antes da operação concorrente.',
          );
        }),
      ]);
      pending = contender();
      await vi.waitFor(
        async () => {
          const [row] = await prisma.$queryRaw<{ blocked: boolean }[]>`
          SELECT EXISTS (
            SELECT 1 FROM pg_stat_activity
            WHERE datname = current_database()
            AND ${pid}::integer = ANY(pg_blocking_pids(pid))
          ) AS blocked`;
          expect(row.blocked).toBe(true);
        },
        { timeout: 3000 },
      );
    } finally {
      release();
      await transaction;
      await pending;
    }
    if (!pending) throw new Error('A operação concorrente não iniciou.');
    return pending;
  }

  it.each(['criação', 'edição'])(
    'rejeita %s quando a exclusão da categoria confirma primeiro',
    async (action) => {
      const user = await account();
      const target = await insertCategory(user.id);
      const transaction = await save(user.token, user.categoryId);
      const response = await commitWhileBlocked(
        (db) => db.category.delete({ where: { id: target.id } }),
        () =>
          action === 'criação'
            ? Promise.resolve(
                send(create, user.token, {
                  input: { ...defaults, categoryId: target.id },
                }),
              )
            : Promise.resolve(
                send(update, user.token, {
                  id: transaction.id,
                  input: { categoryId: target.id },
                }),
              ),
      );
      expect(response.status).toBe(200);
      expect(errorOf(response).extensions).toEqual({
        code: 'BAD_USER_INPUT',
        fields: ['categoryId'],
      });
      expect(
        await prisma.category.findUnique({ where: { id: target.id } }),
      ).toBeNull();
      expect((await page(user.token)).items).toEqual([transaction]);
    },
    10000,
  );

  it('bloqueia a exclusão da categoria quando a troca de vínculo confirma primeiro', async () => {
    const user = await account();
    const target = await insertCategory(user.id);
    const transaction = await save(user.token, user.categoryId);
    const response = await commitWhileBlocked(
      (db) =>
        db.transaction.update({
          where: { id: transaction.id },
          data: { categoryId: target.id },
        }),
      () =>
        Promise.resolve(send(removeCategory, user.token, { id: target.id })),
    );
    expect(response.status).toBe(200);
    expect(errorOf(response).extensions).toEqual({
      code: 'CONFLICT',
      reason: 'CATEGORY_IN_USE',
    });
    expect((await page(user.token)).items[0].category.id).toBe(target.id);
  }, 10000);
});
