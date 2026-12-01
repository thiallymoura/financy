import { describe, expect, it } from 'vitest';
import { categoryColors, categoryIcons } from './category-catalog.js';
import {
  categoryIdSchema,
  createCategorySchema,
  updateCategorySchema,
} from './category-validation.js';

const required = { title: 'Mercado', icon: 'shopping-cart', color: 'green' };

describe('validação de categorias', () => {
  it('apara textos, preserva espaços internos e normaliza descrição ausente', () => {
    expect(
      createCategorySchema.parse({ ...required, title: ' Mercado  São João ' }),
    ).toEqual({
      ...required,
      title: 'Mercado  São João',
      description: null,
    });
    expect(
      createCategorySchema.parse({ ...required, description: ' compras ' })
        .description,
    ).toBe('compras');
    expect(
      createCategorySchema.parse({ ...required, description: null })
        .description,
    ).toBeNull();
  });

  it('rejeita caractere nulo no título e na descrição em criação e edição', () => {
    for (const field of ['title', 'description']) {
      const input = { [field]: 'Compras\0São João' };
      for (const result of [
        createCategorySchema.safeParse({ ...required, ...input }),
        updateCategorySchema.safeParse(input),
      ]) {
        expect(result).toMatchObject({
          success: false,
          error: { issues: [{ path: [field] }] },
        });
      }
    }
  });

  it('valida de 1 a 80 caracteres Unicode no título e até 240 na descrição', () => {
    for (const title of [undefined, '', '  ', '😀'.repeat(81)]) {
      expect(
        createCategorySchema.safeParse({ ...required, title }).success,
      ).toBe(false);
    }
    expect(
      createCategorySchema.safeParse({
        ...required,
        title: '😀'.repeat(80),
        description: '😀'.repeat(240),
      }).success,
    ).toBe(true);
    expect(
      createCategorySchema.safeParse({
        ...required,
        description: '😀'.repeat(241),
      }).success,
    ).toBe(false);
  });

  it('aceita somente as sete cores e os 16 ícones do catálogo', () => {
    expect(new Set(categoryColors).size).toBe(7);
    expect(new Set(categoryIcons).size).toBe(16);
    for (const color of categoryColors) {
      expect(
        createCategorySchema.safeParse({ ...required, color }).success,
      ).toBe(true);
    }
    for (const icon of categoryIcons) {
      expect(
        createCategorySchema.safeParse({ ...required, icon }).success,
      ).toBe(true);
    }
    for (const input of [
      { color: '#16A34A' },
      { color: 'GREEN' },
      { icon: 'arbitrary' },
      { icon: ' house ' },
    ]) {
      expect(
        createCategorySchema.safeParse({ ...required, ...input }).success,
      ).toBe(false);
      expect(updateCategorySchema.safeParse(input).success).toBe(false);
    }
  });

  it('valida PATCH parcial e distingue omissão de remoção da descrição', () => {
    expect(updateCategorySchema.parse({ title: ' Novo ' })).toEqual({
      title: 'Novo',
    });
    expect(updateCategorySchema.parse({ description: null })).toEqual({
      description: null,
    });
    expect(updateCategorySchema.parse({ description: ' ' })).toEqual({
      description: null,
    });
    for (const input of [
      {},
      { description: undefined },
      { title: null },
      { color: null },
      { icon: null },
    ]) {
      expect(updateCategorySchema.safeParse(input).success).toBe(false);
    }
  });

  it('valida os UUIDs das operações por identificador', () => {
    expect(
      categoryIdSchema.safeParse({ id: '8c119292-5953-4a44-a992-4f00bc588667' })
        .success,
    ).toBe(true);
    expect(categoryIdSchema.safeParse({ id: 'categoria' }).success).toBe(false);
  });
});
