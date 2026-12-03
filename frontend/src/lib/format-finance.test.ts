import { describe, expect, it } from 'vitest';

import {
  formatBrl,
  formatCivilDate,
  formatReferenceMonth,
} from './format-finance';
import { formatUserInitials } from './format-user-initials';

describe('formatação financeira sem perda de precisão', () => {
  it.each([
    ['0.00', 'R$\u00a00,00'],
    ['-0.00', 'R$\u00a00,00'],
    ['-0.01', '-R$\u00a00,01'],
    ['-1500.90', '-R$\u00a01.500,90'],
    ['9007199254740993.09', 'R$\u00a09.007.199.254.740.993,09'],
  ])('formata %s preservando os centavos', (value, expected) => {
    expect(formatBrl(value)).toBe(expected);
  });

  it('apresenta data civil sem conversão de fuso e usa o mês recebido', () => {
    expect(formatCivilDate('2026-12-01')).toBe('01/12/26');
    expect(formatCivilDate('2026-12-01', false)).toBe('01/12/2026');
    expect(formatCivilDate('0004-02-29')).toBe('29/02/04');
    expect(formatReferenceMonth('2026-01')).toBe('janeiro de 2026');
  });
});

describe('iniciais do usuário', () => {
  it.each([
    ['  Conta Teste Financy  ', 'CF'],
    ['élise', 'ÉL'],
    ['  e\u0301lia\u00a0Gonçalves  ', 'E\u0301G'],
    ['👩🏽‍💻 Ana', '👩🏽‍💻A'],
    ['ß Ana', 'SA'],
    ['王', '王'],
  ])('usa grafemas do nome %s', (name, expected) => {
    expect(formatUserInitials(name)).toBe(expected);
  });
});
