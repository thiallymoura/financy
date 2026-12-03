import { ApolloProvider } from '@apollo/client/react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { createApolloClient } from '@/lib/apollo-client';

import { App } from './app';

function jsonResponse(body: object) {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderApp(fetcher: typeof fetch, path = '/health') {
  const client = createApolloClient(fetcher);

  return render(
    <ApolloProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App
          sessionClientFactory={(onLost) => createApolloClient(fetcher, onLost)}
        />
      </MemoryRouter>
    </ApolloProvider>,
  );
}

describe('infraestrutura de rotas e GraphQL', () => {
  it('monta o diagnóstico, exibe o carregamento e mostra a resposta ao POST real do HttpLink', async () => {
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      finish = resolve;
    });
    const fetcher = vi.fn<typeof fetch>().mockReturnValue(pending);
    renderApp(fetcher);

    expect(
      await screen.findByRole('heading', {
        name: 'Diagnóstico da API Financy',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Verificando a conexão',
    );
    finish(jsonResponse({ data: { health: 'ok' } }));
    expect(await screen.findByText('ok')).toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, request] = fetcher.mock.calls[0];
    expect(url).toBe('/graphql');
    expect(request).toMatchObject({ method: 'POST', credentials: 'include' });
    expect(JSON.parse(String(request?.body))).toMatchObject({
      operationName: 'Health',
      query: expect.stringMatching(/query Health\s*\{\s*health\s*}/),
    });
  });

  it('trata caminho inexistente e consulta a API somente após voltar à raiz', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        errors: [
          {
            message: 'Sessão inválida',
            extensions: { code: 'UNAUTHENTICATED' },
          },
        ],
      }),
    );
    renderApp(fetcher, '/rota-inexistente');

    expect(
      screen.getByRole('heading', { name: 'Página não encontrada' }),
    ).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('link', { name: 'Voltar ao início' }));
    expect(
      await screen.findByRole('heading', { name: 'Fazer login' }),
    ).toBeInTheDocument();
    expect(
      JSON.parse(String(fetcher.mock.calls[0][1]?.body)).operationName,
    ).toBe('Me');
  });

  it('exibe falha de rede e faz nova consulta ao tentar novamente', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('Falha de transporte'))
      .mockResolvedValueOnce(jsonResponse({ data: { health: 'ok' } }));
    renderApp(fetcher);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível consultar a API',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('ok')).toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('exibe erro GraphQL sem revelar detalhes e permite repetir uma tentativa que falhou', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ errors: [{ message: 'Detalhe interno' }] }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ errors: [{ message: 'Outro detalhe interno' }] }),
      )
      .mockResolvedValueOnce(jsonResponse({ data: { health: 'degradado' } }));
    renderApp(fetcher);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível consultar a API',
    );
    expect(screen.queryByText(/detalhe interno/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tente novamente',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    const result = await screen.findByText('degradado');
    expect(within(screen.getByRole('status')).getByText('degradado')).toBe(
      result,
    );
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
});
