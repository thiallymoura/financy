import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { App } from '@/app/app';
import { createApolloClient } from '@/lib/apollo-client';
import { emptyDashboard } from '@/test/dashboard-fixtures';

const profile = {
  id: 'user-a',
  fullName: 'Ana Lisboa',
  email: 'ana@example.test',
};
const updated = { ...profile, fullName: 'Érica da Luz' };

type Operation = { operationName: string; variables: { input?: unknown } };

function response(body: object) {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
  });
}
function data(body: object) {
  return response({ data: body });
}
function error(code: string, fields?: string[]) {
  return response({
    errors: [{ message: 'Detalhe interno', extensions: { code, fields } }],
  });
}
function deferred() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

function renderPage(
  path = '/perfil',
  override?: (op: Operation) => Response | Promise<Response> | undefined,
) {
  const log: Operation[] = [];
  const fetcher: typeof fetch = async (_, init) => {
    const op = JSON.parse(String(init?.body)) as Operation;
    log.push(op);
    const custom = override?.(op);
    if (custom) return custom;
    switch (op.operationName) {
      case 'Me':
        return data({ me: profile });
      case 'Dashboard':
        return data({ dashboard: emptyDashboard });
      case 'UpdateProfile':
        return data({ updateProfile: updated });
      case 'SignOut':
        return data({ signOut: true });
      default:
        return error('INTERNAL_SERVER_ERROR');
    }
  };
  render(
    <MemoryRouter initialEntries={[path]}>
      <App
        sessionClientFactory={(onLost) => createApolloClient(fetcher, onLost)}
      />
    </MemoryRouter>,
  );
  return (name: string) => log.filter((op) => op.operationName === name);
}

async function nameInput() {
  return screen.findByRole('textbox', { name: 'Nome completo' });
}

function save() {
  return screen.getByRole('button', { name: 'Salvar alterações' });
}

