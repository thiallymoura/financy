import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from '@/app/app';
import { createApolloClient } from '@/lib/apollo-client';
import { emptyDashboard } from '@/test/dashboard-fixtures';

import type { TransactionVariables } from './transaction-operations';
import { currentRecifeMonth, monthPeriod } from './transaction-schemas';

const profile = { id: 'one', fullName: 'Ana Lima', email: 'ana@example.test' };
const category = {
  id: '191faf47-e77b-4a49-bef2-8a4417dbaacc',
  title: 'Mercado',
  color: 'orange',
  icon: 'shopping-cart',
};
const transaction = {
  __typename: 'Transaction',
  id: '4a24d63a-d47e-47b1-b4b8-02c4f5ba8758',
  description: 'Compra original',
  type: 'EXPENSE',
  amount: '10.45',
  date: '2026-12-02',
  category: { ...category, __typename: 'TransactionCategory' },
};

type Operation = {
  operationName: string;
  variables: TransactionVariables & { input?: unknown; id?: string };
};

function json(value: unknown) {
  return new Response(JSON.stringify(value), {
    headers: { 'Content-Type': 'application/json' },
  });
}
function data(value: object) {
  return json({ data: value });
}
function error(code: string, fields?: string[]) {
  return json({
    errors: [{ message: 'Detalhe interno', extensions: { code, fields } }],
  });
}
function rows(
  items = [transaction],
  page = 1,
  pageSize = 10,
  totalCount = items.length,
) {
  return data({
    transactions: {
      items,
      page,
      pageSize,
      totalCount,
      totalPages: Math.ceil(totalCount / pageSize),
    },
  });
}
function deferred() {
  let resolve!: (value: Response) => void;
  const promise = new Promise<Response>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

function renderApp(
  route = '/transacoes',
  override?: (operation: Operation) => Response | Promise<Response> | undefined,
) {
  const log: Operation[] = [];
  const fetcher: typeof fetch = async (_, init) => {
    const operation = JSON.parse(String(init?.body)) as Operation;
    log.push(operation);
    const response = override?.(operation);
    if (response) return response;
    switch (operation.operationName) {
      case 'Me':
        return data({ me: profile });
      case 'Dashboard':
        return data({ dashboard: emptyDashboard });
      case 'Transactions':
        return rows();
      case 'Categories':
        return data({
          categories: [
            {
              ...category,
              __typename: 'Category',
              transactionCount: 1,
              description: null,
            },
          ],
        });
      case 'CreateTransaction':
        return data({ createTransaction: transaction });
      case 'UpdateTransaction':
        return data({ updateTransaction: transaction });
      case 'DeleteTransaction':
        return data({ deleteTransaction: true });
      default:
        return error('INTERNAL_SERVER_ERROR');
    }
  };
  render(
    <MemoryRouter initialEntries={[route]}>
      <App
        sessionClientFactory={(onLost) => createApolloClient(fetcher, onLost)}
      />
    </MemoryRouter>,
  );
  return (operationName: string) =>
    log
      .filter((op) => op.operationName === operationName)
      .map(({ variables }) => variables);
}

async function openCreate() {
  fireEvent.click(
    await screen.findByRole('button', { name: 'Nova transação' }),
  );
  return within(await screen.findByRole('dialog', { name: 'Nova transação' }));
}

async function choose(select: HTMLElement, option: string) {
  await waitFor(() => expect(select).toBeEnabled());
  fireEvent.keyDown(select, { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

async function fillCreate(dialog: ReturnType<typeof within>) {
  fireEvent.change(dialog.getByLabelText('Descrição'), {
    target: { value: ' Nova compra ' },
  });
  fireEvent.change(dialog.getByLabelText('Data'), {
    target: { value: '2026-12-02' },
  });
  fireEvent.change(dialog.getByLabelText('Valor'), {
    target: { value: 'R$ 1.234,50' },
  });
  await choose(dialog.getByRole('combobox', { name: 'Categoria' }), 'Mercado');
}

describe('Transações autenticadas', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('lista na ordem recebida, abre a página solicitada e combina os filtros', async () => {
    const calls = renderApp('/transacoes', ({ operationName, variables }) => {
      if (operationName === 'Transactions')
        return rows([transaction], variables.page, 10, 21);
    });
    expect(await screen.findByRole('table')).toHaveTextContent(
      'Compra original',
    );
    expect(screen.getByRole('table')).toHaveTextContent('− R$ 10,45');
    expect(calls('Transactions')[0]).toEqual({
      page: 1,
      pageSize: 10,
      filter: { period: monthPeriod(currentRecifeMonth()) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Página 2' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Página 2' })).toHaveAttribute(
        'aria-current',
        'page',
      ),
    );
    await choose(screen.getByRole('combobox', { name: 'Tipo' }), 'Saída');
    await choose(
      screen.getByRole('combobox', { name: 'Categoria' }),
      'Mercado',
    );
    expect(calls('Transactions').at(-1)).toMatchObject({
      page: 1,
      filter: { categoryId: category.id, type: 'EXPENSE' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    await waitFor(() =>
      expect(calls('Transactions').at(-1)).toEqual({ page: 1, pageSize: 10 }),
    );
  });

  it('limpa somente o filtro de categoria quando a lista atualizada confirma a remoção', async () => {
    let removed = false;
    const calls = renderApp('/transacoes', ({ operationName }) => {
      if (operationName === 'DeleteTransaction') {
        removed = true;
        return data({ deleteTransaction: true });
      }
      if (removed && operationName === 'Categories')
        return data({ categories: [] });
      if (removed && operationName === 'Transactions') return rows([]);
    });
    await screen.findByRole('table');
    await choose(screen.getByRole('combobox', { name: 'Tipo' }), 'Saída');
    await choose(
      screen.getByRole('combobox', { name: 'Categoria' }),
      'Mercado',
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Excluir Compra original' }),
    );
    const alertDialog = within(await screen.findByRole('alertdialog'));
    fireEvent.click(alertDialog.getByRole('button', { name: 'Excluir' }));
    expect(
      await screen.findByText(/O filtro de categoria foi limpo/),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        calls('Transactions')
          .filter(({ pageSize }) => pageSize === 10)
          .at(-1),
      ).toEqual({
        page: 1,
        pageSize: 10,
        filter: { period: monthPeriod(currentRecifeMonth()), type: 'EXPENSE' },
      }),
    );
  });

  it('aplica debounce e não exibe uma resposta de busca atrasada', async () => {
    const slow = deferred();
    const calls = renderApp('/transacoes', ({ operationName, variables }) => {
      if (operationName !== 'Transactions') return;
      if (variables.filter?.description === 'atrasada') return slow.promise;
      if (variables.filter?.description === 'nova')
        return rows([{ ...transaction, description: 'Resultado novo' }]);
    });
    await screen.findByRole('table');
    const search = screen.getByRole('searchbox', { name: 'Buscar' });
    fireEvent.change(search, { target: { value: 'a' } });
    fireEvent.change(search, { target: { value: 'atrasada' } });
    expect(calls('Transactions')).toHaveLength(1);
    await waitFor(() => expect(calls('Transactions')).toHaveLength(2));
    fireEvent.change(search, { target: { value: 'nova' } });
    expect(await screen.findByText('Resultado novo')).toBeInTheDocument();
    await act(async () =>
      slow.resolve(
        rows([{ ...transaction, description: 'Resultado atrasado' }]),
      ),
    );
    expect(screen.queryByText('Resultado atrasado')).not.toBeInTheDocument();
  });

  it('distingue conta vazia de filtros sem correspondência', async () => {
    const calls = renderApp('/transacoes', ({ operationName, variables }) => {
      if (operationName === 'Transactions')
        return variables.pageSize === 1 ? rows([transaction], 1, 1) : rows([]);
    });
    expect(
      await screen.findByText(
        'Nenhuma transação corresponde aos filtros selecionados.',
      ),
    ).toBeInTheDocument();
    expect(calls('Transactions').at(-1)).toEqual({ page: 1, pageSize: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(
      await screen.findByText('Nenhuma transação registrada ainda.'),
    ).toBeInTheDocument();
  });

  it('abre sobre o Dashboard, previne envio duplicado e trata refetch falho separadamente', async () => {
    const write = deferred();
    let dashboardRuns = 0;
    const calls = renderApp('/', ({ operationName }) => {
      if (operationName === 'CreateTransaction') return write.promise;
      if (operationName === 'Dashboard' && ++dashboardRuns === 2)
        return error('INTERNAL_SERVER_ERROR');
    });
    const dialog = await openCreate();
    expect(dialog.getByRole('radio', { name: 'Despesa' })).toBeChecked();
    await fillCreate(dialog);
    fireEvent.click(dialog.getByRole('radio', { name: 'Receita' }));
    const save = dialog.getByRole('button', { name: 'Salvar' });
    fireEvent.submit(save.closest('form')!);
    fireEvent.submit(save.closest('form')!);
    await waitFor(() => expect(calls('CreateTransaction')).toHaveLength(1));
    expect(
      dialog.getByRole('button', { name: 'Fechar diálogo' }),
    ).toBeDisabled();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(dialog.getByLabelText('Descrição')).toHaveValue(' Nova compra ');
    expect(calls('CreateTransaction')[0]?.input).toEqual({
      type: 'INCOME',
      description: 'Nova compra',
      date: '2026-12-02',
      amount: '1234.50',
      categoryId: category.id,
    });
    await act(async () =>
      write.resolve(data({ createTransaction: transaction })),
    );
    expect(
      await screen.findByText('Transação cadastrada.'),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Não foi possível obter os dados do Dashboard.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(
      await screen.findByRole('button', { name: 'Nova transação' }),
    ).toBeEnabled();
    expect(calls('CreateTransaction')).toHaveLength(1);
  });

  it('valida campos, preserva o formulário e mapeia categoria indisponível', async () => {
    let categoryQueries = 0;
    const calls = renderApp('/transacoes', ({ operationName }) => {
      if (operationName === 'CreateTransaction')
        return error('BAD_USER_INPUT', ['categoryId']);
      if (operationName === 'Categories' && ++categoryQueries > 2)
        return data({ categories: [] });
    });
    const dialog = await openCreate();
    await waitFor(() =>
      expect(dialog.getByRole('button', { name: 'Salvar' })).toBeEnabled(),
    );
    fireEvent.click(dialog.getByRole('button', { name: 'Salvar' }));
    expect(
      await dialog.findByLabelText('Descrição'),
    ).toHaveAccessibleDescription(
      'Informe uma descrição válida com até 240 caracteres.',
    );
    expect(calls('CreateTransaction')).toHaveLength(0);
    await fillCreate(dialog);
    fireEvent.click(dialog.getByRole('button', { name: 'Salvar' }));
    expect(
      await dialog.findByText(
        'A categoria selecionada não está disponível. Selecione outra.',
      ),
    ).toBeInTheDocument();
    expect(dialog.getByLabelText('Descrição')).toHaveValue(' Nova compra ');
    expect(
      await dialog.findByRole('link', { name: 'Ir para Categorias' }),
    ).toHaveAttribute('href', '/categorias');
  });

  it('edita apenas campos alterados e atualiza a lista e as contagens', async () => {
    let edited = false;
    const calls = renderApp('/transacoes', ({ operationName, variables }) => {
      if (operationName === 'UpdateTransaction') {
        edited = true;
        return data({
          updateTransaction: { ...transaction, ...(variables.input as object) },
        });
      }
      if (edited && operationName === 'Transactions')
        return rows([{ ...transaction, description: 'Editada' }]);
    });
    fireEvent.click(
      await screen.findByRole('button', { name: 'Editar Compra original' }),
    );
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Editar transação' }),
    );
    expect(dialog.getByLabelText('Valor')).toHaveValue('10,45');
    expect(dialog.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    fireEvent.change(dialog.getByLabelText('Descrição'), {
      target: { value: ' Editada ' },
    });
    await waitFor(() =>
      expect(dialog.getByRole('button', { name: 'Salvar' })).toBeEnabled(),
    );
    fireEvent.click(dialog.getByRole('button', { name: 'Salvar' }));
    expect(
      await screen.findByText('Transação atualizada.'),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Editar Editada' }),
    ).toBeInTheDocument();
    expect(calls('UpdateTransaction')).toEqual([
      { id: transaction.id, input: { description: 'Editada' } },
    ]);
    expect(calls('Categories').length).toBeGreaterThan(2);
  });

  it('permite cancelar e volta à página anterior ao excluir o único item da última página', async () => {
    let deleted = false;
    const calls = renderApp('/transacoes', ({ operationName, variables }) => {
      if (operationName === 'DeleteTransaction') {
        deleted = true;
        return data({ deleteTransaction: true });
      }
      if (operationName === 'Transactions')
        return rows(
          variables.page === 2
            ? [transaction]
            : [{ ...transaction, description: 'Outra transação' }],
          variables.page,
          10,
          deleted ? 10 : 11,
        );
    });
    await screen.findByRole('table');
    fireEvent.click(screen.getByRole('button', { name: 'Página 2' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Excluir Compra original' }),
    );
    let alert = within(await screen.findByRole('alertdialog'));
    await waitFor(() =>
      expect(alert.getByRole('button', { name: 'Cancelar' })).toHaveFocus(),
    );
    fireEvent.click(alert.getByRole('button', { name: 'Cancelar' }));
    expect(calls('DeleteTransaction')).toHaveLength(0);

    fireEvent.click(
      screen.getByRole('button', { name: 'Excluir Compra original' }),
    );
    alert = within(await screen.findByRole('alertdialog'));
    fireEvent.click(alert.getByRole('button', { name: 'Excluir' }));
    expect(await screen.findByText('Transação excluída.')).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Página 1' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(calls('Transactions').map(({ page }) => page)).toEqual([1, 2, 1]);
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Nova transação' }),
      ).toHaveFocus(),
    );
  });

  it('seleciona um mês fora das opções recentes com limites civis', async () => {
    const calls = renderApp();
    await screen.findByRole('table');
    await choose(
      screen.getByRole('combobox', { name: 'Período' }),
      'Escolher outro mês',
    );
    fireEvent.change(screen.getByLabelText('Mês'), { target: { value: '12' } });
    fireEvent.change(screen.getByLabelText('Ano'), {
      target: { value: '9999' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar período' }));
    await waitFor(() =>
      expect(calls('Transactions').at(-1)?.filter?.period).toEqual({
        startDate: '9999-12-01',
        endDate: '10000-01-01',
      }),
    );
  });

  it('preserva a edição após falha de comunicação e não repete a gravação', async () => {
    const calls = renderApp('/transacoes', ({ operationName }) => {
      if (operationName === 'UpdateTransaction')
        return new Response('', { status: 502 });
    });
    fireEvent.click(
      await screen.findByRole('button', { name: 'Editar Compra original' }),
    );
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Editar transação' }),
    );
    fireEvent.change(dialog.getByLabelText('Descrição'), {
      target: { value: 'Edição pendente' },
    });
    await waitFor(() =>
      expect(dialog.getByRole('button', { name: 'Salvar' })).toBeEnabled(),
    );
    fireEvent.click(dialog.getByRole('button', { name: 'Salvar' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Confira a lista de transações antes de tentar novamente.',
    );
    expect(dialog.getByLabelText('Descrição')).toHaveValue('Edição pendente');
    expect(calls('UpdateTransaction')).toHaveLength(1);
  });

  it.each([
    ['1032', '', '10,32', '10.32'],
    ['15000', '', '150,00', '150.00'],
    ['', 'R$\u00a01.500,32', '1.500,32', '1500.32'],
  ])(
    'envia ao GraphQL o valor canônico e o preserva ao mudar o tipo (%s %s)',
    async (digits, clipboard, display, canonical) => {
      const calls = renderApp();
      const dialog = await openCreate();
      await fillCreate(dialog);
      const amount = dialog.getByLabelText<HTMLInputElement>('Valor');
      if (clipboard) {
        fireEvent.paste(amount, {
          clipboardData: { getData: () => clipboard },
        });
      } else {
        fireEvent.change(amount, { target: { value: '' } });
        for (const digit of digits) {
          const raw = amount.value + digit;
          fireEvent.input(amount, {
            inputType: 'insertText',
            data: digit,
            target: { value: raw },
          });
        }
      }
      expect(amount).toHaveValue(display);
      fireEvent.click(dialog.getByRole('radio', { name: 'Receita' }));
      expect(amount).toHaveValue(display);
      fireEvent.click(dialog.getByRole('radio', { name: 'Despesa' }));
      expect(amount).toHaveValue(display);
      fireEvent.click(dialog.getByRole('button', { name: 'Salvar' }));
      await waitFor(() =>
        expect(calls('CreateTransaction')[0]?.input).toMatchObject({
          type: 'EXPENSE',
          amount: canonical,
        }),
      );
    },
  );

  it('substitui o valor preenchido em edição e envia a alteração parcial', async () => {
    const calls = renderApp();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Editar Compra original' }),
    );
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Editar transação' }),
    );
    const amount = dialog.getByLabelText<HTMLInputElement>('Valor');
    expect(amount).toHaveValue('10,45');
    amount.select();
    fireEvent.input(amount, {
      inputType: 'insertText',
      data: '1',
      target: { value: '1' },
    });
    for (const digit of '032') {
      fireEvent.input(amount, {
        inputType: 'insertText',
        data: digit,
        target: { value: amount.value + digit },
      });
    }
    expect(amount).toHaveValue('10,32');
    const save = dialog.getByRole('button', { name: 'Salvar' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() =>
      expect(calls('UpdateTransaction')).toEqual([
        { id: transaction.id, input: { amount: '10.32' } },
      ]),
    );
  });

  it('exibe a data civil com foco, limpa o campo e preenche a edição', async () => {
    renderApp();
    const dialog = await openCreate();
    const date = dialog.getByLabelText('Data');
    act(() => date.focus());
    expect(date).toHaveFocus();
    fireEvent.change(date, { target: { value: '2028-02-29' } });
    expect(dialog.getByText('29/02/2028')).toBeVisible();
    expect(date).toHaveFocus();
    expect(date).toHaveValue('2028-02-29');
    fireEvent.change(date, { target: { value: '' } });
    expect(date).toHaveValue('');
    expect(
      within(date.parentElement!.parentElement!.parentElement!).getByText(
        'Selecione',
      ),
    ).toBeVisible();
    fireEvent.click(dialog.getByRole('button', { name: 'Fechar diálogo' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Editar Compra original' }),
    );
    const edit = within(
      await screen.findByRole('dialog', { name: 'Editar transação' }),
    );
    expect(edit.getByLabelText('Data')).toHaveValue('2026-12-02');
    expect(edit.getByText('02/12/2026')).toBeVisible();
    expect(edit.getByLabelText('Valor')).toHaveValue('10,45');
  });

  it('apresenta categorias com nome e ícone colorido e indica a seleção', async () => {
    renderApp();
    const dialog = await openCreate();
    const select = dialog.getByRole('combobox', { name: 'Categoria' });
    await waitFor(() => expect(select).toBeEnabled());
    fireEvent.keyDown(select, { key: 'ArrowDown' });
    const option = await screen.findByRole('option', { name: 'Mercado' });
    expect(option.querySelector('svg.lucide-shopping-cart')).toHaveClass(
      'text-category-orange-dark',
    );
    expect(option).not.toHaveClass('bg-category-orange-light');
    expect(option.querySelector('[class*="bg-category-"]')).toBeNull();
    fireEvent.click(option);
    expect(select).toHaveTextContent('Mercado');
    fireEvent.keyDown(select, { key: 'ArrowDown' });
    expect(
      await screen.findByRole('option', { name: 'Mercado', selected: true }),
    ).toBeVisible();
  });

  it('valida depois de salvar e preserva erros legítimos até corrigir os campos', async () => {
    renderApp();
    const dialog = await openCreate();
    const description = dialog.getByLabelText('Descrição');
    await waitFor(() => expect(description).toHaveFocus());
    const income = dialog.getByRole('radio', { name: 'Receita' });
    act(() => income.focus());
    fireEvent.click(income);
    expect(description).not.toHaveAttribute('aria-invalid');
    expect(
      dialog.queryByText(/Informe uma descrição válida/),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(dialog.getByRole('button', { name: 'Salvar' })).toBeEnabled(),
    );
    fireEvent.click(dialog.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(description).toHaveAccessibleDescription(
        /Informe uma descrição válida/,
      ),
    );
    fireEvent.click(dialog.getByRole('radio', { name: 'Despesa' }));
    expect(description).toHaveAttribute('aria-invalid', 'true');
    fireEvent.change(description, { target: { value: 'Descrição corrigida' } });
    await waitFor(() =>
      expect(description).not.toHaveAttribute('aria-invalid'),
    );
    expect(dialog.getByLabelText('Data')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('descarta a listagem privada quando a sessão expira', async () => {
    const calls = renderApp('/transacoes', ({ operationName }) => {
      if (operationName === 'Transactions') return error('UNAUTHENTICATED');
    });
    expect(await screen.findByLabelText('E-mail')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(calls('Transactions')).toHaveLength(1);
  });
});
