import { gql } from '@apollo/client';
import { describe, expect, it, vi } from 'vitest';

import { createApolloClient } from '@/lib/apollo-client';

import { createSessionStore } from './session-store';

const profileA = {
  id: 'account-a',
  fullName: 'Pessoa A',
  email: 'a@example.test',
};
const profileB = {
  id: 'account-b',
  fullName: 'Pessoa B',
  email: 'b@example.test',
};
const input = {
  email: profileB.email,
  password: 'senha-ficticia',
  rememberMe: false,
};
const probe = gql`
  query PrivateProbe {
    me {
      id
      fullName
      email
    }
  }
`;

function json(body: object) {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function expired() {
  return json({
    errors: [
      { message: 'Sessão inválida', extensions: { code: 'UNAUTHENTICATED' } },
    ],
  });
}

function clientFrom(session: ReturnType<typeof createSessionStore>) {
  const state = session.getSnapshot();
  if (state.kind !== 'authenticated')
    throw new Error('Sessão de teste indisponível.');
  return state.client;
}

describe('gerações do Apollo Client', () => {
  it.each(['resultado', 'erro'])(
    'descarta %s tardio da edição após logout e entrada em outra conta',
    async (completion) => {
      let complete!: (response: Response) => void;
      const pending = new Promise<Response>((resolve) => {
        complete = resolve;
      });
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(json({ data: { me: profileA } }))
        .mockReturnValueOnce(pending)
        .mockResolvedValueOnce(json({ data: { signOut: true } }))
        .mockResolvedValueOnce(json({ data: { signIn: profileB } }))
        .mockResolvedValueOnce(json({ data: { me: profileB } }));
      const session = createSessionStore((onLost) =>
        createApolloClient(fetcher, onLost),
      );
      const unmount = session.mount();
      await vi.waitFor(() =>
        expect(session.getSnapshot().kind).toBe('authenticated'),
      );
      const update = session.updateProfile({ fullName: 'Nome tardio' });
      await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
      expect(session.getSnapshot()).toMatchObject({ updatingProfile: true });
      await session.signOut();
      await session.signIn(input);
      complete(
        completion === 'resultado'
          ? json({
              data: { updateProfile: { ...profileA, fullName: 'Nome tardio' } },
            })
          : expired(),
      );
      await expect(update).resolves.toBeUndefined();
      expect(session.getSnapshot()).toMatchObject({
        kind: 'authenticated',
        profile: profileB,
        updatingProfile: false,
      });
      expect(clientFrom(session).extract()).toEqual({});
      unmount();
    },
  );

  it('preserva o Apollo e descarta uma resposta com a identidade incorreta', async () => {
    const updatedA = { ...profileA, fullName: 'Áurea Vale' };
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ data: { me: profileA } }))
      .mockResolvedValueOnce(json({ data: { updateProfile: profileB } }))
      .mockResolvedValueOnce(json({ data: { updateProfile: updatedA } }));
    const session = createSessionStore((onLost) =>
      createApolloClient(fetcher, onLost),
    );
    const unmount = session.mount();
    await vi.waitFor(() =>
      expect(session.getSnapshot().kind).toBe('authenticated'),
    );
    const client = clientFrom(session);
    await expect(
      session.updateProfile({ fullName: 'Áurea Vale' }),
    ).rejects.toThrow();
    expect(session.getSnapshot()).toMatchObject({
      profile: profileA,
      updatingProfile: false,
    });
    await expect(
      session.updateProfile({ fullName: 'Áurea Vale' }),
    ).resolves.toEqual(updatedA);
    expect(session.getSnapshot()).toMatchObject({
      profile: updatedA,
      updatingProfile: false,
    });
    expect(clientFrom(session)).toBe(client);
    expect(client.extract()).toEqual({});
    expect(fetcher).toHaveBeenCalledTimes(3);
    unmount();
  });

  it('limpa o cache, cancela consulta observada e impede que resposta atrasada contamine a segunda conta', async () => {
    let complete!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      complete = resolve;
    });
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ data: { me: profileA } }))
      .mockReturnValueOnce(pending)
      .mockResolvedValueOnce(json({ data: { signOut: true } }))
      .mockResolvedValueOnce(json({ data: { signIn: profileB } }))
      .mockResolvedValueOnce(json({ data: { me: profileB } }));
    const session = createSessionStore((onLost) =>
      createApolloClient(fetcher, onLost),
    );
    const unmount = session.mount();
    await vi.waitFor(() =>
      expect(session.getSnapshot().kind).toBe('authenticated'),
    );
    const first = clientFrom(session);
    first.writeQuery({ query: probe, data: { me: profileA } });
    const before = first.extract();
    expect(JSON.stringify(before)).toContain(profileA.fullName);

    const watch = first.watchQuery({
      query: probe,
      fetchPolicy: 'network-only',
      context: { requiresSession: true },
    });
    const sub = watch.subscribe({ next: vi.fn(), error: vi.fn() });
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    const signal = fetcher.mock.calls[1][1]?.signal;
    await session.signOut();
    expect(session.getSnapshot()).toEqual({ kind: 'guest', notice: undefined });
    expect(signal?.aborted).toBe(true);
    await vi.waitFor(() => expect(first.extract()).toEqual({}));

    await session.signIn(input);
    const second = clientFrom(session);
    expect(second).not.toBe(first);
    expect(session.getSnapshot()).toMatchObject({
      kind: 'authenticated',
      profile: profileB,
    });
    complete(json({ data: { me: profileA } }));
    await pending;
    expect(second.extract()).toEqual({});
    expect(fetcher).toHaveBeenCalledTimes(5);
    sub.unsubscribe();
    unmount();
  });

  it('só invalida o cliente ativo quando uma operação marcada como privada perde a sessão', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ data: { me: profileA } }))
      .mockResolvedValueOnce(expired())
      .mockResolvedValueOnce(expired());
    const session = createSessionStore((onLost) =>
      createApolloClient(fetcher, onLost),
    );
    const unmount = session.mount();
    await vi.waitFor(() =>
      expect(session.getSnapshot().kind).toBe('authenticated'),
    );
    const client = clientFrom(session);

    await expect(
      client.query({ query: probe, fetchPolicy: 'no-cache' }),
    ).rejects.toThrow('Sessão');
    expect(session.getSnapshot().kind).toBe('authenticated');
    await expect(
      client.query({
        query: probe,
        fetchPolicy: 'no-cache',
        context: { requiresSession: true },
      }),
    ).rejects.toThrow();
    expect(session.getSnapshot()).toMatchObject({
      kind: 'guest',
      notice: 'Sua sessão expirou. Faça login para continuar.',
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
    unmount();
  });
});
