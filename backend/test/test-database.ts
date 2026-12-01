export function requireTestDatabaseUrl(): string {
  const databaseUrl = process.env.DATABASE_URL;
  const url = databaseUrl ? URL.parse(databaseUrl) : null;

  if (
    process.env.NODE_ENV !== 'test' ||
    !databaseUrl ||
    !url ||
    !['postgresql:', 'postgres:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.port !== '5435' ||
    url.pathname !== '/financy_test' ||
    (url.searchParams.get('schema') ?? 'public') !== 'public'
  ) {
    throw new Error(
      'A integração exige NODE_ENV=test e o banco local financy_test na porta 5435.',
    );
  }

  return databaseUrl;
}
