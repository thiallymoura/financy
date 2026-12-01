import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import request, { type Response } from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { configureApp } from '../src/app-setup.js';
import { SessionsService } from '../src/auth/sessions.service.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { requireTestDatabaseUrl } from './test-database.js';

const origin = 'http://localhost:5173';
const fields =
  'id title description icon color transactionCount createdAt updatedAt';
const list = `query { categories { ${fields} } }`;
const create = `mutation ($input: CreateCategoryInput!) { createCategory(input: $input) { ${fields} } }`;
const update = `mutation ($id: ID!, $input: UpdateCategoryInput!) { updateCategory(id: $id, input: $input) { ${fields} } }`;
const remove = 'mutation ($id: ID!) { deleteCategory(id: $id) }';
const categoryInput = {
  title: 'Mercado',
  icon: 'shopping-cart',
  color: 'green',
};

function errorOf(response: Response) {
  return response.body.errors?.[0];
}

describe('categorias GraphQL', () => {
  let app: INestApplication;
  let prisma: PrismaClient<'query'>;
  const owners = new Set<string>();
  const queries: string[] = [];

  beforeAll(async () => {
    const connectionString = requireTestDatabaseUrl();
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
      log: [{ emit: 'event', level: 'query' }],
    });
    prisma.$on('query', ({ query }) => queries.push(query));
    const { AppModule } = await import('../src/app.module.js');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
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

  async function account() {
    const { id } = await prisma.user.create({
      data: {
        email: `categories-${randomUUID()}@example.test`,
        passwordHash: 'fixture-hash',
        fullName: 'Pessoa de teste',
      },
      select: { id: true },
    });
    owners.add(id);
    const token = await app.get(SessionsService).issue(id, false);
    return { id, token };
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
    if (token) operation.set('Cookie', `financy_session=${token}`);
    return operation;
  }

  function insertCategory(userId: string, title = categoryInput.title) {
    return prisma.category.create({
      data: { ...categoryInput, userId, title },
    });
  }

  function transactionData(userId: string, categoryId: string) {
    return {
      userId,
      categoryId,
      description: 'Fixture de transação',
      type: 'EXPENSE' as const,
      amount: '1.00',
      date: new Date('2026-01-01T00:00:00.000Z'),
    };
  }

  it('lista vazio para conta nova e cria categorias com título repetido', async () => {
    const user = await account();
    await send(list, user.token).expect(200, { data: { categories: [] } });
    const first = await send(create, user.token, {
      input: { ...categoryInput, title: ' Mercado ', description: ' Compras ' },
    }).expect(200);
    const second = await send(create, user.token, {
      input: categoryInput,
    }).expect(200);

    const category = first.body.data.createCategory;
    expect(category).toMatchObject({
      id: expect.any(String),
      ...categoryInput,
      description: 'Compras',
      transactionCount: 0,
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      updatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    });
    expect(second.body.data.createCategory).toMatchObject({
      title: 'Mercado',
      description: null,
    });
    expect(second.body.data.createCategory.id).not.toBe(category.id);
    expect(await prisma.category.count({ where: { userId: user.id } })).toBe(2);
  });

  it('rejeita caractere nulo no título e na descrição sem gravar alterações', async () => {
    const user = await account();
    const invalidText = 'Compras\0São João';
    for (const field of ['title', 'description']) {
      const response = await send(create, user.token, {
        input: { ...categoryInput, [field]: invalidText },
      }).expect(200);
      expect(errorOf(response)).toMatchObject({
        message: 'Dados de entrada inválidos.',
        extensions: { code: 'BAD_USER_INPUT', fields: [field] },
      });
    }
    expect(await prisma.category.count({ where: { userId: user.id } })).toBe(0);

    const title = 'Compras  de São João 😀';
    const description = 'Feira  e café';
    const created = await send(create, user.token, {
      input: { ...categoryInput, title, description },
    }).expect(200);
    const { id } = created.body.data.createCategory;
    for (const field of ['title', 'description']) {
      const response = await send(update, user.token, {
        id,
        input: { [field]: invalidText },
      }).expect(200);
      expect(errorOf(response)).toMatchObject({
        message: 'Dados de entrada inválidos.',
        extensions: { code: 'BAD_USER_INPUT', fields: [field] },
      });
    }
    expect(
      await prisma.category.findUniqueOrThrow({
        where: { id },
        select: { title: true, description: true },
      }),
    ).toEqual({ title, description });
  });

  it('ordena título e id e consulta a contagem histórica sem N+1', async () => {
    const user = await account();
    const other = await account();
    const first = await insertCategory(user.id, 'Água');
    await insertCategory(other.id, 'Alheia');
    queries.length = 0;
    const single = await send(list, user.token).expect(200);
    const countQueries = () =>
      queries.filter(
        (query) =>
          /\bSELECT\b/i.test(query) &&
          /"(categories|transactions)"/.test(query),
      ).length;
    expect(
      single.body.data.categories.map(({ id }: { id: string }) => id),
    ).toEqual([first.id]);
    expect(countQueries()).toBe(1);

    const duplicate = await insertCategory(user.id, first.title);
    const last = await insertCategory(user.id, 'Zoológico');
    await prisma.transaction.createMany({
      data: [
        transactionData(user.id, first.id),
        {
          ...transactionData(user.id, first.id),
          date: new Date('2025-01-01T00:00:00.000Z'),
        },
      ],
    });
    queries.length = 0;
    const multiple = await send(list, user.token).expect(200);
    expect(countQueries()).toBe(1);
    expect(
      multiple.body.data.categories.map(({ id }: { id: string }) => id),
    ).toEqual([...[first.id, duplicate.id].sort(), last.id]);
    const counts = Object.fromEntries(
      multiple.body.data.categories.map(
        (category: { id: string; transactionCount: number }) => [
          category.id,
          category.transactionCount,
        ],
      ),
    );
    expect(counts).toEqual({ [first.id]: 2, [duplicate.id]: 0, [last.id]: 0 });
  });

  it('altera somente os campos enviados e remove a descrição explicitamente', async () => {
    const user = await account();
    const category = await prisma.category.create({
      data: { ...categoryInput, userId: user.id, description: 'Anterior' },
    });
    const changed = await send(update, user.token, {
      id: category.id,
      input: { title: '  Casa ', icon: 'house', color: 'blue' },
    }).expect(200);
    expect(changed.body.data.updateCategory).toMatchObject({
      id: category.id,
      title: 'Casa',
      icon: 'house',
      color: 'blue',
      description: 'Anterior',
    });
    const described = await send(update, user.token, {
      id: category.id,
      input: { description: '  Nova descrição  ' },
    }).expect(200);
    expect(described.body.data.updateCategory.description).toBe(
      'Nova descrição',
    );
    const cleared = await send(update, user.token, {
      id: category.id,
      input: { description: null },
    }).expect(200);
    expect(cleared.body.data.updateCategory).toMatchObject({
      title: 'Casa',
      description: null,
    });
    expect(
      (await prisma.category.findUniqueOrThrow({ where: { id: category.id } }))
        .userId,
    ).toBe(user.id);
  });

  it('rejeita campos inválidos, UUIDs inválidos, atualizações vazias e identidade no input', async () => {
    const user = await account();
    const category = await insertCategory(user.id);
    const missingTitle = await send(create, user.token, {
      input: { icon: 'house', color: 'blue' },
    }).expect(400);
    expect(errorOf(missingTitle).extensions.code).toBe('BAD_USER_INPUT');

    for (const input of [
      { ...categoryInput, title: '   ' },
      { ...categoryInput, title: '😀'.repeat(81) },
      { ...categoryInput, description: 'a'.repeat(241) },
      { ...categoryInput, icon: 'invalid' },
      { ...categoryInput, color: '#16A34A' },
    ]) {
      expect(
        errorOf(await send(create, user.token, { input }).expect(200))
          .extensions.code,
      ).toBe('BAD_USER_INPUT');
    }
    for (const input of [
      {},
      { title: null },
      { icon: null },
      { color: null },
    ]) {
      expect(
        errorOf(
          await send(update, user.token, { id: category.id, input }).expect(
            200,
          ),
        ).extensions.code,
      ).toBe('BAD_USER_INPUT');
    }
    const invalidId = await send(remove, user.token, { id: 'invalid' }).expect(
      200,
    );
    expect(errorOf(invalidId).extensions).toMatchObject({
      code: 'BAD_USER_INPUT',
      fields: ['id'],
    });
    for (const field of ['id', 'userId']) {
      const response = await send(update, user.token, {
        id: category.id,
        input: { title: 'Mudança indevida', [field]: randomUUID() },
      }).expect(400);
      expect(errorOf(response).extensions.code).toBe('BAD_USER_INPUT');
    }
    const ownerOverride = await send(create, user.token, {
      input: { ...categoryInput, userId: randomUUID() },
    }).expect(400);
    expect(errorOf(ownerOverride).extensions.code).toBe('BAD_USER_INPUT');
    expect(
      (await prisma.category.findUniqueOrThrow({ where: { id: category.id } }))
        .title,
    ).toBe(category.title);
  });

  it('equipara categoria alheia e inexistente e esconde vínculos alheios', async () => {
    const owner = await account();
    const visitor = await account();
    const category = await insertCategory(owner.id);
    await prisma.transaction.create({
      data: transactionData(owner.id, category.id),
    });
    await send(list, visitor.token).expect(200, { data: { categories: [] } });
    const absent = randomUUID();
    for (const [query, input] of [
      [update, { title: 'Alteração' }],
      [remove, undefined],
    ] as const) {
      const actual = errorOf(
        await send(query, visitor.token, { id: category.id, input }).expect(
          200,
        ),
      );
      const missing = errorOf(
        await send(query, visitor.token, { id: absent, input }).expect(200),
      );
      expect(actual).toEqual(missing);
      expect(actual).toMatchObject({
        message: 'Categoria não encontrada.',
        extensions: { code: 'NOT_FOUND' },
      });
    }
    expect(
      await prisma.transaction.count({ where: { categoryId: category.id } }),
    ).toBe(1);
  });

  it('exclui categoria livre e traduz a FK vinculada para conflito público', async () => {
    const user = await account();
    const free = await insertCategory(user.id);
    const linked = await insertCategory(user.id);
    await prisma.transaction.create({
      data: transactionData(user.id, linked.id),
    });
    await send(remove, user.token, { id: free.id }).expect(200, {
      data: { deleteCategory: true },
    });
    expect(
      await prisma.category.findUnique({ where: { id: free.id } }),
    ).toBeNull();

    const blocked = await send(remove, user.token, { id: linked.id }).expect(
      200,
    );
    expect(errorOf(blocked)).toMatchObject({
      message:
        'Esta categoria possui transações vinculadas e não pode ser excluída.',
      extensions: { code: 'CONFLICT', reason: 'CATEGORY_IN_USE' },
    });
    expect(blocked.text.includes('transactions_category_owner_fkey')).toBe(
      false,
    );
    expect(await prisma.category.count({ where: { id: linked.id } })).toBe(1);
    expect(
      await prisma.transaction.count({ where: { categoryId: linked.id } }),
    ).toBe(1);
  });

  it('respeita a transação concorrente que confirma o vínculo primeiro', async () => {
    const user = await account();
    const category = await insertCategory(user.id);
    let release!: () => void;
    let announce!: (pid: number) => void;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    const inserted = new Promise<number>((resolve) => {
      announce = resolve;
    });
    const insertion = prisma.$transaction(
      async (db) => {
        const [backend] = await db.$queryRaw<
          { pid: number }[]
        >`SELECT pg_backend_pid() AS pid`;
        await db.transaction.create({
          data: transactionData(user.id, category.id),
        });
        announce(backend.pid);
        await hold;
      },
      { timeout: 7000 },
    );

    let deletion: Promise<Response> | undefined;
    try {
      const pid = await Promise.race([
        inserted,
        insertion.then(() => {
          throw new Error('Transação encerrou antes da exclusão.');
        }),
      ]);
      deletion = Promise.resolve(
        send(remove, user.token, { id: category.id }).expect(200),
      );
      await vi.waitFor(
        async () => {
          const [row] = await prisma.$queryRaw<{ blocked: boolean }[]>`
          SELECT EXISTS (
            SELECT 1 FROM pg_stat_activity
            WHERE datname = current_database()
            AND ${pid}::integer = ANY(pg_blocking_pids(pid))
          ) AS blocked
        `;
          expect(row.blocked).toBe(true);
        },
        { timeout: 3000 },
      );
    } finally {
      release();
      await insertion;
    }
    if (!deletion) throw new Error('Exclusão concorrente não iniciou.');
    expect(errorOf(await deletion).extensions).toEqual({
      code: 'CONFLICT',
      reason: 'CATEGORY_IN_USE',
    });
    expect(
      await prisma.transaction.count({ where: { categoryId: category.id } }),
    ).toBe(1);
  }, 10000);

  it('rejeita o vínculo tardio quando a categoria já foi excluída', async () => {
    const user = await account();
    const category = await insertCategory(user.id);
    await send(remove, user.token, { id: category.id }).expect(200, {
      data: { deleteCategory: true },
    });
    await expect(
      prisma.transaction.create({
        data: transactionData(user.id, category.id),
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
    expect(
      await prisma.transaction.count({ where: { categoryId: category.id } }),
    ).toBe(0);
  });

  it('protege as quatro operações sem sessão e após logout', async () => {
    const user = await account();
    const category = await insertCategory(user.id);
    const operations: [string, object?][] = [
      [list],
      [create, { input: categoryInput }],
      [update, { id: category.id, input: { title: 'Alteração' } }],
      [remove, { id: category.id }],
    ];
    for (const [query, variables] of operations) {
      expect(
        errorOf(await send(query, undefined, variables).expect(200)).extensions
          .code,
      ).toBe('UNAUTHENTICATED');
    }
    await send('mutation { signOut }', user.token).expect(200, {
      data: { signOut: true },
    });
    for (const [query, variables] of operations) {
      expect(
        errorOf(await send(query, user.token, variables).expect(200)).extensions
          .code,
      ).toBe('UNAUTHENTICATED');
    }
    expect(await prisma.category.count({ where: { userId: user.id } })).toBe(1);
  });

  it('bloqueia origem ausente e proibida nas três mutações de categoria', async () => {
    const user = await account();
    const category = await insertCategory(user.id);
    for (const requestOrigin of [null, 'https://unlisted.example']) {
      for (const [query, variables] of [
        [create, { input: categoryInput }],
        [update, { id: category.id, input: { title: 'Alteração' } }],
        [remove, { id: category.id }],
      ] as const) {
        const response = await send(
          query,
          user.token,
          variables,
          requestOrigin,
        ).expect(200);
        expect(errorOf(response).extensions.code).toBe('FORBIDDEN');
      }
    }
    expect(await prisma.category.count({ where: { userId: user.id } })).toBe(1);
  });
});