describe('Perfil autenticado', () => {
  it('abre pelo avatar, mostra dados de me e mantém e-mail somente leitura e copiável', async () => {
    const calls = renderPage('/');
    fireEvent.click(
      await screen.findByRole('link', { name: 'Perfil de Ana Lisboa' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Perfil' }),
    ).toBeInTheDocument();
    expect(await nameInput()).toHaveValue(profile.fullName);
    const email = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'E-mail',
    });
    expect(email).toHaveValue(profile.email);
    expect(email).toHaveAttribute('readonly');
    expect(email).toBeEnabled();
    expect(email).toHaveAccessibleDescription('O e-mail não pode ser alterado');
    act(() => {
      email.focus();
      email.select();
    });
    expect(email).toHaveFocus();
    expect(email.value.slice(email.selectionStart!, email.selectionEnd!)).toBe(
      profile.email,
    );
    expect(
      within(screen.getByRole('main')).getByText('AL'),
    ).toBeInTheDocument();
    expect(save()).toBeDisabled();
    fireEvent.change(await nameInput(), { target: { value: ' Ana Lisboa  ' } });
    expect(save()).toBeDisabled();
    expect(calls('Me')).toHaveLength(1);
  });

  it('envia somente o nome, evita duplicidade e usa o retorno nos dois avatares', async () => {
    const request = deferred();
    const calls = renderPage('/perfil', ({ operationName }) =>
      operationName === 'UpdateProfile' ? request.promise : undefined,
    );
    const name = await nameInput();
    fireEvent.change(name, { target: { value: ' Érica  Silva ' } });
    const form = save().closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(calls('UpdateProfile')).toHaveLength(1));
    expect(calls('UpdateProfile')[0]?.variables).toEqual({
      input: { fullName: 'Érica  Silva' },
    });
    expect(name).toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: 'Salvando…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Sair da conta' })).toBeEnabled();
    expect(screen.queryByText('Alterações salvas.')).not.toBeInTheDocument();
    await act(async () => request.resolve(data({ updateProfile: updated })));
    expect(await screen.findByText('Alterações salvas.')).toHaveAttribute(
      'role',
      'status',
    );
    expect(name).toHaveValue(updated.fullName);
    expect(save()).toBeDisabled();
    expect(
      screen.getByRole('link', { name: 'Perfil de Érica da Luz' }),
    ).toHaveTextContent('ÉL');
    expect(
      within(screen.getByRole('main')).getByText('ÉL'),
    ).toBeInTheDocument();
    expect(calls('Me')).toHaveLength(1);
    fireEvent.click(screen.getByRole('link', { name: 'Dashboard' }));
    expect(
      await screen.findByRole('heading', { name: 'Olá, Érica!' }),
    ).toBeVisible();
    expect(calls('Me')).toHaveLength(1);
    fireEvent.click(
      await screen.findByRole('link', { name: 'Perfil de Érica da Luz' }),
    );
    expect(await nameInput()).toHaveValue(updated.fullName);
  });

  it.each([' ', 'Ana\0Maria', '👩'.repeat(121)])(
    'valida o nome somente após tentativa de salvar',
    async (invalid) => {
      const calls = renderPage();
      const name = await nameInput();
      fireEvent.change(name, { target: { value: invalid } });
      expect(name).not.toHaveAttribute('aria-invalid');
      fireEvent.click(save());
      await waitFor(() => expect(name).toHaveAttribute('aria-invalid', 'true'));
      expect(calls('UpdateProfile')).toHaveLength(0);
      fireEvent.change(name, { target: { value: 'À'.repeat(120) } });
      await waitFor(() => expect(name).not.toHaveAttribute('aria-invalid'));
    },
  );

  it('aponta erro da API no nome e preserva a edição enquanto a sessão está ativa', async () => {
    const calls = renderPage('/perfil', ({ operationName }) =>
      operationName === 'UpdateProfile'
        ? error('BAD_USER_INPUT', ['fullName'])
        : undefined,
    );
    const name = await nameInput();
    fireEvent.change(name, { target: { value: 'Ana da Costa' } });
    fireEvent.click(save());
    expect(
      await screen.findByText('Verifique o nome completo informado.'),
    ).toBeInTheDocument();
    expect(name).toHaveAccessibleDescription(
      'Verifique o nome completo informado.',
    );
    expect(name).toHaveValue('Ana da Costa');
    expect(save()).toBeEnabled();
    expect(calls('UpdateProfile')).toHaveLength(1);
    expect(
      screen.getByRole('link', { name: 'Perfil de Ana Lisboa' }),
    ).toBeInTheDocument();
  });

  it('preserva o rascunho após falha de comunicação sem repetir a mutação', async () => {
    const calls = renderPage('/perfil', ({ operationName }) =>
      operationName === 'UpdateProfile'
        ? new Response('', { status: 502 })
        : undefined,
    );
    const name = await nameInput();
    fireEvent.change(name, { target: { value: 'Ana da Costa' } });
    fireEvent.click(save());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível comunicar',
    );
    expect(name).toHaveValue('Ana da Costa');
    expect(calls('UpdateProfile')).toHaveLength(1);
  });

  it('descarta um rascunho não enviado ao sair do Perfil', async () => {
    const calls = renderPage();
    fireEvent.change(await nameInput(), {
      target: { value: 'Nome em edição' },
    });
    fireEvent.click(screen.getByRole('link', { name: 'Dashboard' }));
    expect(
      await screen.findByRole('heading', { name: 'Transações recentes' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Perfil de Ana Lisboa' }));
    expect(await nameInput()).toHaveValue(profile.fullName);
    expect(calls('UpdateProfile')).toHaveLength(0);
  });

  it('trata sessão expirada durante a atualização', async () => {
    renderPage('/perfil', ({ operationName }) =>
      operationName === 'UpdateProfile' ? error('UNAUTHENTICATED') : undefined,
    );
    fireEvent.change(await nameInput(), { target: { value: 'Ana da Costa' } });
    fireEvent.click(save());
    expect(
      await screen.findByText('Sua sessão expirou. Faça login para continuar.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('textbox', { name: 'Nome completo' }),
    ).not.toBeInTheDocument();
  });
});
