import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { App } from '@/app/app';
import { createApolloClient } from '@/lib/apollo-client';
import { emptyDashboard } from '@/test/dashboard-fixtures';

import type { DashboardData } from './dashboard-operations';

const profile = {
  id: 'one',
  fullName: 'Ana da Silva',
  email: 'ana@example.test',
};
const secondProfile = {
  id: 'two',
  fullName: 'José Luz',
  email: 'jose@example.test',
};
const market = {
  __typename: 'TransactionCategory',
  id: 'market',
  title: 'Compras',
  icon: 'shopping-cart',
  color: 'orange',
};
const work = {
  __typename: 'TransactionCategory',
  id: 'work',
  title: 'Trabalho',
  icon: 'briefcase-business',
  color: 'green',
};
const populated: DashboardData = {
  ...emptyDashboard,
  totalBalance: '6482.93',
  monthlyIncome: '7100.23',
  monthlyExpenses: '617.30',
  recentTransactions: [
    {
      id: 'two',
      description: 'Compras da semana',
      type: 'EXPENSE',
      date: '2026-12-02',
      amount: '617.30',
      category: market,
    },
    {
      id: 'one',
      description: 'Remuneração de dezembro',
      type: 'INCOME',
      date: '2026-12-01',
      amount: '7100.23',
      category: work,
    },
  ],
  monthlyCategorySummary: [
    { category: work, transactionCount: 2, volume: '7100.23' },
    { category: market, transactionCount: 1, volume: '617.30' },
  ],
};

function json(body: object) {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
  });
}
function dashboard(value: DashboardData) {
  return json({ data: { dashboard: value } });
}
function expired() {
  return json({
    errors: [
      { message: 'Sessão inválida', extensions: { code: 'UNAUTHENTICATED' } },
    ],
  });
}
function deferred() {
  let resolve!: (value: Response) => void;
  const promise = new Promise<Response>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}
function renderApp(fetcher: typeof fetch, route = '/') {
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={[route]}>
        <App
          sessionClientFactory={(onLost) => createApolloClient(fetcher, onLost)}
        />
      </MemoryRouter>
    </StrictMode>,
  );
}
function operations(fetcher: ReturnType<typeof vi.fn<typeof fetch>>) {
  return fetcher.mock.calls.map(
    ([, request]) => JSON.parse(String(request?.body)).operationName as string,
  );
}

