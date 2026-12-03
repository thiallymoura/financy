export const GRAPHQL_PATH = '/graphql';

export function parseBackendUrl(value: string | undefined): URL {
  const endpoint = value?.trim();

  if (!endpoint) {
    throw new Error(
      'Defina VITE_BACKEND_URL com a URL completa do endpoint GraphQL.',
    );
  }

  const url = URL.parse(endpoint);

  if (
    !url ||
    url.pathname !== GRAPHQL_PATH ||
    !/^https?:\/\/[^/@?#\s\\]+\/graphql$/i.test(endpoint)
  ) {
    throw new Error(
      'VITE_BACKEND_URL deve ser uma URL HTTP(S) com o caminho /graphql, sem credenciais, parâmetros ou fragmento.',
    );
  }

  return url;
}
