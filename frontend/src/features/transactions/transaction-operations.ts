import { gql, type TypedDocumentNode } from '@apollo/client';

import type { RecentTransaction } from '@/features/dashboard/dashboard-operations';

export type Transaction = RecentTransaction;
export type TransactionType = Transaction['type'];
export type TransactionInput = {
  description: string;
  type: TransactionType;
  date: string;
  amount: string;
  categoryId: string;
};
export type TransactionPeriod = { startDate: string; endDate: string };
type TransactionFilter = {
  description?: string;
  type?: TransactionType;
  categoryId?: string;
  period?: TransactionPeriod;
};
export type TransactionVariables = {
  filter?: TransactionFilter;
  page: number;
  pageSize: number;
};
export type TransactionPage = {
  items: Transaction[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
};

const transactionFields = gql`
  fragment TransactionFields on Transaction {
    id
    description
    type
    date
    amount
    category {
      id
      title
      icon
      color
    }
  }
`;

export const TRANSACTIONS: TypedDocumentNode<
  { transactions: TransactionPage },
  TransactionVariables
> = gql`
  query Transactions(
    $filter: TransactionFilterInput
    $page: Int!
    $pageSize: Int!
  ) {
    transactions(filter: $filter, page: $page, pageSize: $pageSize) {
      items {
        ...TransactionFields
      }
      page
      pageSize
      totalCount
      totalPages
    }
  }
  ${transactionFields}
`;

export const CREATE_TRANSACTION: TypedDocumentNode<
  { createTransaction: Transaction },
  { input: TransactionInput }
> = gql`
  mutation CreateTransaction($input: CreateTransactionInput!) {
    createTransaction(input: $input) {
      ...TransactionFields
    }
  }
  ${transactionFields}
`;

export const UPDATE_TRANSACTION: TypedDocumentNode<
  { updateTransaction: Transaction },
  { id: string; input: Partial<TransactionInput> }
> = gql`
  mutation UpdateTransaction($id: ID!, $input: UpdateTransactionInput!) {
    updateTransaction(id: $id, input: $input) {
      ...TransactionFields
    }
  }
  ${transactionFields}
`;

export const DELETE_TRANSACTION: TypedDocumentNode<
  { deleteTransaction: boolean },
  { id: string }
> = gql`
  mutation DeleteTransaction($id: ID!) {
    deleteTransaction(id: $id)
  }
`;
