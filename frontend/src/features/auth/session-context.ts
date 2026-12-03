import { createContext, useContext } from 'react';

import type { SessionStore } from './session-store';

export const SessionContext = createContext<SessionStore | null>(null);

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('O formulário precisa do provedor de sessão.');
  return session;
}
