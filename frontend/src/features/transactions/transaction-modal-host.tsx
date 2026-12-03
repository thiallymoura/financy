import { lazy, Suspense, useState, type ReactNode } from 'react';

import { FeedbackState } from '@/components/shared/feedback-state';

import { TransactionModalContext } from './transaction-modal-context';
import type { Transaction } from './transaction-operations';

const TransactionModal = lazy(() => import('./transaction-modal'));

export function TransactionModalHost({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<{
    opener: HTMLElement;
    transaction?: Transaction;
  }>();
  const [notice, setNotice] = useState('');

  return (
    <TransactionModalContext
      value={{
        openTransaction(opener, transaction) {
          setNotice('');
          setRequest({ opener, transaction });
        },
        announceSaved: setNotice,
      }}
    >
      <div
        role="status"
        className={notice ? 'mb-4 text-label text-positive' : 'sr-only'}
      >
        {notice}
      </div>
      {children}
      {request && (
        <Suspense
          fallback={
            <FeedbackState state="loading" message="Carregando formulário…" />
          }
        >
          <TransactionModal
            transaction={request.transaction}
            opener={request.opener}
            onClose={() => setRequest(undefined)}
            onSaved={(message) => {
              setRequest(undefined);
              setNotice(message);
            }}
          />
        </Suspense>
      )}
    </TransactionModalContext>
  );
}
