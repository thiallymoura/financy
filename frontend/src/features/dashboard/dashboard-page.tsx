import { NetworkStatus } from '@apollo/client';
import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { useQuery } from '@apollo/client/react';

import { FeedbackState } from '@/components/shared/feedback-state';
import { Card } from '@/components/ui/card';
import { privateContext } from '@/features/transactions/transaction-refresh';
import { formatReferenceMonth } from '@/lib/format-finance';

import { FinancialCards } from './components/financial-cards';
import { MonthlyCategories } from './components/monthly-categories';
import { RecentTransactions } from './components/recent-transactions';
import { DASHBOARD } from './dashboard-operations';

export default function DashboardPage({ fullName }: { fullName: string }) {
  const firstName = fullName.trim().split(/\s+/u, 1)[0];
  const greeting = (
    <h1 className="min-w-0 wrap-anywhere text-page-title font-semibold text-foreground">
      {firstName ? `Olá, ${firstName}!` : 'Olá!'}
    </h1>
  );
  const { data, loading, error, networkStatus, refetch } = useQuery(DASHBOARD, {
    context: privateContext,
    fetchPolicy: 'network-only',
    errorPolicy: 'none',
    notifyOnNetworkStatusChange: true,
  });

  const dashboard =
    (loading && networkStatus !== NetworkStatus.refetch) || error
      ? undefined
      : data?.dashboard;
  const period = dashboard ? formatReferenceMonth(dashboard.month) : '';

  return (
    <div
      className="grid min-w-0 grid-cols-1 gap-6"
      aria-busy={dashboard ? loading : undefined}
    >
      <div className="grid min-w-0 grid-cols-1 gap-4">
        {greeting}
        {dashboard ? (
          <FinancialCards data={dashboard} period={period} />
        ) : (
          <Card className="p-6">
            {loading ? (
              <FeedbackState
                state="loading"
                message="Carregando dados do Dashboard…"
              />
            ) : (
              <FeedbackState
                state="error"
                message={
                  CombinedGraphQLErrors.is(error)
                    ? 'Não foi possível obter os dados do Dashboard.'
                    : 'Não foi possível comunicar com o Financy.'
                }
                onRetry={() => {
                  void refetch().catch(() => undefined);
                }}
              />
            )}
          </Card>
        )}
      </div>
      {dashboard && (
        <div className="grid items-start gap-6 lg:grid-cols-3">
          <RecentTransactions transactions={dashboard.recentTransactions} />
          <MonthlyCategories
            categories={dashboard.monthlyCategorySummary}
            period={period}
            hasHistory={dashboard.recentTransactions.length > 0}
          />
        </div>
      )}
    </div>
  );
}
