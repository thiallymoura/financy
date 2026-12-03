import type { ApolloClient } from '@apollo/client';

export const privateContext = {
  requiresSession: true,
  queryDeduplication: false,
};

export function refreshFinancialData(
  client: ApolloClient,
  changingTransactionPage = false,
) {
  return client.refetchQueries({
    updateCache(cache) {
      for (const fieldName of [
        'transactions',
        'dashboard',
        'categories',
        'categoryStatistics',
      ]) {
        cache.evict({ id: 'ROOT_QUERY', fieldName });
      }
    },
    onQueryUpdated(query) {
      return !(
        changingTransactionPage &&
        query.queryName === 'Transactions' &&
        query.variables.pageSize === 10
      );
    },
  });
}
