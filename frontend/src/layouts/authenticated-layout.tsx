import {
  Navigate,
  Outlet,
  useLocation,
  useMatch,
  useOutletContext,
} from 'react-router';

import type { ReadySession } from '@/features/auth/session-store';
import { TransactionModalHost } from '@/features/transactions/transaction-modal-host';

import { AuthenticatedHeader } from './authenticated-header';

export function AuthenticatedLayout() {
  const session = useOutletContext<ReadySession>();
  const root = useMatch('/');
  const location = useLocation();

  if (session.kind === 'guest') {
    return root ? <Outlet context={session} /> : <Navigate to="/" replace />;
  }

  return (
    <>
      <AuthenticatedHeader fullName={session.profile.fullName} />
      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8 lg:px-12 lg:pt-12 lg:pb-4">
        <TransactionModalHost key={session.profile.id + location.pathname}>
          <Outlet context={session} />
        </TransactionModalHost>
      </main>
    </>
  );
}
