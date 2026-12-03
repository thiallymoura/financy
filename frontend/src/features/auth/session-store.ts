import { type ApolloClient } from '@apollo/client';

import { createApolloClient } from '@/lib/apollo-client';

import { hasGraphQLCode } from './auth-errors';
import {
  ME,
  SIGN_IN,
  SIGN_OUT,
  SIGN_UP,
  UPDATE_PROFILE,
  type SignInInput,
  type SignUpInput,
  type UpdateProfileInput,
  type UserProfile,
} from './auth-operations';

export type SessionClientFactory = (onSessionLost: () => void) => ApolloClient;

type SessionState =
  | { kind: 'checking' | 'unavailable' | 'signing-out' | 'logout-unconfirmed' }
  | { kind: 'guest'; notice?: string }
  | {
      kind: 'authenticated';
      profile: UserProfile;
      client: ApolloClient;
      updatingProfile: boolean;
    };

export type ReadySession = Extract<
  SessionState,
  { kind: 'guest' | 'authenticated' }
>;

type Generation = { client: ApolloClient };

const newSessionClient: SessionClientFactory = (onSessionLost) =>
  createApolloClient(undefined, onSessionLost);

export function createSessionStore(clientFactory = newSessionClient) {
  let state: SessionState = { kind: 'checking' };
  let active: Generation | undefined;
  let mount = 0;
  let pending = false;
  let confirmingSignIn = false;
  const listeners = new Set<() => void>();

  function publish(next: SessionState) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  function retire() {
    const previous = active;
    active = undefined;
    previous?.client.stop();
    void previous?.client.clearStore().catch(() => undefined);
  }

  function guest(notice?: string) {
    confirmingSignIn = false;
    publish({ kind: 'guest', notice });
  }

  function createGeneration(): Generation {
    const generation: Generation = {
      client: clientFactory(() => {
        if (active === generation && state.kind === 'authenticated') {
          retire();
          createGeneration();
          guest('Sua sessão expirou. Faça login para continuar.');
        }
      }),
    };
    active = generation;
    return generation;
  }

  async function verify(generation: Generation) {
    publish({ kind: 'checking' });

    try {
      const { data } = await generation.client.query({
        query: ME,
        fetchPolicy: 'no-cache',
      });
      if (active !== generation) return;

      if (!data?.me) {
        publish({ kind: 'unavailable' });
        return;
      }

      confirmingSignIn = false;
      publish({
        kind: 'authenticated',
        profile: data.me,
        client: generation.client,
        updatingProfile: false,
      });
    } catch (error) {
      if (active !== generation) return;

      if (hasGraphQLCode(error, 'UNAUTHENTICATED')) {
        guest(
          confirmingSignIn
            ? 'Não foi possível iniciar a sessão. Verifique se o navegador permite cookies e tente novamente.'
            : undefined,
        );
      } else {
        publish({ kind: 'unavailable' });
      }
    }
  }

  async function signIn(input: SignInInput) {
    const generation = active;
    if (!generation || state.kind !== 'guest' || pending) return;
    pending = true;

    try {
      const { data } = await generation.client.mutate({
        mutation: SIGN_IN,
        variables: { input },
        fetchPolicy: 'no-cache',
      });
      if (active !== generation) return;
      if (!data?.signIn) throw new Error('Login sem resposta.');

      retire();
      confirmingSignIn = true;
      await verify(createGeneration());
    } finally {
      pending = false;
    }
  }

  async function signUp(input: SignUpInput): Promise<boolean> {
    const generation = active;
    if (!generation || state.kind !== 'guest' || pending) return false;
    pending = true;

    try {
      const { data } = await generation.client.mutate({
        mutation: SIGN_UP,
        variables: { input },
        fetchPolicy: 'no-cache',
      });
      if (active !== generation) return false;
      if (!data?.signUp) throw new Error('Cadastro sem resposta.');
      return true;
    } finally {
      pending = false;
    }
  }

  async function updateProfile(
    input: UpdateProfileInput,
  ): Promise<UserProfile | undefined> {
    const generation = active;
    if (!generation || state.kind !== 'authenticated' || state.updatingProfile)
      return;
    const { id } = state.profile;
    const current = () =>
      active === generation &&
      state.kind === 'authenticated' &&
      state.profile.id === id;
    publish({ ...state, updatingProfile: true });

    try {
      const { data } = await generation.client.mutate({
        mutation: UPDATE_PROFILE,
        variables: { input: { fullName: input.fullName } },
        context: { requiresSession: true },
        fetchPolicy: 'no-cache',
      });
      if (!current() || state.kind !== 'authenticated') return;
      if (data?.updateProfile?.id !== id)
        throw new Error('Resposta de perfil inesperada.');
      publish({
        ...state,
        profile: data.updateProfile,
        updatingProfile: false,
      });
      return data.updateProfile;
    } catch (error) {
      if (current()) throw error;
    } finally {
      if (
        current() &&
        state.kind === 'authenticated' &&
        state.updatingProfile
      ) {
        publish({ ...state, updatingProfile: false });
      }
    }
  }

  async function signOut() {
    const generation = active;
    if (
      !generation ||
      pending ||
      (state.kind !== 'authenticated' && state.kind !== 'logout-unconfirmed')
    )
      return;
    pending = true;
    publish({ kind: 'signing-out' });

    try {
      const { data } = await generation.client.mutate({
        mutation: SIGN_OUT,
        fetchPolicy: 'no-cache',
      });
      if (active !== generation) return;

      if (data?.signOut === true) {
        retire();
        createGeneration();
        guest();
      } else {
        publish({ kind: 'logout-unconfirmed' });
      }
    } catch {
      if (active === generation) publish({ kind: 'logout-unconfirmed' });
    } finally {
      pending = false;
    }
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    mount() {
      const lease = ++mount;
      if (!active) void verify(createGeneration());

      return () => {
        // Uma remontagem síncrona do StrictMode reaproveita a verificação já iniciada.
        queueMicrotask(() => {
          if (mount === lease) retire();
        });
      };
    },
    retryVerification() {
      if (state.kind === 'unavailable' && active) void verify(active);
    },
    signIn,
    signUp,
    signOut,
    updateProfile,
  };
}

export type SessionStore = ReturnType<typeof createSessionStore>;
