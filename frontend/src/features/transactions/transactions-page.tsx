import { NetworkStatus } from '@apollo/client';
import { skipToken, useApolloClient, useQuery } from '@apollo/client/react';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { FeedbackState } from '@/components/shared/feedback-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CATEGORIES } from '@/features/categories/category-operations';

import { DeleteTransactionDialog } from './delete-transaction-dialog';
import { hasTransactionError } from './transaction-errors';
import { TransactionFilters, type Filters } from './transaction-filters';
import { useTransactionModal } from './transaction-modal-context';
import {
  TRANSACTIONS,
  type Transaction,
  type TransactionVariables,
} from './transaction-operations';
import { TransactionPagination } from './transaction-pagination';
import { privateContext, refreshTransactionData } from './transaction-refresh';
import { currentRecifeMonth, monthPeriod } from './transaction-schemas';
import { TransactionTable } from './transaction-table';

const emptyFilters: Filters = {
  description: '',
  type: '',
  categoryId: '',
  month: '',
};
const queryOptions = {
  context: privateContext,
  fetchPolicy: 'network-only',
  errorPolicy: 'none',
  notifyOnNetworkStatusChange: true,
} as const;

function transactionVariables(
  filters: Filters,
  page: number,
): TransactionVariables {
  const filter = {
    ...(filters.description && { description: filters.description }),
    ...(filters.type && { type: filters.type }),
    ...(filters.categoryId && { categoryId: filters.categoryId }),
    ...(filters.month && { period: monthPeriod(filters.month) }),
  };
  return {
    page,
    pageSize: 10,
    ...(Object.keys(filter).length > 0 && { filter }),
  };
}

