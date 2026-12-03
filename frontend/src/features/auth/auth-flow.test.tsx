import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { App } from '@/app/app';
import { createApolloClient } from '@/lib/apollo-client';
import { emptyDashboard } from '@/test/dashboard-fixtures';

const profile = {
  id: 'account-a',
  fullName: 'Pessoa da sessão',
  email: 'teste@example.test',
};
const alternateProfile = {
  ...profile,
  id: 'account-b',
  fullName: 'Outra pessoa',
};
const absent = graphError('UNAUTHENTICATED');
const credentials = { email: ' TESTE@example.test ', password: '  senha123  ' };

function json(body: object) {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function dashboardResponse() {
  return json({ data: { dashboard: emptyDashboard } });
}

function graphError(code: string, fields?: string[]) {
  return {
    errors: [{ message: 'Detalhe interno', extensions: { code, fields } }],
  };
}

function deferred() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((finish) => {
    resolve = finish;
  });
  return { promise, resolve };
}

function renderApp(fetcher: typeof fetch, path = '/') {
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <App
          sessionClientFactory={(onLost) => createApolloClient(fetcher, onLost)}
        />
      </MemoryRouter>
    </StrictMode>,
  );
}

function operations(mock: ReturnType<typeof vi.fn<typeof fetch>>) {
  return mock.mock.calls.map(
    ([, init]) =>
      JSON.parse(String(init?.body)) as {
        operationName: string;
        variables: { input?: object };
      },
  );
}

function enterCredentials() {
  fireEvent.change(screen.getByLabelText('E-mail'), {
    target: { value: credentials.email },
  });
  fireEvent.change(screen.getByLabelText('Senha'), {
    target: { value: credentials.password },
  });
}

