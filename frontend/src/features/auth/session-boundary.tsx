import { ApolloProvider } from '@apollo/client/react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Outlet } from 'react-router';

import { FeedbackState } from '@/components/shared/feedback-state';

import { AuthLayout } from './auth-layout';
import { SessionContext } from './session-context';
import { createSessionStore, type SessionClientFactory } from './session-store';

export function SessionBoundary({
  clientFactory,
}: {
  clientFactory?: SessionClientFactory;
}) {
  const [session] = useState(() => createSessionStore(clientFactory));
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);

  useEffect(() => session.mount(), [session]);

  switch (state.kind) {
    case 'checking':
      return (
        <AuthLayout title="Verificando sessão">
          <FeedbackState
            state="loading"
            message="Aguarde a confirmação da sessão…"
          />
        </AuthLayout>
      );
    case 'unavailable':
      return (
        <AuthLayout title="Sessão indisponível">
          <FeedbackState
            state="error"
            message="Não foi possível verificar sua sessão."
            onRetry={session.retryVerification}
          />
        </AuthLayout>
      );
    case 'signing-out':
      return (
        <AuthLayout title="Saindo da conta">
          <FeedbackState
            state="loading"
            message="Aguarde a confirmação da saída…"
          />
        </AuthLayout>
      );
    case 'logout-unconfirmed':
      return (
        <AuthLayout title="Saída pendente">
          <FeedbackState
            state="error"
            message="Não foi possível confirmar sua saída. Tente novamente."
            onRetry={() => void session.signOut()}
          />
        </AuthLayout>
      );
    case 'guest':
      return (
        <SessionContext value={session}>
          <Outlet context={state} />
        </SessionContext>
      );
    case 'authenticated':
      return (
        <SessionContext value={session}>
          <ApolloProvider client={state.client}>
            <Outlet context={state} />
          </ApolloProvider>
        </SessionContext>
      );
  }
}
