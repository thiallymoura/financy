import { createContext, useContext } from 'react';

import type { Transaction } from './transaction-operations';

type TransactionModalActions = {
  openTransaction: (opener: HTMLElement, transaction?: Transaction) => void;
  announceSaved: (message: string) => void;
};

export const TransactionModalContext =
  createContext<TransactionModalActions | null>(null);

export function useTransactionModal() {
  const actions = useContext(TransactionModalContext);
  if (!actions)
    throw new Error('O modal de transação requer o layout autenticado.');
  return actions;
}