export default function TransactionsPage() {
  const client = useApolloClient();
  const { openTransaction, announceSaved } = useTransactionModal();
  const [currentMonth] = useState(currentRecifeMonth);
  const [search, setSearch] = useState('');
  const [categoryNotice, setCategoryNotice] = useState('');
  const [view, setView] = useState({
    filters: { ...emptyFilters, month: currentMonth },
    page: 1,
  });
  const [deletion, setDeletion] = useState<{
    opener: HTMLElement;
    transaction: Transaction;
  }>();
  const newButton = useRef<HTMLButtonElement>(null);
  const focusAfterDelete = useRef<HTMLElement | null>(null);
  const focusPage = useRef(false);

  useEffect(() => {
    const description = search.trim();
    if (description === view.filters.description) return;
    const timer = window.setTimeout(() => {
      setView(({ filters }) => ({
        filters: { ...filters, description },
        page: 1,
      }));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, view.filters.description]);

  const categoryQuery = useQuery(CATEGORIES, queryOptions);
  const availableCategories = categoryQuery.data?.categories;
  if (
    view.filters.categoryId &&
    !categoryQuery.loading &&
    !categoryQuery.error &&
    availableCategories &&
    !availableCategories.some(({ id }) => id === view.filters.categoryId)
  ) {
    setView({ filters: { ...view.filters, categoryId: '' }, page: 1 });
    setCategoryNotice(
      'A categoria selecionada deixou de estar disponível. O filtro de categoria foi limpo.',
    );
  }
  const variables = transactionVariables(view.filters, view.page);
  const listing = useQuery(TRANSACTIONS, { ...queryOptions, variables });
  const result = listing.data?.transactions;
  useEffect(() => {
    if (listing.loading || !focusPage.current) return;
    focusPage.current = false;
    if (document.activeElement !== document.body) return;
    const current = document.querySelector<HTMLButtonElement>(
      '[aria-label="Paginação de transações"] [aria-current="page"]',
    );
    (current ?? newButton.current)?.focus();
  }, [listing.loading, result]);
  const probeNeeded =
    !listing.loading &&
    !listing.error &&
    !!variables.filter &&
    result?.totalCount === 0;
  const history = useQuery(
    TRANSACTIONS,
    probeNeeded
      ? { ...queryOptions, variables: { page: 1, pageSize: 1 } }
      : skipToken,
  );

  const lastPage = Math.max(1, result?.totalPages ?? 1);
  const invalidPage =
    !listing.loading &&
    !listing.error &&
    !!result &&
    result.page === view.page &&
    view.page > lastPage;
  if (invalidPage) setView({ ...view, page: lastPage });

  function applyFilters(next: Partial<Filters>) {
    setCategoryNotice('');
    setView(({ filters }) => ({
      filters: { ...filters, description: search.trim(), ...next },
      page: 1,
    }));
  }

  function removeResult(confirmed: boolean) {
    if (!deletion) return;
    const removedIndex =
      result?.items.findIndex(({ id }) => id === deletion.transaction.id) ?? -1;
    const previousPage =
      !!result &&
      !listing.loading &&
      removedIndex >= 0 &&
      result.page === view.page &&
      result.page === result.totalPages &&
      result.page > 1 &&
      result.items.length === 1;
    if (previousPage) setView({ ...view, page: view.page - 1 });
    const neighbor =
      result?.items[removedIndex + 1] ?? result?.items[removedIndex - 1];
    focusAfterDelete.current = neighbor
      ? document.querySelector<HTMLElement>(
          `[data-transaction-edit="${neighbor.id}"]`,
        )
      : null;
    setDeletion(undefined);
    announceSaved(
      confirmed
        ? 'Transação excluída.'
        : 'A transação deixou de estar disponível.',
    );
    void refreshTransactionData(client, previousPage).catch(() => undefined);
  }

  const filtering =
    listing.loading && listing.networkStatus !== NetworkStatus.refetch;
  const noHistory =
    result?.totalCount === 0 &&
    (!variables.filter ||
      (!history.loading &&
        !history.error &&
        history.data?.transactions.totalCount === 0));

  return (
    <section className="grid min-w-0 grid-cols-1 gap-6 lg:gap-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-page-title font-bold">Transações</h1>
          <p className="mt-1 text-copy text-muted-foreground">
            Gerencie todas as suas transações financeiras
          </p>
        </div>
        <Button
          ref={newButton}
          data-transaction-trigger
          size="small"
          onClick={(event) => openTransaction(event.currentTarget)}
        >
          <Plus aria-hidden="true" />
          Nova transação
        </Button>
      </header>
      <TransactionFilters
        filters={view.filters}
        search={search}
        currentMonth={currentMonth}
        categories={categoryQuery.data?.categories}
        categoriesLoading={categoryQuery.loading}
        categoriesFailed={!!categoryQuery.error}
        onCategoriesRetry={() =>
          void categoryQuery.refetch().catch(() => undefined)
        }
        onSearch={setSearch}
        onFilters={applyFilters}
        onClear={() => {
          setCategoryNotice('');
          setSearch('');
          setView({ filters: emptyFilters, page: 1 });
        }}
      />
      {categoryNotice && (
        <p role="status" className="text-label text-muted-foreground">
          {categoryNotice}
        </p>
      )}
      <Card className="min-w-0" aria-busy={listing.loading || invalidPage}>
        {listing.error ? (
          <div className="p-6">
            <FeedbackState
              state="error"
              message={
                hasTransactionError(listing.error, 'BAD_USER_INPUT')
                  ? 'Confira os filtros selecionados e tente novamente.'
                  : 'Não foi possível carregar as transações.'
              }
              onRetry={() => void listing.refetch().catch(() => undefined)}
            />
          </div>
        ) : filtering ||
          invalidPage ||
          !result ||
          (probeNeeded && history.loading) ? (
          <div className="p-6">
            <FeedbackState state="loading" message="Carregando transações…" />
          </div>
        ) : result.items.length ? (
          <>
            {listing.loading && (
              <p className="sr-only" role="status">
                Atualizando transações…
              </p>
            )}
            <TransactionTable
              items={result.items}
              onEdit={openTransaction}
              onDelete={(opener, transaction) => {
                focusAfterDelete.current = opener;
                setDeletion({ opener, transaction });
              }}
            />
            <TransactionPagination
              result={result}
              onPage={(page) => {
                if (page === view.page) return;
                focusPage.current = true;
                setView({ ...view, page });
              }}
            />
          </>
        ) : (
          <div className="p-6">
            <FeedbackState
              state="empty"
              message={
                noHistory
                  ? 'Nenhuma transação registrada ainda.'
                  : 'Nenhuma transação corresponde aos filtros selecionados.'
              }
            />
          </div>
        )}
      </Card>
      {deletion && (
        <DeleteTransactionDialog
          transaction={deletion.transaction}
          onClose={() => setDeletion(undefined)}
          onRemoved={removeResult}
          restoreFocus={() => {
            const target = focusAfterDelete.current;
            if (target?.isConnected) target.focus();
            else newButton.current?.focus();
          }}
        />
      )}
    </section>
  );
}
