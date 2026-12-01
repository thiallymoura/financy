import { describe, expect, it } from 'vitest';
import { validateEnvironment } from './environment.js';

const testDatabase = 'postgresql://localhost/financy_test';
const testJwtSecret = 'ab'.repeat(32);

describe('validateEnvironment', () => {
  it('applies development defaults and parses explicit origins', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: testDatabase,
        JWT_SECRET: testJwtSecret,
        CORS_ORIGINS: 'http://localhost:5173, https://app.example.com',
      }),
    ).toMatchObject({
      PORT: 3333,
      NODE_ENV: 'development',
      CORS_ORIGINS: ['http://localhost:5173', 'https://app.example.com'],
    });
  });

  it('names invalid fields without repeating supplied values', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: 'invalid-password-placeholder',
        PORT: '65536',
        NODE_ENV: 'staging',
        JWT_SECRET: 'invalid-jwt-placeholder',
        CORS_ORIGINS: '*',
      }),
    ).toThrow(
      'Configuração inválida: DATABASE_URL, JWT_SECRET, PORT, NODE_ENV, CORS_ORIGINS.',
    );
  });

  it('rejects a missing database and origins with paths', () => {
    expect(() =>
      validateEnvironment({ CORS_ORIGINS: 'https://app.example.com/path' }),
    ).toThrow('Configuração inválida: DATABASE_URL, JWT_SECRET, CORS_ORIGINS.');
  });

  it('rejects a JWT key that is not 32 hexadecimal octets', () => {
    for (const secret of ['a'.repeat(63), 'z'.repeat(64), '']) {
      expect(() =>
        validateEnvironment({ DATABASE_URL: testDatabase, JWT_SECRET: secret }),
      ).toThrow('Configuração inválida: JWT_SECRET.');
    }
  });
});
