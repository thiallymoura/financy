import { useQuery } from '@apollo/client/react';

import { cn } from '@/lib/utils';

import { HEALTH_QUERY } from './health-query';

export function HealthPage() {
  const { loading, error, data, refetch } = useQuery(HEALTH_QUERY, {
    fetchPolicy: 'no-cache',
  });

  function retry() {
    // O hook publica o erro para a interface, inclusive após uma nova tentativa.
    void refetch().catch(() => undefined);
  }

  return (
    <main className="mx-auto max-w-md px-4 py-12 sm:py-20">
      <section
        aria-labelledby="titulo"
        className="rounded-xl border border-border bg-card p-6"
      >
        <h1 id="titulo" className="text-xl leading-7 font-bold">
          Diagnóstico da API Financy
        </h1>
        <div className="mt-4 text-sm leading-5 text-muted-foreground">
          {loading && <p role="status">Verificando a conexão com a API…</p>}
          {!loading && error && (
            <>
              <p role="alert">
                Não foi possível consultar a API. Tente novamente.
              </p>
              <button
                type="button"
                onClick={retry}
                className={cn(
                  'mt-4 min-h-12 rounded-lg px-4 font-medium',
                  'bg-primary text-primary-foreground hover:bg-primary-hover',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                )}
              >
                Tentar novamente
              </button>
            </>
          )}
          {!loading && !error && data && (
            <p role="status">
              Resposta da API:{' '}
              <strong className="font-semibold break-all">{data.health}</strong>
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
