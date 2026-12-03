import { useApolloClient, useQuery } from '@apollo/client/react';
import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';

import { FeedbackState } from '@/components/shared/feedback-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  privateContext,
  refreshFinancialData,
} from '@/lib/refresh-financial-data';

import { CategoryCard } from './category-card';
import { CategoryModal } from './category-modal';
import {
  CATEGORIES,
  CATEGORY_STATISTICS,
  type CategoryOption,
} from './category-operations';
import { CategoryStatistics } from './category-statistics';
import { DeleteCategoryDialog } from './delete-category-dialog';

type DialogRequest =
  | { action: 'edit'; trigger: HTMLElement; category?: CategoryOption }
  | { action: 'delete'; trigger: HTMLElement; category: CategoryOption };

const options = {
  context: privateContext,
  fetchPolicy: 'network-only',
  notifyOnNetworkStatusChange: true,
} as const;

export default function CategoriesPage() {
  const client = useApolloClient();
  const categories = useQuery(CATEGORIES, options);
  const statistics = useQuery(CATEGORY_STATISTICS, options);
  const [dialog, setDialog] = useState<DialogRequest>();
  const [notice, setNotice] = useState('');
  const [refreshFailed, setRefreshFailed] = useState(false);
  const newButton = useRef<HTMLButtonElement>(null);
  const focusMain = useRef(false);

  function refresh() {
    setRefreshFailed(false);
    void refreshFinancialData(client).catch(() => setRefreshFailed(true));
  }

  function saved(message: string) {
    focusMain.current = dialog?.action === 'delete';
    setDialog(undefined);
    setNotice(message);
    refresh();
  }

  function missing() {
    focusMain.current = true;
    setDialog(undefined);
    setNotice('A categoria deixou de estar disponível.');
    refresh();
  }

  function restoreFocus() {
    if (!focusMain.current && dialog?.trigger.isConnected)
      dialog.trigger.focus();
    else newButton.current?.focus();
    focusMain.current = false;
  }

  const records = categories.data?.categories;
  const totals = statistics.data?.categoryStatistics;

  return (
    <section className="grid min-w-0 grid-cols-1 gap-6 lg:gap-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-page-title font-bold">Categorias</h1>
          <p className="mt-1 text-copy text-muted-foreground">
            Organize suas transações por categorias
          </p>
        </div>
        <Button
          size="small"
          ref={newButton}
          onClick={(event) =>
            setDialog({ action: 'edit', trigger: event.currentTarget })
          }
        >
          <Plus aria-hidden="true" /> Nova categoria
        </Button>
      </header>
      <p
        role="status"
        className={notice ? 'text-label text-muted-foreground' : 'sr-only'}
      >
        {notice}
      </p>
      {refreshFailed && (
        <FeedbackState
          state="error"
          message="A operação foi concluída, mas alguns dados não puderam ser atualizados."
          onRetry={refresh}
        />
      )}
      {statistics.error ? (
        <Card className="p-6">
          <FeedbackState
            state="error"
            message="Não foi possível carregar os indicadores de categorias."
            onRetry={() => void statistics.refetch().catch(() => undefined)}
          />
        </Card>
      ) : totals ? (
        <CategoryStatistics statistics={totals} />
      ) : (
        <Card className="p-6">
          <FeedbackState
            state="loading"
            message="Carregando indicadores de categorias…"
          />
        </Card>
      )}
      {categories.error ? (
        <Card className="p-6">
          <FeedbackState
            state="error"
            message="Não foi possível carregar as categorias."
            onRetry={() => void categories.refetch().catch(() => undefined)}
          />
        </Card>
      ) : !records ? (
        <Card className="p-6">
          <FeedbackState state="loading" message="Carregando categorias…" />
        </Card>
      ) : records.length ? (
        <ul
          aria-label="Categorias cadastradas"
          className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4"
        >
          {records.map((category) => (
            <li key={category.id} className="grid min-w-0">
              <CategoryCard
                category={category}
                onEdit={(trigger) =>
                  setDialog({ action: 'edit', trigger, category })
                }
                onDelete={(trigger) =>
                  setDialog({ action: 'delete', trigger, category })
                }
              />
            </li>
          ))}
        </ul>
      ) : (
        <Card className="p-6">
          <FeedbackState
            state="empty"
            message="Nenhuma categoria cadastrada. Use Nova categoria para criar a primeira."
          />
        </Card>
      )}
      {dialog?.action === 'edit' && (
        <CategoryModal
          category={dialog.category}
          onClose={() => setDialog(undefined)}
          onSaved={saved}
          onMissing={missing}
          restoreFocus={restoreFocus}
        />
      )}
      {dialog?.action === 'delete' && (
        <DeleteCategoryDialog
          category={dialog.category}
          transactionCount={
            records?.find(({ id }) => id === dialog.category.id)
              ?.transactionCount
          }
          onClose={() => setDialog(undefined)}
          onSaved={saved}
          onMissing={missing}
          restoreFocus={restoreFocus}
          onInUse={() =>
            void refreshFinancialData(client).catch(() => undefined)
          }
        />
      )}
    </section>
  );
}
