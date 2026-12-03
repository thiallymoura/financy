import { describe, expect, it } from 'vitest';

import {
  changedFields,
  currentRecifeMonth,
  isCivilDate,
  monthPeriod,
  parseBrlInput,
  transactionSchema,
} from './transaction-schemas';

describe('Valores e datas de transações', () => {
  it.each([
    ['0,01', '0.01'],
    ['R$\u00a01.234,5', '1234.50'],
    ['1234', '1234.00'],
    ['9.999.999.999.999,99', '9999999999999.99'],
    ['000,20', '0.20'],
  ])('converte %s em decimal exato', (input, expected) => {
    expect(parseBrlInput(input)).toBe(expected);
  });

  it.each([
    '',
    '0,00',
    '-1,00',
    '12.34,50',
    '1,001',
    '10.000.000.000.000,00',
    '1e3',
    '1 234,56',
  ])('rejeita valor inválido %s', (input) =>
    expect(parseBrlInput(input)).toBeUndefined(),
  );

  it('valida data gregoriana e calcula limites civis em Recife', () => {
    for (const date of ['0001-01-01', '2024-02-29', '9999-12-31'])
      expect(isCivilDate(date)).toBe(true);
    for (const date of [
      '0000-01-01',
      '1900-02-29',
      '2026-04-31',
      '2026-1-01',
      '10000-01-01',
    ])
      expect(isCivilDate(date)).toBe(false);
    expect(currentRecifeMonth(new Date('2027-01-01T02:59:59Z'))).toBe(
      '2026-12',
    );
    expect(currentRecifeMonth(new Date('2027-01-01T03:00:00Z'))).toBe(
      '2027-01',
    );
    expect(monthPeriod('2026-12')).toEqual({
      startDate: '2026-12-01',
      endDate: '2027-01-01',
    });
    expect(monthPeriod('9999-12')).toEqual({
      startDate: '9999-12-01',
      endDate: '10000-01-01',
    });
  });

  it('apara a descrição, conta pontos de código e gera atualização parcial', () => {
    const fields = {
      type: 'EXPENSE',
      description: 'a🍎',
      date: '2026-12-01',
      amount: '3,50',
      categoryId: '191faf47-e77b-4a49-bef2-8a4417dbaacc',
    } as const;
    const old = transactionSchema.parse(fields);
    expect(
      changedFields(
        transactionSchema.parse({
          ...fields,
          description: '   a🍎 ',
          amount: '003,5',
        }),
        old,
      ),
    ).toEqual({});
    expect(
      changedFields(
        transactionSchema.parse({ ...fields, description: 'Nova' }),
        old,
      ),
    ).toEqual({ description: 'Nova' });
    expect(
      transactionSchema.safeParse({ ...fields, description: '🍎'.repeat(240) })
        .success,
    ).toBe(true);
    expect(
      transactionSchema.safeParse({ ...fields, description: '🍎'.repeat(241) })
        .success,
    ).toBe(false);
    expect(
      transactionSchema.safeParse({ ...fields, description: 'a\u0000b' })
        .success,
    ).toBe(false);
  });
});