describe('Dashboard protegido', () => {
  it('aguarda Me, consulta somente Dashboard e usa os totais e a ordem retornados', async () => {
    const pending = deferred();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(dashboard(populated));
    renderApp(fetcher);
    expect(
      screen.getByRole('heading', { name: 'Verificando sessão' }),
    ).toBeInTheDocument();
    expect(operations(fetcher)).toEqual(['Me']);
    await act(async () => pending.resolve(json({ data: { me: profile } })));

    const rows = within(
      await screen.findByRole('list', { name: 'Transações recentes' }),
    ).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Compras da semana');
    expect(rows[0]).toHaveTextContent('02/12/26');
    expect(
      within(rows[0]).getByText('02/12/26').closest('time'),
    ).toHaveAttribute('datetime', '2026-12-02');
    expect(rows[0]).toHaveTextContent('Saída');
    expect(rows[0]).toHaveTextContent('− R$ 617,30');
    expect(
      rows[0].querySelector('svg.lucide-shopping-cart'),
    ).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent('Trabalho');
    expect(rows[1]).toHaveTextContent('Entrada');
    expect(rows[1]).toHaveTextContent('+ R$ 7.100,23');
    expect(screen.getByText('R$ 6.482,93')).toBeInTheDocument();
    expect(
      screen.getByText('Receitas do mês', { exact: false }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Despesas do mês', { exact: false }),
    ).toBeInTheDocument();

    const summary = within(
      screen.getByRole('list', { name: 'Resumo mensal por categorias' }),
    ).getAllByRole('listitem');
    expect(summary[0]).toHaveTextContent('Trabalho');
    expect(summary[0]).toHaveTextContent('2 itens');
    expect(summary[1]).toHaveTextContent('1 item');
    expect(
      screen.getByText('dezembro de 2026 · Volume movimentado'),
    ).toBeInTheDocument();
    expect(operations(fetcher)).toEqual(['Me', 'Dashboard']);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Olá, Ana!' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Nova transação' }),
    ).toBeEnabled();
  });

  it.each([
    ['  Maria   da Costa  ', 'Olá, Maria!'],
    ['\tJoão-Pedro\u00a0Silva ', 'Olá, João-Pedro!'],
    ['Érica', 'Olá, Érica!'],
    ['Á'.repeat(120), `Olá, ${'Á'.repeat(120)}!`],
  ])(
    'extrai o primeiro nome de %s sem pedir outros dados',
    async (fullName, greeting) => {
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(json({ data: { me: { ...profile, fullName } } }))
        .mockResolvedValueOnce(dashboard(emptyDashboard));
      renderApp(fetcher);
      const heading = await screen.findByRole('heading', {
        level: 1,
        name: greeting,
      });
      expect(heading).toBeVisible();
      expect(heading).toHaveClass('wrap-anywhere');
      expect(operations(fetcher)).toEqual(['Me', 'Dashboard']);
    },
  );

  it('mantém o cabeçalho e as rotas ativas, consulta ao reentrar e acessa o Perfil diretamente', async () => {
    let dashboardReads = 0;
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(async (_, request) => {
        const { operationName, variables } = JSON.parse(String(request?.body));
        if (operationName === 'Me') return json({ data: { me: profile } });
        if (operationName === 'Dashboard') {
          return dashboard(
            ++dashboardReads === 1
              ? populated
              : { ...emptyDashboard, totalBalance: '1234.56' },
          );
        }
        if (operationName === 'Categories')
          return json({ data: { categories: [] } });
        if (operationName === 'CategoryStatistics') {
          return json({
            data: {
              categoryStatistics: {
                totalCategories: 0,
                totalTransactions: 0,
                mostUsedCategory: null,
              },
            },
          });
        }
        return json({
          data: {
            transactions: {
              items: [],
              totalCount: 0,
              page: 1,
              pageSize: variables.pageSize,
              totalPages: 0,
            },
          },
        });
      });
    renderApp(fetcher);
    const seeAll = await screen.findByRole('link', { name: 'Ver todas' });
    const navigation = screen.getByRole('navigation', {
      name: 'Navegação principal',
    });
    const home = within(navigation).getByRole('link', { name: 'Dashboard' });
    expect(home).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Gerenciar' })).toHaveAttribute(
      'href',
      '/categorias',
    );
    expect(seeAll).toHaveAttribute('href', '/transacoes');
    fireEvent.click(seeAll);
    expect(
      await screen.findByRole('heading', { name: 'Transações' }),
    ).toBeInTheDocument();
    expect(
      within(navigation).getByRole('link', { name: 'Transações' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(home).not.toHaveAttribute('aria-current');
    fireEvent.click(
      within(navigation).getByRole('link', { name: 'Categorias' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Categorias' }),
    ).toBeInTheDocument();
    expect(
      within(navigation).getByRole('link', { name: 'Categorias' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(operations(fetcher).filter((name) => name === 'Dashboard')).toEqual([
      'Dashboard',
    ]);

    const avatar = screen.getByRole('link', { name: 'Perfil de Ana da Silva' });
    expect(avatar).toHaveTextContent('AS');
    fireEvent.click(avatar);
    expect(
      await screen.findByRole('heading', { name: 'Perfil' }),
    ).toBeInTheDocument();
    expect(screen.getByText(profile.email)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Sair da conta' }),
    ).toBeInTheDocument();
    expect(avatar).toHaveAttribute('aria-current', 'page');

    fireEvent.click(home);
    expect(screen.queryByText('R$ 6.482,93')).not.toBeInTheDocument();
    expect(await screen.findByText('R$ 1.234,56')).toBeInTheDocument();
    expect(operations(fetcher).filter((name) => name === 'Dashboard')).toEqual([
      'Dashboard',
      'Dashboard',
    ]);
  });

  it.each(['rede', 'GraphQL'])(
    'mostra carregamento, falha de %s e nova tentativa sem simular zero',
    async (cause) => {
      const pending = deferred();
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(json({ data: { me: profile } }))
        .mockReturnValueOnce(pending.promise)
        .mockResolvedValueOnce(dashboard(emptyDashboard));
      renderApp(fetcher);
      expect(
        await screen.findByText('Carregando dados do Dashboard…'),
      ).toBeInTheDocument();
      expect(screen.queryByText('R$ 0,00')).not.toBeInTheDocument();

      await act(async () =>
        pending.resolve(
          cause === 'rede'
            ? new Response('', { status: 502 })
            : json({
                errors: [
                  {
                    message: 'interno',
                    extensions: { code: 'INTERNAL_SERVER_ERROR' },
                  },
                ],
              }),
        ),
      );
      expect(await screen.findByRole('alert')).toHaveTextContent(
        cause === 'rede'
          ? 'Não foi possível comunicar'
          : 'Não foi possível obter os dados',
      );
      expect(screen.queryByText('R$ 0,00')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
      expect(await screen.findAllByText('R$ 0,00')).toHaveLength(3);
      expect(
        screen.getByText('Nenhuma transação registrada ainda.'),
      ).toBeInTheDocument();
      expect(operations(fetcher)).toEqual(['Me', 'Dashboard', 'Dashboard']);
    },
  );

  it('preserva o histórico e distingue mês vazio', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ data: { me: profile } }))
      .mockResolvedValueOnce(
        dashboard({
          ...populated,
          month: '2027-01',
          monthlyIncome: '0.00',
          monthlyExpenses: '0.00',
          monthlyCategorySummary: [],
        }),
      );
    renderApp(fetcher);
    expect(
      await screen.findByText('Nenhuma movimentação em janeiro de 2027.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Compras da semana')).toBeInTheDocument();
    expect(screen.getAllByText('R$ 0,00')).toHaveLength(2);
  });

  it('descarta a área privada quando Dashboard retorna UNAUTHENTICATED', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ data: { me: profile } }))
      .mockResolvedValueOnce(expired());
    renderApp(fetcher);
    expect(
      await screen.findByText('Sua sessão expirou. Faça login para continuar.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'Navegação principal' }),
    ).not.toBeInTheDocument();
    expect(operations(fetcher)).toEqual(['Me', 'Dashboard']);
  });

  it('limpa a geração anterior no logout durante uma consulta e isola a resposta atrasada de outra conta', async () => {
    const late = deferred();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ data: { me: profile } }))
      .mockReturnValueOnce(late.promise)
      .mockResolvedValueOnce(json({ data: { signOut: true } }))
      .mockResolvedValueOnce(json({ data: { signIn: secondProfile } }))
      .mockResolvedValueOnce(json({ data: { me: secondProfile } }))
      .mockResolvedValueOnce(dashboard(emptyDashboard));
    renderApp(fetcher);
    await screen.findByText('Carregando dados do Dashboard…');
    expect(screen.getByRole('heading', { name: 'Olá, Ana!' })).toBeVisible();
    fireEvent.click(
      screen.getByRole('link', { name: 'Perfil de Ana da Silva' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Sair da conta' }),
    );
    const submit = await screen.findByRole('button', { name: 'Entrar' });
    expect(
      screen.queryByRole('heading', { name: 'Olá, Ana!' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(profile.email)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('E-mail'), {
      target: { value: secondProfile.email },
    });
    fireEvent.change(screen.getByLabelText('Senha'), {
      target: { value: 'senha-ficticia' },
    });
    fireEvent.click(submit);
    expect(
      await screen.findByText('Nenhuma transação registrada ainda.'),
    ).toBeInTheDocument();
    await act(async () => late.resolve(dashboard(populated)));
    expect(screen.getByRole('heading', { name: 'Olá, José!' })).toBeVisible();
    expect(
      screen.queryByRole('heading', { name: 'Olá, Ana!' }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole('link', { name: 'Perfil de José Luz' }),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByText('R$ 6.482,93')).not.toBeInTheDocument();
    expect(operations(fetcher)).toEqual([
      'Me',
      'Dashboard',
      'SignOut',
      'SignIn',
      'Me',
      'Dashboard',
    ]);
  });
});
