import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Prisma, PrismaClient } from '../src/generated/prisma/client.js';
import { requireTestDatabaseUrl } from './test-database.js';

const firstDate = new Date('2026-11-30T00:00:00.000Z');
const secondDate = new Date('2026-12-01T00:00:00.000Z');
const createdAt = new Date('2026-12-01T12:00:00.000Z');
const hour = 60 * 60 * 1000;
const rollback = new Error('Rollback das fixtures.');

function createUser(db: Prisma.TransactionClient) {
  return db.user.create({
    data: {
      fullName: 'Pessoa de teste',
      email: `user-${randomUUID()}@example.test`,
      passwordHash: 'fixture-hash',
    },
  });
}

function createCategory(db: Prisma.TransactionClient, userId: string) {
  return db.category.create({
    data: { userId, title: 'Mercado', icon: 'shopping-cart', color: 'green' },
  });
}

function transactionData(userId: string, categoryId: string) {
  return {
    userId,
    categoryId,
    description: 'Movimentação de teste',
    type: 'EXPENSE' as const,
    date: firstDate,
    amount: '0.10',
  };
}

describe('integridade do PostgreSQL', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    const adapter = new PrismaPg({
      connectionString: requireTestDatabaseUrl(),
    });
    prisma = new PrismaClient({ adapter });
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  function inTransaction(run: (db: Prisma.TransactionClient) => Promise<void>) {
    return prisma.$transaction(async (db) => {
      await run(db);
      throw rollback;
    });
  }

  function expectConstraint(
    action: Promise<never>,
    sqlState: string,
    name?: string,
  ) {
    const error = expect(action).rejects;
    return error.toMatchObject({
      code: 'P2010',
      meta: {
        driverAdapterError: {
          cause: {
            originalCode: sqlState,
            ...(name ? { originalMessage: expect.stringContaining(name) } : {}),
          },
        },
      },
    });
  }

  it('persiste usuários, categorias e transações com isolamento por proprietário', async () => {
    await expect(
      inTransaction(async (db) => {
        const first = await createUser(db);
        const second = await createUser(db);
        expect(first.id).toMatch(
          /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/,
        );
        expect(first.updatedAt).toBeInstanceOf(Date);
        expect(first.passwordHash).toBe('fixture-hash');
        expect(await db.category.count({ where: { userId: first.id } })).toBe(
          0,
        );

        const firstCategory = await createCategory(db, first.id);
        const secondCategory = await createCategory(db, second.id);
        const movement = await db.transaction.create({
          data: transactionData(first.id, firstCategory.id),
          include: { category: true, user: true },
        });
        await db.transaction.create({
          data: transactionData(second.id, secondCategory.id),
        });

        expect(firstCategory.description).toBeNull();
        expect(movement.category.userId).toBe(first.id);
        expect(movement.user.id).toBe(first.id);
        expect(
          await db.transaction.findMany({
            where: { userId: first.id },
            select: { id: true },
          }),
        ).toEqual([{ id: movement.id }]);
      }),
    ).rejects.toBe(rollback);
  });

  it('rejeita e-mail duplicado', async () => {
    await expect(
      inTransaction(async (db) => {
        const user = await createUser(db);
        await db.user.create({
          data: {
            fullName: user.fullName,
            email: user.email,
            passwordHash: user.passwordHash,
          },
        });
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it.each([
    '',
    'Upper@example.test',
    ' spaced@example.test',
    'tab\t@example.test',
  ])('rejeita e-mail não canônico %j', async (email) => {
    await expectConstraint(
      inTransaction(async (db) => {
        await db.$executeRaw`
          INSERT INTO users (full_name, email, password_hash)
          VALUES ('Pessoa de teste', ${email}, 'fixture-hash')
        `;
      }),
      '23514',
      'users_email_canonical_check',
    );
  });

  it.each(['criação', 'edição'] as const)(
    'rejeita categoria alheia na %s',
    async (operation) => {
      await expect(
        inTransaction(async (db) => {
          const owner = await createUser(db);
          const other = await createUser(db);
          const otherCategory = await createCategory(db, other.id);
          if (operation === 'criação') {
            await db.transaction.create({
              data: transactionData(owner.id, otherCategory.id),
            });
          } else {
            const category = await createCategory(db, owner.id);
            const movement = await db.transaction.create({
              data: transactionData(owner.id, category.id),
            });
            await db.transaction.update({
              where: { id: movement.id },
              data: { categoryId: otherCategory.id },
            });
          }
        }),
      ).rejects.toMatchObject({ code: 'P2003' });
    },
  );

  it('rejeita transação sem categoria no banco', async () => {
    await expectConstraint(
      inTransaction(async (db) => {
        const user = await createUser(db);
        await db.$executeRaw`
        INSERT INTO transactions (user_id, description, type, amount, occurred_on)
        VALUES (${user.id}::uuid, 'Sem categoria', 'EXPENSE', 1, DATE '2026-11-30')
      `;
      }),
      '23502',
      'category_id',
    );
  });

  it.each([
    'exclusão da categoria',
    'mudança de proprietário',
    'exclusão do usuário',
  ] as const)('bloqueia %s com transação vinculada', async (operation) => {
    await expect(
      inTransaction(async (db) => {
        const owner = await createUser(db);
        const category = await createCategory(db, owner.id);
        await db.transaction.create({
          data: transactionData(owner.id, category.id),
        });
        if (operation === 'exclusão da categoria') {
          await db.category.delete({ where: { id: category.id } });
        } else if (operation === 'mudança de proprietário') {
          const other = await createUser(db);
          await db.category.update({
            where: { id: category.id },
            data: { userId: other.id },
          });
        } else {
          await db.user.delete({ where: { id: owner.id } });
        }
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });

  it('preserva valores exatos e datas civis na virada do mês', async () => {
    await expect(
      inTransaction(async (db) => {
        const owner = await createUser(db);
        const category = await createCategory(db, owner.id);
        const first = await db.transaction.create({
          data: transactionData(owner.id, category.id),
        });
        const second = await db.transaction.create({
          data: {
            ...transactionData(owner.id, category.id),
            date: secondDate,
            amount: '0.20',
            type: 'INCOME',
          },
        });
        const total = await db.transaction.aggregate({
          where: { userId: owner.id },
          _sum: { amount: true },
        });
        expect(total._sum.amount?.toFixed(2)).toBe('0.30');
        const max = await db.transaction.create({
          data: {
            ...transactionData(owner.id, category.id),
            amount: '9999999999999.99',
          },
        });
        expect(max.amount.toFixed(2)).toBe('9999999999999.99');

        for (const timeZone of ['UTC', 'America/Recife']) {
          await db.$queryRaw`SELECT set_config('TimeZone', ${timeZone}, true)`;
          const dates = await db.transaction.findMany({
            where: { id: { in: [first.id, second.id] } },
            orderBy: { date: 'asc' },
            select: { date: true },
          });
          expect(
            dates.map(({ date }) => date.toISOString().slice(0, 10)),
          ).toEqual(['2026-11-30', '2026-12-01']);
        }
      }),
    ).rejects.toBe(rollback);
  });

  it.each([
    ['0', '23514', 'transactions_amount_positive_check'],
    ['-0.01', '23514', 'transactions_amount_positive_check'],
    ['NaN', '23514', 'transactions_amount_positive_check'],
    ['10000000000000.00', '22003', undefined],
    ['inválido', '22P02', undefined],
    ['Infinity', '22003', undefined],
  ] as const)('rejeita valor monetário %s', async (amount, sqlState, name) => {
    await expectConstraint(
      inTransaction(async (db) => {
        const owner = await createUser(db);
        const category = await createCategory(db, owner.id);
        await db.$executeRaw`
        INSERT INTO transactions (user_id, category_id, description, type, amount, occurred_on)
        VALUES (${owner.id}::uuid, ${category.id}::uuid, 'Valor inválido', 'INCOME',
          ${amount}::numeric, DATE '2026-11-30')
      `;
      }),
      sqlState,
      name,
    );
  });

  it('persiste sessões de 8h e 7 dias e distingue expiração de revogação', async () => {
    await expect(
      inTransaction(async (db) => {
        const user = await createUser(db);
        const short = await db.session.create({
          data: {
            userId: user.id,
            createdAt,
            expiresAt: new Date(+createdAt + 8 * hour),
          },
        });
        const long = await db.session.create({
          data: {
            userId: user.id,
            createdAt,
            expiresAt: new Date(+createdAt + 7 * 24 * hour),
          },
        });
        expect(+short.expiresAt - +short.createdAt).toBe(8 * hour);
        expect(+long.expiresAt - +long.createdAt).toBe(7 * 24 * hour);
        const later = new Date(+createdAt + 9 * hour);
        const active = {
          userId: user.id,
          revokedAt: null,
          expiresAt: { gt: later },
        };
        expect(
          await db.session.findMany({ where: active, select: { id: true } }),
        ).toEqual([{ id: long.id }]);
        const revoked = await db.session.update({
          where: { id: long.id },
          data: { revokedAt: later },
        });
        expect(revoked.revokedAt).toEqual(later);
        expect(await db.session.count({ where: active })).toBe(0);
      }),
    ).rejects.toBe(rollback);
  });

  it.each([
    ['sessions_expiry_check', createdAt, null],
    [
      'sessions_revocation_check',
      new Date(+createdAt + hour),
      new Date(+createdAt - hour),
    ],
  ] as const)(
    'rejeita timestamps incoerentes em %s',
    async (name, expiresAt, revokedAt) => {
      await expectConstraint(
        inTransaction(async (db) => {
          const user = await createUser(db);
          await db.$executeRaw`
        INSERT INTO sessions (user_id, created_at, expires_at, revoked_at)
        VALUES (${user.id}::uuid, ${createdAt}, ${expiresAt}, ${revokedAt})
      `;
        }),
        '23514',
        name,
      );
    },
  );
});