describe('autenticação nas rotas do produto', () => {
  it('aguarda uma única verificação inicial no StrictMode sem piscar Login', async () => {
    const lookup = deferred();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockReturnValueOnce(lookup.promise)
      .mockResolvedValueOnce(dashboardResponse());
    renderApp(fetcher);
    expect(
      screen.getByRole('heading', { name: 'Verificando sessão' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Fazer login' }),
    ).not.toBeInTheDocument();
    await act(async () => lookup.resolve(json({ data: { me: profile } })));
    expect(
      await screen.findByRole('heading', { name: 'Transações recentes' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Perfil de ' + profile.fullName }),
    ).toBeInTheDocument();
    expect(operations(fetcher).map((item) => item.operationName)).toEqual([
      'Me',
      'Dashboard',
    ]);
  });

  it.each(['/transacoes', '/categorias', '/perfil'])(
    'protege %s antes de exibir Login',
    async (path) => {
      const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json(absent));
      renderApp(fetcher, path);
      expect(
        await screen.findByRole('heading', { name: 'Fazer login' }),
      ).toBeInTheDocument();
      expect(fetcher).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    ['/criar-conta', 'Transações recentes'],
    ['/transacoes', 'Transações'],
  ])(
    'envia sessão válida em %s para a área autenticada',
    async (path, heading) => {
      renderApp(
        vi
          .fn<typeof fetch>()
          .mockResolvedValueOnce(json({ data: { me: profile } }))
          .mockImplementation(async (_, request) => {
            const operation = JSON.parse(String(request?.body));
            if (operation.operationName === 'Categories') {
              return json({ data: { categories: [] } });
            }
            if (operation.operationName === 'Transactions') {
              return json({
                data: {
                  transactions: {
                    items: [],
                    page: 1,
                    pageSize: operation.variables.pageSize,
                    totalCount: 0,
                    totalPages: 0,
                  },
                },
              });
            }
            return dashboardResponse();
          }),
        path,
      );
      expect(
        await screen.findByRole('heading', { name: heading }),
      ).toBeInTheDocument();
    },
  );

  it('distingue indisponibilidade de ausência e permite consultar a sessão novamente', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(json(absent));
    renderApp(fetcher, '/criar-conta');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível verificar sua sessão.',
    );
    expect(
      screen.queryByRole('heading', { name: 'Fazer login' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(
      await screen.findByRole('heading', { name: 'Criar conta' }),
    ).toBeInTheDocument();
    expect(operations(fetcher).map((item) => item.operationName)).toEqual([
      'Me',
      'Me',
    ]);
  });

  it('valida o formulário, enfoca o primeiro erro e exibe Lembrar-me', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json(absent));
    renderApp(fetcher);
    fireEvent.click(await screen.findByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(screen.getByLabelText('E-mail')).toHaveFocus());
    expect(screen.getByLabelText('E-mail')).toHaveAccessibleDescription(
      'Informe um e-mail válido.',
    );
    expect(screen.getByLabelText('Senha')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(
      screen.getByRole('checkbox', { name: 'Lembrar-me' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Recuperação de senha indisponível'),
    ).not.toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])(
    'envia rememberMe=%s, bloqueia envio duplicado e só entra após Me',
    async (rememberMe) => {
      const mutation = deferred();
      const verify = deferred();
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(json(absent))
        .mockReturnValueOnce(mutation.promise)
        .mockReturnValueOnce(verify.promise)
        .mockResolvedValueOnce(dashboardResponse());
      renderApp(fetcher);

      const button = await screen.findByRole('button', { name: 'Entrar' });
      enterCredentials();
      if (rememberMe)
        fireEvent.click(screen.getByRole('checkbox', { name: 'Lembrar-me' }));
      fireEvent.submit(button.closest('form')!);
      fireEvent.submit(button.closest('form')!);
      await waitFor(() => expect(button).toBeDisabled());
      await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
      expect(operations(fetcher)[1]).toMatchObject({
        operationName: 'SignIn',
        variables: {
          input: {
            email: 'teste@example.test',
            password: credentials.password,
            rememberMe,
          },
        },
      });

      await act(async () =>
        mutation.resolve(json({ data: { signIn: alternateProfile } })),
      );
      expect(
        screen.getByRole('heading', { name: 'Verificando sessão' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(alternateProfile.fullName),
      ).not.toBeInTheDocument();
      await act(async () => verify.resolve(json({ data: { me: profile } })));
      expect(
        await screen.findByRole('heading', { name: 'Transações recentes' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'Perfil de ' + profile.fullName }),
      ).toBeInTheDocument();
      expect(operations(fetcher).map((item) => item.operationName)).toEqual([
        'Me',
        'SignIn',
        'Me',
        'Dashboard',
      ]);
    },
  );

  it.each([
    ['UNAUTHENTICATED', 'E-mail ou senha inválidos.'],
    ['TOO_MANY_REQUESTS', 'Muitas tentativas. Tente novamente mais tarde.'],
    [
      'FORBIDDEN',
      'O acesso foi recusado. Tente novamente pela página do Financy.',
    ],
  ])(
    'trata %s sem reenvio automático nem apagar os campos',
    async (code, message) => {
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(json(absent))
        .mockResolvedValueOnce(json(graphError(code)));
      renderApp(fetcher);
      const submit = await screen.findByRole('button', { name: 'Entrar' });
      enterCredentials();
      fireEvent.click(submit);

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(screen.getByLabelText('Senha')).toHaveValue(credentials.password);
      expect(fetcher).toHaveBeenCalledTimes(2);
    },
  );

  it('repete somente Me quando a confirmação posterior ao Login falha', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json(absent))
      .mockResolvedValueOnce(json({ data: { signIn: profile } }))
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(json({ data: { me: profile } }))
      .mockResolvedValueOnce(dashboardResponse());
    renderApp(fetcher);
    const submit = await screen.findByRole('button', { name: 'Entrar' });
    enterCredentials();
    fireEvent.click(submit);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Tentar novamente' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Transações recentes' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Perfil de ' + profile.fullName }),
    ).toBeInTheDocument();
    expect(operations(fetcher).map((item) => item.operationName)).toEqual([
      'Me',
      'SignIn',
      'Me',
      'Me',
      'Dashboard',
    ]);
  });

  it('informa que o cookie não confirmou a sessão após signIn', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json(absent))
      .mockResolvedValueOnce(json({ data: { signIn: profile } }))
      .mockResolvedValueOnce(json(absent));
    renderApp(fetcher);
    const submit = await screen.findByRole('button', { name: 'Entrar' });
    enterCredentials();
    fireEvent.click(submit);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Verifique se o navegador permite cookies',
    );
    expect(screen.queryByText(profile.fullName)).not.toBeInTheDocument();
    expect(operations(fetcher).map((item) => item.operationName)).toEqual([
      'Me',
      'SignIn',
      'Me',
    ]);
  });

  it('associa BAD_USER_INPUT aos campos conhecidos e apresenta um erro geral para campos desconhecidos', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json(absent))
      .mockResolvedValueOnce(
        json(graphError('BAD_USER_INPUT', ['email', 'campo-interno'])),
      );
    renderApp(fetcher);
    const submit = await screen.findByRole('button', { name: 'Entrar' });
    enterCredentials();
    fireEvent.click(submit);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Verifique os dados informados.',
    );
    expect(screen.getByLabelText('E-mail')).toHaveAccessibleDescription(
      'Verifique o e-mail informado.',
    );
    expect(screen.getByLabelText('E-mail')).toHaveFocus();
    expect(screen.queryByText('campo-interno')).not.toBeInTheDocument();
  });

  it('valida cadastro vazio sem chamar a mutation', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json(absent));
    renderApp(fetcher, '/criar-conta');
    fireEvent.click(await screen.findByRole('button', { name: 'Cadastrar' }));

    expect(
      await screen.findByText('Informe seu nome completo.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Nome completo')).toHaveFocus();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['vazia', ''],
    ['curta', '1234567'],
  ])(
    'substitui a ajuda da senha %s pelo erro e restaura a ajuda após correção',
    async (_, value) => {
      const help = 'A senha deve ter no mínimo 8 caracteres';
      const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json(absent));
      renderApp(fetcher, '/criar-conta');
      const submit = await screen.findByRole('button', { name: 'Cadastrar' });
      const password = screen.getByLabelText('Senha');

      expect(screen.getByText(help)).toBeInTheDocument();
      expect(password).toHaveAccessibleDescription(help);
      fireEvent.change(password, { target: { value } });
      fireEvent.click(submit);

      expect(await screen.findByText(help + '.')).toBeInTheDocument();
      expect(screen.queryByText(help)).not.toBeInTheDocument();
      expect(password).toHaveAccessibleDescription(help + '.');
      expect(password).toHaveAttribute('aria-invalid', 'true');

      fireEvent.change(password, { target: { value: '12345678' } });
      expect(await screen.findByText(help)).toBeInTheDocument();
      expect(screen.queryByText(help + '.')).not.toBeInTheDocument();
      expect(password).toHaveAccessibleDescription(help);
      expect(password).not.toHaveAttribute('aria-invalid');
      expect(fetcher).toHaveBeenCalledTimes(1);
    },
  );

  it.each([true, false])(
    'cadastra e trata conflito de e-mail (sucesso=%s)',
    async (success) => {
      const result = success
        ? { data: { signUp: profile } }
        : graphError('CONFLICT', ['email']);
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(json(absent))
        .mockResolvedValueOnce(json(result));
      renderApp(fetcher, '/criar-conta');

      const submit = await screen.findByRole('button', { name: 'Cadastrar' });
      enterCredentials();
      fireEvent.change(screen.getByLabelText('Nome completo'), {
        target: { value: '  Pessoa Teste  ' },
      });
      fireEvent.click(submit);

      if (success) {
        expect(
          await screen.findByText('Conta criada. Faça login para continuar.'),
        ).toBeInTheDocument();
        expect(
          screen.getByRole('heading', { name: 'Fazer login' }),
        ).toBeInTheDocument();
        expect(screen.getByLabelText('Senha')).toHaveValue('');
      } else {
        expect(
          await screen.findByText('Este e-mail já está cadastrado.'),
        ).toBeInTheDocument();
        expect(screen.getByLabelText('E-mail')).toHaveFocus();
        expect(screen.getByLabelText('E-mail')).toHaveAccessibleDescription(
          'Este e-mail já está cadastrado.',
        );
      }
      expect(
        operations(fetcher).map((operation) => operation.operationName),
      ).toEqual(['Me', 'SignUp']);
      expect(operations(fetcher)[1].variables.input).toEqual({
        fullName: 'Pessoa Teste',
        email: 'teste@example.test',
        password: credentials.password,
      });
    },
  );

  it('oculta os dados durante falha de logout e permite repetir antes de voltar ao Login', async () => {
    const logout = deferred();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ data: { me: profile } }))
      .mockReturnValueOnce(logout.promise)
      .mockResolvedValueOnce(json({ data: { signOut: true } }));
    renderApp(fetcher, '/perfil');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Sair da conta' }),
    );
    expect(screen.queryByText(profile.fullName)).not.toBeInTheDocument();

    await act(async () => logout.resolve(new Response('', { status: 503 })));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível confirmar sua saída.',
    );
    expect(
      screen.queryByRole('heading', { name: 'Fazer login' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(
      await screen.findByRole('heading', { name: 'Fazer login' }),
    ).toBeInTheDocument();
    expect(operations(fetcher).map((item) => item.operationName)).toEqual([
      'Me',
      'SignOut',
      'SignOut',
    ]);
  });
});
