import { describe, expect, it } from 'vitest';
import { signInSchema, signUpSchema } from './auth-validation.js';

describe('authentication input', () => {
  it('normalizes name and email and preserves password whitespace', () => {
    expect(
      signUpSchema.parse({
        fullName: '  Pessoa de teste ',
        email: '  Teste@EXAMPLE.test  ',
        password: ' senha 123 ',
      }),
    ).toEqual({
      fullName: 'Pessoa de teste',
      email: 'teste@example.test',
      password: ' senha 123 ',
    });
  });

  it('accepts at most 72 bytes in UTF-8', () => {
    const input = { email: 'teste@example.test' };
    expect(
      signInSchema.safeParse({ ...input, password: '😀'.repeat(18) }).success,
    ).toBe(true);
    expect(
      signInSchema.safeParse({ ...input, password: '😀'.repeat(19) }).success,
    ).toBe(false);
    expect(
      signInSchema.safeParse({ ...input, password: 'short12' }).success,
    ).toBe(false);
    expect(
      signInSchema.parse({ ...input, password: 'senha123' }).rememberMe,
    ).toBe(false);
  });

  it('rejeita caractere nulo no nome e no e-mail sem alterar nomes Unicode válidos', () => {
    const valid = {
      fullName: '  Ana  Conceição 😀  ',
      email: 'teste@example.test',
      password: 'senha123',
    };
    expect(signUpSchema.parse(valid).fullName).toBe('Ana  Conceição 😀');
    expect(
      signUpSchema.safeParse({ ...valid, fullName: 'Ana\0Conceição' }),
    ).toMatchObject({
      success: false,
      error: { issues: [{ path: ['fullName'] }] },
    });
    const email = 'teste\0@example.test';
    for (const schema of [signUpSchema, signInSchema]) {
      expect(schema.safeParse({ ...valid, email })).toMatchObject({
        success: false,
        error: { issues: [{ path: ['email'] }] },
      });
    }
  });

  it('enforces name and email limits', () => {
    const password = 'senha123';
    expect(
      signUpSchema.safeParse({
        fullName: 'a'.repeat(121),
        email: 'teste@example.test',
        password,
      }).success,
    ).toBe(false);
    const email = `${'a'.repeat(64)}@example.test`;
    expect(
      signUpSchema.safeParse({ fullName: 'Pessoa', email, password }).success,
    ).toBe(true);
    const longEmail = 'test@' + ('a'.repeat(62) + '.').repeat(4) + 'test';
    expect(
      signUpSchema.safeParse({ fullName: 'Pessoa', email: longEmail, password })
        .success,
    ).toBe(false);
  });
});
