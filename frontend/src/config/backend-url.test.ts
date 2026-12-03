import { describe, expect, it } from 'vitest';

import { parseBackendUrl } from './backend-url';

describe('VITE_BACKEND_URL', () => {
  it.each([
    'http://127.0.0.1:3333/graphql',
    'https://api.example.test/graphql',
  ])('aceita %s como endpoint absoluto', (endpoint) => {
    expect(parseBackendUrl(` ${endpoint} `).href).toBe(endpoint);
  });

  it.each([undefined, '', ' '])(
    'identifica a ausência de configuração (%s)',
    (endpoint) => {
      expect(() => parseBackendUrl(endpoint)).toThrow(
        'Defina VITE_BACKEND_URL',
      );
    },
  );

  it.each([
    '/graphql',
    'http:api.example.test/graphql',
    'ftp://api.example.test/graphql',
    'http://api.example.test:99999/graphql',
    'http://api.example.test',
    'http://api.example.test/graphql/',
    'http://api.example.test/Graphql',
    'http://api.example.test/graphql/../graphql',
    'http://user:secret@api.example.test/graphql',
    'http://@api.example.test/graphql',
    'http://api.example.test/graphql?token=secret',
    'http://api.example.test/graphql?',
    'http://api.example.test/graphql#private',
    'http://api.example.test/graphql#',
  ])('rejeita %s sem incluir o valor no erro', (endpoint) => {
    expect(() => parseBackendUrl(endpoint)).toThrow(
      /^VITE_BACKEND_URL deve ser uma URL HTTP\(S\) com o caminho \/graphql, sem credenciais, parâmetros ou fragmento\.$/,
    );
  });
});
