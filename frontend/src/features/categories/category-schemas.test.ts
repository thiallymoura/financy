import { describe, expect, it } from 'vitest';

import {
  categorySchema,
  changedCategory,
  newCategoryValues,
} from './category-schemas';

describe('Validação de categorias', () => {
  it.each(['', ' ', 'x\0y', '🪴'.repeat(81)])(
    'rejeita título inválido',
    (title) => {
      expect(
        categorySchema.safeParse({ ...newCategoryValues, title }).success,
      ).toBe(false);
    },
  );

  it('normaliza espaços e conta pontos de código Unicode', () => {
    const raw = {
      ...newCategoryValues,
      title: '  ' + '🪴'.repeat(80) + '  ',
      description: '🪴'.repeat(240),
    };
    expect(categorySchema.parse(raw)).toMatchObject({
      title: '🪴'.repeat(80),
      description: '🪴'.repeat(240),
    });
    expect(
      categorySchema.safeParse({ ...raw, description: '🪴'.repeat(241) })
        .success,
    ).toBe(false);
    expect(
      categorySchema.safeParse({ ...raw, description: 'a\0' }).success,
    ).toBe(false);
    expect(categorySchema.safeParse({ ...raw, color: 'cyan' }).success).toBe(
      false,
    );
    expect(categorySchema.safeParse({ ...raw, icon: 'random' }).success).toBe(
      false,
    );
  });

  it('diferencia limpeza de descrição de um campo omitido', () => {
    const input = categorySchema.parse({
      ...newCategoryValues,
      title: ' Casa ',
      description: '  ',
    });
    const original = {
      ...input,
      id: 'category',
      description: 'Descrição',
      transactionCount: 1,
    };
    expect(changedCategory(input, original)).toEqual({ description: null });
    expect(changedCategory(input, { ...original, description: null })).toEqual(
      {},
    );
  });
});
