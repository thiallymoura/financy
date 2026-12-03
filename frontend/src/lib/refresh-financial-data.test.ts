import { gql } from '@apollo/client';
import { expect, it } from 'vitest';

import { createApolloClient } from './apollo-client';
import { refreshFinancialData } from './refresh-financial-data';

it('invalida todas as variantes de transações e os indicadores sem limpar outras consultas', async () => {
  const client = createApolloClient();
  const transactions = gql`
    query TestTransactions($page: Int!, $filter: TransactionFilterInput) {
      transactions(page: $page, filter: $filter) {
        totalCount
      }
    }
  `;
  const roots = gql`
    query TestFinancialData {
      dashboard {
        month
      }
      categories {
        id
      }
      categoryStatistics {
        totalCategories
      }
      me {
        id
      }
    }
  `;
  client.cache.writeQuery({
    query: roots,
    data: {
      dashboard: { month: '2026-12' },
      categories: [],
      categoryStatistics: { totalCategories: 0 },
      me: { id: 'authorized-user' },
    },
  });
  for (const variables of [
    { page: 1 },
    { page: 2, filter: { type: 'EXPENSE' } },
  ]) {
    client.cache.writeQuery({
      query: transactions,
      variables,
      data: { transactions: { totalCount: 0 } },
    });
  }
  const fields = () => {
    const snapshot = client.cache.extract() as { ROOT_QUERY?: object };
    return Object.keys(snapshot.ROOT_QUERY ?? {});
  };
  expect(fields().filter((key) => key.startsWith('transactions'))).toHaveLength(
    2,
  );
  await refreshFinancialData(client);
  expect(fields().sort()).toEqual(['__typename', 'me']);
});
