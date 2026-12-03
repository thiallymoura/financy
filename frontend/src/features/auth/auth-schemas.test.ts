import { describe, expect, it } from 'vitest';

import { signInSchema, signUpSchema } from './auth-schemas';

const input = {
  fullName: ' Pessoa Teste ',
  email: ' TESTE@EXEMPLO.COM ',
  password: '  senhax  ',
};

describe('schemas de autenticação', () => {
  it('apara nome e e-mail, canoniza e-mail e preserva cada caractere da senha', () => {
    expect(signUpSchema.parse(input)).toEqual({
      fullName: 'Pessoa Teste',
      email: 'teste@exemplo.com',
      password: input.password,
    });
  });

  it('conta o nome em pontos de código e rejeita nome vazio, longo ou com NUL', () => {
    expect(
      signUpSchema.safeParse({ ...input, fullName: '👩'.repeat(120) }).success,
    ).toBe(true);
    for (const fullName of [' ', 'Ana\0Maria', '👩'.repeat(121)]) {
      expect(signUpSchema.safeParse({ ...input, fullName }).success).toBe(
        false,
      );
    }
  });

  it.each([signUpSchema, signInSchema])(
    'valida Unicode e o limite de 72 bytes em ambos os formulários',
    (schema) => {
      const check = (password: string) =>
        schema.safeParse({ ...input, password, rememberMe: false }).success;
      expect(check('🔑'.repeat(7))).toBe(false);
      expect(check('🔑'.repeat(8))).toBe(true);
      expect(check('🔑'.repeat(18))).toBe(true);
      expect(check('🔑'.repeat(18) + 'x')).toBe(false);
    },
  );

  it('rejeita endereço inválido ou acima de 254 caracteres', () => {
    expect(
      signUpSchema.safeParse({ ...input, email: 'sem-arroba' }).success,
    ).toBe(false);
    const domain = [
      'a'.repeat(63),
      'b'.repeat(63),
      'c'.repeat(59),
      'test',
    ].join('.');
    expect(
      signUpSchema.safeParse({ ...input, email: 'x'.repeat(61) + '@' + domain })
        .success,
    ).toBe(true);
    expect(
      signUpSchema.safeParse({ ...input, email: 'x'.repeat(62) + '@' + domain })
        .success,
    ).toBe(false);
  });
});
