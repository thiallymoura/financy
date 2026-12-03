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

import type { CategoryOption } from './category-operations';

const user = { id: 'user', fullName: 'Ana Lima', email: 'ana@example.test' };
const free = {
  __typename: 'Category',
  id: '191faf47-e77b-4a49-bef2-8a4417dbaacc',
  title: 'Casa',
  description: 'Descrição da casa',
  color: 'blue',
  icon: 'house',
  transactionCount: 0,
};
const linked = {
  ...free,
  id: '97e9d585-ace1-4082-ba50-932047eabfc1',
  title: 'Mercado',
  description: null,
  transactionCount: 1,
};
const stats = {
  totalCategories: 2,
  totalTransactions: 7,
  mostUsedCategory: {
    category: { ...linked, __typename: 'TransactionCategory' },
    transactionCount: 6,
  },
};

type Operation = {
  operationName: string;
  variables: { id?: string; input?: object; filter?: object };
};

function json(value: object) {
  return new Response(JSON.stringify(value), {
    headers: { 'Content-Type': 'application/json' },
  });
}
function data(value: object) {
  return json({ data: value });
}
function error(code: string, reason?: string) {
  return json({
    errors: [{ message: 'Interno', extensions: { code, reason } }],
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
  override?: (op: Operation) => Response | Promise<Response> | undefined,
) {
  const log: Operation[] = [];
  const fetcher: typeof fetch = async (_, init) => {
    const op = JSON.parse(String(init?.body)) as Operation;
    log.push(op);
    const result = override?.(op);
    if (result) return result;
    switch (op.operationName) {
      case 'Me':
        return data({ me: user });
      case 'Categories':
        return data({ categories: [free, linked] });
      case 'CategoryStatistics':
        return data({ categoryStatistics: stats });
      case 'CreateCategory':
        return data({ createCategory: { ...free, ...op.variables.input } });
      case 'UpdateCategory':
        return data({ updateCategory: { ...free, ...op.variables.input } });
      case 'DeleteCategory':
        return data({ deleteCategory: true });
      case 'Dashboard':
        return data({ dashboard: emptyDashboard });
      default:
        return error('INTERNAL_SERVER_ERROR');
    }
  };
  render(
    <MemoryRouter initialEntries={['/categorias']}>
      <App
        sessionClientFactory={(onLost) => createApolloClient(fetcher, onLost)}
      />
    </MemoryRouter>,
  );
  return (name: string) => log.filter((op) => op.operationName === name);
}

async function openModal(button = 'Nova categoria') {
  fireEvent.click(await screen.findByRole('button', { name: button }));
  return within(await screen.findByRole('dialog'));
}

describe('Categorias autenticadas', () => {
  it('renderiza indicadores da API, ordem e estados das ações', async () => {
    const calls = renderPage();
    expect(await screen.findByText('Total de transações')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    const cards = within(
      await screen.findByRole('list', { name: 'Categorias cadastradas' }),
    ).getAllByRole('listitem');
    expect(cards[0]).toHaveTextContent('Casa');
    expect(cards[0]).toHaveTextContent('Descrição da casa');
    expect(cards[0]).toHaveTextContent('0 itens');
    expect(cards[1]).toHaveTextContent('1 item');
    const blocked = within(cards[1]).getByRole('button', {
      name: 'Excluir Mercado',
    });
    expect(blocked).toBeEnabled();
    expect(blocked).not.toHaveAttribute('aria-disabled');
    expect(cards[1]).not.toHaveTextContent('Não é possível excluir');
    expect(cards[1].querySelector('svg.lucide-info')).toBeNull();
    expect(calls('DeleteCategory')).toHaveLength(0);
    expect(
      within(cards[1]).getByRole('button', { name: 'Editar Mercado' }),
    ).toBeEnabled();
  });

  it.each([
    [1, '1 transação vinculada', 'Entendi'],
    [2, '2 transações vinculadas', 'Escape'],
  ])(
    'explica %i vínculo(s) sem solicitar exclusão e restaura o foco',
    async (transactionCount, countMessage, dismissal) => {
      const calls = renderPage(({ operationName }) => {
        if (operationName === 'Categories')
          return data({
            categories: [{ ...linked, title: 'Salário', transactionCount }],
          });
      });
      const trigger = await screen.findByRole('button', {
        name: 'Excluir Salário',
      });
      fireEvent.click(trigger);
      const dialog = await screen.findByRole('dialog', {
        name: 'Não é possível excluir a categoria',
      });
      expect(dialog).toHaveAccessibleDescription(
        `A categoria Salário possui ${countMessage} e não pode ser excluída. Para excluir esta categoria, primeiro altere a categoria das transações vinculadas.`,
      );
      expect(dialog.querySelector('svg.lucide-circle-alert')).toHaveAttribute(
        'aria-hidden',
        'true',
      );
      const action = within(dialog).getByRole('button', { name: 'Entendi' });
      expect(within(dialog).getAllByRole('button')).toEqual([action]);
      await waitFor(() => expect(action).toHaveFocus());
      if (dismissal === 'Escape') fireEvent.keyDown(action, { key: 'Escape' });
      else fireEvent.click(action);
      await waitFor(() => expect(trigger).toHaveFocus());
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(calls('DeleteCategory')).toHaveLength(0);
    },
  );

  it('mostra estado vazio e indicador sem movimentações', async () => {
    renderPage(({ operationName }) => {
      if (operationName === 'Categories') return data({ categories: [] });
      if (operationName === 'CategoryStatistics')
        return data({
          categoryStatistics: {
            totalCategories: 0,
            totalTransactions: 0,
            mostUsedCategory: null,
          },
        });
    });
    expect(await screen.findByText('Sem movimentações')).toBeInTheDocument();
    expect(
      await screen.findByText(/Nenhuma categoria cadastrada/),
    ).toBeInTheDocument();
    expect(screen.getAllByText('0')).toHaveLength(2);
  });

  it.each(['Categories', 'CategoryStatistics'])(
    'isola a falha em %s e permite nova tentativa',
    async (failing) => {
      let attempts = 0;
      renderPage(({ operationName }) => {
        if (operationName === failing && ++attempts === 1)
          return error('INTERNAL_SERVER_ERROR');
      });
      expect(await screen.findByRole('alert')).toBeInTheDocument();
      if (failing === 'Categories')
        expect(screen.getByText('Total de categorias')).toBeInTheDocument();
      else
        expect(
          await screen.findByRole('button', { name: 'Editar Casa' }),
        ).toBeEnabled();
      fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
      await waitFor(() =>
        expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
      );
      expect(
        await screen.findByText('Total de categorias'),
      ).toBeInTheDocument();
      expect(
        await screen.findByRole('button', { name: 'Editar Casa' }),
      ).toBeEnabled();
    },
  );

  it('valida no envio, altera os dois seletores, aceita título repetido e impede envio duplicado', async () => {
    const write = deferred();
    const calls = renderPage(({ operationName }) =>
      operationName === 'CreateCategory' ? write.promise : undefined,
    );
    const modal = await openModal();
    expect(modal.getByRole('radio', { name: 'Maleta' })).toBeChecked();
    expect(modal.getByRole('radio', { name: 'Verde' })).toBeChecked();
    expect(modal.getAllByRole('radio')).toHaveLength(23);
    fireEvent.click(modal.getByRole('radio', { name: 'Casa' }));
    fireEvent.click(modal.getByRole('radio', { name: 'Azul' }));
    const title = modal.getByLabelText('Título');
    expect(title).not.toHaveAttribute('aria-invalid');
    fireEvent.click(modal.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(title).toHaveAttribute('aria-invalid', 'true'));
    fireEvent.change(title, { target: { value: '  Casa  ' } });
    await waitFor(() => expect(title).not.toHaveAttribute('aria-invalid'));
    const form = modal.getByRole('button', { name: 'Salvar' }).closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(calls('CreateCategory')).toHaveLength(1));
    expect(calls('CreateCategory')[0]?.variables.input).toEqual({
      title: 'Casa',
      description: null,
      color: 'blue',
      icon: 'house',
    });
    expect(
      modal.getByRole('button', { name: 'Fechar diálogo' }),
    ).toBeDisabled();
    await act(async () => write.resolve(data({ createCategory: free })));
    expect(
      await screen.findByText('Categoria cadastrada.'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(calls('CategoryStatistics').length).toBeGreaterThan(1),
    );
    expect(calls('Categories').length).toBeGreaterThan(1);
    expect(calls('Dashboard')).toHaveLength(0);
  });

  it('edita campos efetivamente alterados e pode limpar a descrição', async () => {
    let record: CategoryOption = free;
    const calls = renderPage(({ operationName }) => {
      if (operationName === 'Categories')
        return data({ categories: [record, linked] });
      if (operationName === 'UpdateCategory') {
        record = { ...record, description: null };
        return data({ updateCategory: { ...record, __typename: 'Category' } });
      }
    });
    const modal = await openModal('Editar Casa');
    expect(modal.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    fireEvent.change(modal.getByLabelText('Descrição'), {
      target: { value: '  ' },
    });
    fireEvent.click(modal.getByRole('button', { name: 'Salvar' }));
    expect(
      await screen.findByText('Categoria atualizada.'),
    ).toBeInTheDocument();
    expect(calls('UpdateCategory')[0]?.variables).toEqual({
      id: free.id,
      input: { description: null },
    });
    await waitFor(() =>
      expect(screen.queryByText('Descrição da casa')).not.toBeInTheDocument(),
    );
  });

  it('cancela a exclusão e só remove após confirmação', async () => {
    let deleted = false;
    const calls = renderPage(({ operationName }) => {
      if (operationName === 'Categories')
        return data({ categories: deleted ? [linked] : [free, linked] });
      if (operationName === 'DeleteCategory') {
        deleted = true;
        return data({ deleteCategory: true });
      }
    });
    fireEvent.click(
      await screen.findByRole('button', { name: 'Excluir Casa' }),
    );
    let alert = within(await screen.findByRole('alertdialog'));
    await waitFor(() =>
      expect(alert.getByRole('button', { name: 'Cancelar' })).toHaveFocus(),
    );
    fireEvent.click(alert.getByRole('button', { name: 'Cancelar' }));
    expect(calls('DeleteCategory')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Casa' }));
    alert = within(await screen.findByRole('alertdialog'));
    fireEvent.click(alert.getByRole('button', { name: 'Excluir' }));
    expect(await screen.findByText('Categoria excluída.')).toBeInTheDocument();
    expect(calls('DeleteCategory')).toHaveLength(1);
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Editar Casa' }),
      ).not.toBeInTheDocument(),
    );
  });

  it.each([true, false])(
    'mantém a categoria no conflito e só informa a contagem se a consulta confirmar (%s)',
    async (countAvailable) => {
      let conflict = false;
      const refreshed = deferred();
      const calls = renderPage(({ operationName }) => {
        if (operationName === 'Categories')
          return conflict ? refreshed.promise : data({ categories: [free] });
        if (operationName === 'DeleteCategory') {
          conflict = true;
          return error('CONFLICT', 'CATEGORY_IN_USE');
        }
      });
      fireEvent.click(
        await screen.findByRole('button', { name: 'Excluir Casa' }),
      );
      const alert = within(await screen.findByRole('alertdialog'));
      fireEvent.click(alert.getByRole('button', { name: 'Excluir' }));
      const info = await screen.findByRole('dialog', {
        name: 'Não é possível excluir a categoria',
      });
      expect(info).toHaveTextContent(
        'Esta categoria possui transações vinculadas e não pode ser excluída.',
      );
      expect(within(info).getAllByRole('button')).toHaveLength(1);
      await act(async () =>
        refreshed.resolve(
          countAvailable
            ? data({ categories: [{ ...free, transactionCount: 2 }] })
            : error('INTERNAL_SERVER_ERROR'),
        ),
      );
      if (countAvailable)
        expect(
          await within(info).findByText(
            'A categoria Casa possui 2 transações vinculadas e não pode ser excluída.',
          ),
        ).toBeInTheDocument();
      else
        expect(info).toHaveTextContent(
          'Esta categoria possui transações vinculadas e não pode ser excluída.',
        );
      fireEvent.click(within(info).getByRole('button', { name: 'Entendi' }));
      if (countAvailable) {
        const trigger = await screen.findByRole('button', {
          name: 'Excluir Casa',
        });
        await waitFor(() => expect(trigger).toHaveFocus());
        expect(trigger).toBeEnabled();
      }
      expect(calls('DeleteCategory')).toHaveLength(1);
    },
  );

  it('mantém a confirmação quando apenas o refetch falha', async () => {
    let failed = false;
    const calls = renderPage(({ operationName }) => {
      if (operationName === 'CreateCategory') {
        failed = true;
        return data({ createCategory: free });
      }
      if (operationName === 'Categories' && failed) {
        failed = false;
        return error('INTERNAL_SERVER_ERROR');
      }
    });
    const modal = await openModal();
    fireEvent.change(modal.getByLabelText('Título'), {
      target: { value: 'Casa' },
    });
    fireEvent.click(modal.getByRole('button', { name: 'Salvar' }));
    expect(
      await screen.findByText('Categoria cadastrada.'),
    ).toBeInTheDocument();
    const message = await screen.findByText(/A operação foi concluída/);
    fireEvent.click(
      within(message.parentElement!).getByRole('button', {
        name: 'Tentar novamente',
      }),
    );
    expect(
      await screen.findByRole('button', { name: 'Editar Casa' }),
    ).toBeEnabled();
    expect(calls('CreateCategory')).toHaveLength(1);
  });

  it('remove a página privada após UNAUTHENTICATED', async () => {
    renderPage(({ operationName }) =>
      operationName === 'Categories' ? error('UNAUTHENTICATED') : undefined,
    );
    expect(await screen.findByLabelText('E-mail')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Nova categoria' }),
    ).not.toBeInTheDocument();
  });
});
