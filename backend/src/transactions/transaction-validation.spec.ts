import { describe, expect, it } from 'vitest';
import {
  createTransactionSchema,
  listTransactionsSchema,
  updateTransactionSchema,
} from './transaction-validation.js';

const valid = {
  description: 'Café',
  type: 'EXPENSE',
  amount: '1.00',
  date: '2024-02-29',
  categoryId: 'af5762ff-1f40-4b1e-a337-dd7834d9c9c1',
};

describe('validação de transações', () => {
  it('rejeita caractere nulo na descrição em criação, edição e busca', () => {
    const description = 'Café\0da manhã';
    for (const result of [
      createTransactionSchema.safeParse({ ...valid, description }),
      updateTransactionSchema.safeParse({ description }),
    ]) {
      expect(result).toMatchObject({
        success: false,
        error: { issues: [{ path: ['description'] }] },
      });
    }
    const query = { page: 1, pageSize: 10 };
    expect(
      listTransactionsSchema.safeParse({ ...query, filter: { description } }),
    ).toMatchObject({
      success: false,
      error: { issues: [{ path: ['filter', 'description'] }] },
    });
    expect(
      listTransactionsSchema.parse({
        ...query,
        filter: { description: ' Café  da manhã 😀 ' },
      }).filter?.description,
    ).toBe('Café  da manhã 😀');
  });
  it.each([
    ['0.01', '0.01'],
    ['12', '12.00'],
    ['12.3', '12.30'],
    ['12.30', '12.30'],
    ['9999999999999.99', '9999999999999.99'],
  ])('preserva o decimal %s', (amount, expected) => {
    expect(
      createTransactionSchema.parse({ ...valid, amount }).amount.toFixed(2),
    ).toBe(expected);
  });

  it.each([
    '0',
    '0.00',
    '-1.00',
    '+1',
    'NaN',
    'Infinity',
    '-Infinity',
    '1e3',
    '1,25',
    ' 1',
    '1 ',
    '1\n',
    '10000000000000',
    '1.001',
    '1.',
    '.01',
    '',
    1,
  ])('rejeita o valor monetário inválido %j', (amount) => {
    expect(
      createTransactionSchema.safeParse({ ...valid, amount }).success,
    ).toBe(false);
  });

  it.each([
    '0001-01-01',
    '0004-02-29',
    '0099-12-31',
    '2000-02-29',
    '9999-12-31',
  ])('preserva a data civil %s', (date) => {
    expect(
      createTransactionSchema.parse({ ...valid, date }).date.toISOString(),
    ).toBe(date + 'T00:00:00.000Z');
  });

  it.each([
    '0000-12-31',
    '0001-02-29',
    '0099-02-29',
    '1900-02-29',
    '2025-02-29',
    '2026-04-31',
    '2026-13-01',
    '2026-00-01',
    '2026-01-00',
    '2026-1-01',
    '2026-01-01T00:00:00.000Z',
    '10000-01-01',
  ])('rejeita a data civil inválida %s', (date) => {
    expect(createTransactionSchema.safeParse({ ...valid, date }).success).toBe(
      false,
    );
  });

  it('valida tamanho Unicode depois de retirar espaços e exige todos os campos na criação', () => {
    const limit = '🧾'.repeat(240);
    expect(
      createTransactionSchema.parse({
        ...valid,
        description: ' ' + limit + ' ',
      }).description,
    ).toBe(limit);
    expect(
      createTransactionSchema.safeParse({ ...valid, description: limit + '🧾' })
        .success,
    ).toBe(false);
    expect(
      createTransactionSchema.safeParse({ ...valid, description: ' \t ' })
        .success,
    ).toBe(false);
    for (const field of Object.keys(valid)) {
      expect(
        createTransactionSchema.safeParse({ ...valid, [field]: undefined })
          .success,
      ).toBe(false);
    }
    expect(
      createTransactionSchema.safeParse({ ...valid, categoryId: 'inválido' })
        .success,
    ).toBe(false);
    expect(
      createTransactionSchema.safeParse({ ...valid, type: 'OTHER' }).success,
    ).toBe(false);
  });

  it('aceita edição parcial e rejeita edição vazia, nula ou com identidade', () => {
    expect(updateTransactionSchema.parse({ description: ' Seguro ' })).toEqual({
      description: 'Seguro',
    });
    expect(updateTransactionSchema.safeParse({}).success).toBe(false);
    for (const field of Object.keys(valid)) {
      expect(updateTransactionSchema.safeParse({ [field]: null }).success).toBe(
        false,
      );
    }
    expect(
      updateTransactionSchema.safeParse({
        description: 'Seguro',
        id: valid.categoryId,
      }).success,
    ).toBe(false);
    expect(
      updateTransactionSchema.safeParse({
        description: 'Seguro',
        userId: valid.categoryId,
      }).success,
    ).toBe(false);
  });

  it('valida os limites de paginação e aceita o maior Int do GraphQL', () => {
    const check = (page: number, pageSize: number) =>
      listTransactionsSchema.safeParse({ page, pageSize }).success;
    expect(check(2_147_483_647, 100)).toBe(true);
    for (const [page, pageSize] of [
      [0, 10],
      [1.5, 10],
      [2_147_483_648, 10],
      [1, 0],
      [1, 101],
    ]) {
      expect(check(page, pageSize)).toBe(false);
    }
  });

  it('usa intervalo semiaberto e aceita o marcador do fim do calendário apenas como limite final', () => {
    const parse = (startDate: string, endDate: string) =>
      listTransactionsSchema.safeParse({
        page: 1,
        pageSize: 10,
        filter: { period: { startDate, endDate } },
      });
    expect(parse('2026-12-01', '2027-01-01')).toMatchObject({
      success: true,
      data: {
        filter: {
          period: { gte: new Date('2026-12-01'), lt: new Date('2027-01-01') },
        },
      },
    });
    expect(parse('9999-12-01', '10000-01-01')).toMatchObject({
      success: true,
      data: {
        filter: {
          period: { gte: new Date('9999-12-01'), lte: new Date('9999-12-31') },
        },
      },
    });
    expect(parse('10000-01-01', '10000-01-01').success).toBe(false);
    expect(parse('2026-12-01', '10000-02-01').success).toBe(false);
    expect(parse('2026-12-01', '2026-12-01').success).toBe(false);
    expect(parse('2027-01-01', '2026-12-01').success).toBe(false);
  });
});
