import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import { parseSetCookie } from 'cookie';
import { jwtVerify, SignJWT } from 'jose';
import request, { type Response } from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { configureApp } from '../src/app-setup.js';
import { SessionsService } from '../src/auth/sessions.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { requireTestDatabaseUrl } from './test-database.js';

const origin = 'http://localhost:5173';
const password = 'fixture-password-123';
const profileFields = 'id fullName email';
const signUp = `mutation ($input: SignUpInput!) { signUp(input: $input) { ${profileFields} } }`;
const signIn = `mutation ($input: SignInInput!) { signIn(input: $input) { ${profileFields} } }`;
const me = `query { me { ${profileFields} } }`;
const update = `mutation ($input: UpdateProfileInput!) { updateProfile(input: $input) { ${profileFields} } }`;
const signOut = 'mutation { signOut }';

function send(
  app: INestApplication,
  query: string,
  variables?: object,
  options: { origin?: string | null; token?: string } = {},
) {
  const operation = request(app.getHttpServer())
    .post('/graphql')
    .send({ query, variables });
  if (options.origin !== null)
    operation.set('Origin', options.origin ?? origin);
  if (options.token)
    operation.set('Cookie', `financy_session=${options.token}`);
  return operation;
}

function expectError(response: Response, code: string) {
  expect(response.body.errors?.[0]?.extensions?.code).toBe(code);
}

function responseCookie(response: Response) {
  const header: unknown = response.headers['set-cookie'];
  const value: unknown = Array.isArray(header) ? header[0] : header;
  if (typeof value !== 'string') {
    throw new Error('O cabeçalho Set-Cookie está ausente.');
  }
  const cookie = parseSetCookie(value);
  if (cookie.value === undefined) {
    throw new Error('O valor do cookie de sessão está ausente.');
  }
  return { ...cookie, value: cookie.value };
}

async function startTestApp() {
  requireTestDatabaseUrl();
  const { AppModule } = await import('../src/app.module.js');
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = module.createNestApplication({ logger: false });
  configureApp(app);
  await app.init();
  return app;
}

describe('autenticação e perfil GraphQL', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let fixtureHash: string;
  let secret: Uint8Array;
  const emails = new Set<string>();

  beforeAll(async () => {
    app = await startTestApp();
    prisma = app.get(PrismaService);
    fixtureHash = await bcrypt.hash(password, 12);
    const key = process.env.JWT_SECRET;
    if (!key) throw new Error('O ambiente de teste exige JWT_SECRET.');
    secret = Buffer.from(key, 'hex');
  });

  afterAll(async () => {
    try {
      if (prisma) {
        const where = { email: { in: [...emails] } };
        await prisma.$transaction([
          prisma.session.deleteMany({ where: { user: where } }),
          prisma.user.deleteMany({ where }),
        ]);
      }
    } finally {
      await app?.close();
    }
  });

  function newEmail() {
    const email = `auth-${randomUUID()}@example.test`;
    emails.add(email);
    return email;
  }

  function createUser() {
    return prisma.user.create({
      data: {
        email: newEmail(),
        fullName: 'Pessoa de teste',
        passwordHash: fixtureHash,
      },
      select: { id: true, fullName: true, email: true },
    });
  }

  function login(email: string, rememberMe?: boolean) {
    return send(app, signIn, { input: { email, password, rememberMe } }).expect(
      200,
    );
  }

  function makeToken(
    userId: string,
    sessionId: string,
    options: { expired?: boolean; audience?: string; issuer?: string } = {},
  ) {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT()
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuer(options.issuer ?? 'financy')
      .setAudience(options.audience ?? 'financy-web')
      .setSubject(userId)
      .setJti(sessionId)
      .setIssuedAt(now - 60)
      .setExpirationTime(options.expired ? now - 1 : now + 60)
      .sign(secret);
  }

  it('cadastra com normalização, bcrypt de custo 12 e sem autenticação automática', async () => {
    const email = newEmail();
    const response = await send(app, signUp, {
      input: {
        fullName: '  Pessoa Fictícia  ',
        email: ` ${email.toUpperCase()} `,
        password,
      },
    })
      .expect(200)
      .expect('Cache-Control', 'no-store');
    expect(response.body.errors).toBeUndefined();
    const record = await prisma.user.findUniqueOrThrow({
      where: { email },
      include: { _count: { select: { sessions: true, categories: true } } },
    });
    expect(response.body.data.signUp).toEqual({
      id: record.id,
      fullName: 'Pessoa Fictícia',
      email,
    });
    expect(record._count).toEqual({ sessions: 0, categories: 0 });
    expect(bcrypt.getRounds(record.passwordHash)).toBe(12);
    expect(await bcrypt.compare(password, record.passwordHash)).toBe(true);
    expect(response.headers['set-cookie']).toBeUndefined();
    expect(response.text.includes(record.passwordHash)).toBe(false);
  });

  it('identifica campos inválidos sem repetir os valores', async () => {
    const response = await send(app, signUp, {
      input: { fullName: ' ', email: 'invalid-input-marker', password: 'abc' },
    }).expect(200);
    expectError(response, 'BAD_USER_INPUT');
    expect(response.body.errors[0].extensions.fields).toEqual([
      'fullName',
      'email',
      'password',
    ]);
    expect(response.text.includes('invalid-input-marker')).toBe(false);
  });

  it('rejeita caractere nulo no nome de cadastro e perfil sem gravar a entrada', async () => {
    const email = newEmail();
    const fullName = 'Ana\0Conceição';
    const registration = await send(app, signUp, {
      input: { fullName, email, password },
    }).expect(200);
    const error = {
      message: 'Dados de entrada inválidos.',
      extensions: { code: 'BAD_USER_INPUT', fields: ['fullName'] },
    };
    expect(registration.body.errors).toMatchObject([error]);
    expect(await prisma.user.count({ where: { email } })).toBe(0);

    const user = await createUser();
    const token = await app.get(SessionsService).issue(user.id, false);
    const invalidUpdate = await send(
      app,
      update,
      { input: { fullName } },
      { token },
    ).expect(200);
    expect(invalidUpdate.body.errors).toMatchObject([error]);
    expect(
      await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        select: { fullName: true },
      }),
    ).toEqual({ fullName: user.fullName });

    const validName = 'Ana  Conceição 😀';
    const validUpdate = await send(
      app,
      update,
      { input: { fullName: ' ' + validName + ' ' } },
      { token },
    ).expect(200);
    expect(validUpdate.body.data.updateProfile.fullName).toBe(validName);
  });

  it('trata cadastros concorrentes do mesmo e-mail como sucesso e conflito', async () => {
    const email = newEmail();
    const responses = await Promise.all(
      [email, email.toUpperCase()].map((address) =>
        send(app, signUp, {
          input: { fullName: 'Pessoa Fictícia', email: address, password },
        }).expect(200),
      ),
    );
    expect(responses.filter(({ body }) => body.data?.signUp)).toHaveLength(1);
    expect(
      responses.filter(
        ({ body }) => body.errors?.[0]?.extensions?.code === 'CONFLICT',
      ),
    ).toHaveLength(1);
    expect(await prisma.user.count({ where: { email } })).toBe(1);
  });

  it('usa a mesma falha de credenciais e executa bcrypt também para conta ausente', async () => {
    const user = await createUser();
    const spy = vi.spyOn(bcrypt, 'compare');
    try {
      const wrong = await send(app, signIn, {
        input: { email: user.email, password: 'wrong-fixture-value' },
      }).expect(200);
      const missing = await login(newEmail());
      expectError(wrong, 'UNAUTHENTICATED');
      expectError(missing, 'UNAUTHENTICATED');
      expect(wrong.body.errors[0].message).toBe('E-mail ou senha inválidos.');
      expect(missing.body.errors[0].message).toBe(wrong.body.errors[0].message);
      expect(spy).toHaveBeenCalledTimes(2);
      expect(wrong.headers['set-cookie']).toBeUndefined();
      expect(missing.headers['set-cookie']).toBeUndefined();
    } finally {
      spy.mockRestore();
    }
  });

  it('emite somente em cookie e persiste os prazos de 8 horas e 7 dias', async () => {
    const user = await createUser();
    for (const rememberMe of [undefined, true]) {
      const response = await login(user.email.toUpperCase(), rememberMe);
      const cookie = responseCookie(response);
      const { payload } = await jwtVerify(cookie.value, secret, {
        algorithms: ['HS256'],
        issuer: 'financy',
        audience: 'financy-web',
      });
      const duration = rememberMe ? 604800 : 28800;
      const session = await prisma.session.findUniqueOrThrow({
        where: { id: payload.jti },
      });
      expect(response.body.data.signIn).toEqual(user);
      expect(response.text.includes(cookie.value)).toBe(false);
      expect(cookie).toMatchObject({
        httpOnly: true,
        path: '/graphql',
        sameSite: 'lax',
      });
      expect(cookie.domain).toBeUndefined();
      expect(cookie.maxAge).toBe(rememberMe ? duration : undefined);
      expect(session.userId).toBe(user.id);
      expect(payload.sub).toBe(user.id);
      expect(payload.iat).toBe(session.createdAt.getTime() / 1000);
      expect(session.expiresAt.getTime() - session.createdAt.getTime()).toBe(
        duration * 1000,
      );
      expect(session.expiresAt.getTime() / 1000).toBe(payload.exp);
      expect(response.headers['cache-control']).toBe('no-store');
    }
  });

  it('rejeita cookie ou JWT inválido e sessão inexistente, expirada, revogada ou de outra conta', async () => {
    const owner = await createUser();
    const other = await createUser();
    const now = Date.now();
    const active = await prisma.session.create({
      data: { userId: owner.id, expiresAt: new Date(now + 60000) },
    });
    const expired = await prisma.session.create({
      data: {
        userId: owner.id,
        createdAt: new Date(now - 120000),
        expiresAt: new Date(now - 60000),
      },
    });
    const revoked = await prisma.session.create({
      data: {
        userId: owner.id,
        createdAt: new Date(now - 10000),
        expiresAt: new Date(now + 60000),
        revokedAt: new Date(now),
      },
    });
    const valid = await makeToken(owner.id, active.id);
    const lastDot = valid.lastIndexOf('.');
    const index = lastDot + 1;
    const tampered =
      valid.slice(0, index) +
      (valid[index] === 'a' ? 'b' : 'a') +
      valid.slice(index + 1);
    const tokens = [
      undefined,
      'malformed',
      tampered,
      await makeToken(owner.id, active.id, { expired: true }),
      await makeToken(owner.id, active.id, { audience: 'another-app' }),
      await makeToken(owner.id, active.id, { issuer: 'another-issuer' }),
      await makeToken('not-a-uuid', active.id),
      await makeToken(owner.id, randomUUID()),
      await makeToken(owner.id, expired.id),
      await makeToken(owner.id, revoked.id),
      await makeToken(other.id, active.id),
    ];
    for (const token of tokens) {
      const response = await send(app, me, undefined, { token }).expect(200);
      expectError(response, 'UNAUTHENTICATED');
      expect(response.headers['cache-control']).toBe('no-store');
    }
    const authenticated = await send(app, me, undefined, {
      token: valid,
    }).expect(200);
    expect(authenticated.body.data.me).toEqual(owner);
  });

  it('atualiza apenas o nome e aplica a sessão como identidade', async () => {
    const first = await createUser();
    const other = await createUser();
    const token = responseCookie(await login(first.email)).value;
    const unauthenticated = await send(app, update, {
      input: { fullName: 'Pessoa' },
    }).expect(200);
    expectError(unauthenticated, 'UNAUTHENTICATED');

    const updated = await send(
      app,
      update,
      { input: { fullName: '  Novo nome  ' } },
      { token },
    )
      .expect(200)
      .expect('Cache-Control', 'no-store');
    expect(updated.body.data.updateProfile).toEqual({
      ...first,
      fullName: 'Novo nome',
    });
    const hostile = await send(
      app,
      update,
      {
        input: {
          fullName: 'Não aplicar',
          email: other.email,
          id: other.id,
          password: 'not-a-real-secret',
        },
      },
      { token },
    ).expect(400);
    expectError(hostile, 'BAD_USER_INPUT');
    expect(hostile.text.includes('not-a-real-secret')).toBe(false);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: other.id } }))
        .fullName,
    ).toBe(other.fullName);
    const profile = await send(app, me, undefined, { token }).expect(200);
    expect(profile.body.data.me).toEqual({ ...first, fullName: 'Novo nome' });
  });

  it('revoga somente a sessão atual, limpa o cookie e impede reutilização', async () => {
    const user = await createUser();
    const first = responseCookie(await login(user.email)).value;
    const second = responseCookie(await login(user.email)).value;
    const revoke = vi.spyOn(prisma.session, 'updateMany');
    revoke.mockRejectedValueOnce(new Error('fixture-sensitive-driver-marker'));
    try {
      const failed = await send(app, signOut, undefined, {
        token: first,
      }).expect(200);
      expectError(failed, 'INTERNAL_SERVER_ERROR');
      expect(failed.text.includes('fixture-sensitive-driver-marker')).toBe(
        false,
      );
      expect(failed.headers['set-cookie']).toBeUndefined();
    } finally {
      revoke.mockRestore();
    }

    const response = await send(app, signOut, undefined, {
      token: first,
    }).expect(200);
    expect(response.body.data.signOut).toBe(true);
    expect(responseCookie(response)).toMatchObject({
      value: '',
      maxAge: 0,
      path: '/graphql',
      httpOnly: true,
    });
    const { payload } = await jwtVerify(first, secret);
    expect(
      (await prisma.session.findUniqueOrThrow({ where: { id: payload.jti } }))
        .revokedAt,
    ).toBeInstanceOf(Date);
    expectError(
      await send(app, me, undefined, { token: first }),
      'UNAUTHENTICATED',
    );
    expect(
      (await send(app, me, undefined, { token: second })).body.data.me,
    ).toEqual(user);

    const expiredToken = await makeToken(user.id, randomUUID(), {
      expired: true,
    });
    for (const token of [undefined, 'malformed', expiredToken, first]) {
      const repeated = await send(app, signOut, undefined, { token }).expect(
        200,
      );
      expect(repeated.body.data.signOut).toBe(true);
      expect(responseCookie(repeated).maxAge).toBe(0);
    }
  });

  it('exige origem explícita no login e nas mutações privadas, e bloqueia batches', async () => {
    const email = newEmail();
    const input = { fullName: 'Pessoa Fictícia', email, password };
    for (const candidate of [null, 'null', 'https://unlisted.example']) {
      expectError(
        await send(app, signUp, { input }, { origin: candidate }),
        'FORBIDDEN',
      );
      expectError(
        await send(
          app,
          signIn,
          { input: { email, password } },
          { origin: candidate },
        ),
        'FORBIDDEN',
      );
      expectError(
        await send(
          app,
          update,
          { input: { fullName: 'Nome' } },
          { origin: candidate },
        ),
        'FORBIDDEN',
      );
      expectError(
        await send(app, signOut, undefined, { origin: candidate }),
        'FORBIDDEN',
      );
    }
    await request(app.getHttpServer())
      .post('/graphql')
      .set('Origin', origin)
      .send([{ query: signUp, variables: { input } }, { query: '{ health }' }])
      .expect(400);
    expect(await prisma.user.count({ where: { email } })).toBe(0);
  });

  it('protege erros de validação do schema e coerção de variáveis', async () => {
    const marker = 'fixture-coercion-marker';
    const response = await send(app, signIn, {
      input: { email: 'test@example.test', password: { invalid: marker } },
    }).expect(400);
    expectError(response, 'BAD_USER_INPUT');
    expect(response.text.includes(marker)).toBe(false);
    const field = await send(app, '{ me { passwordHash } }').expect(400);
    expectError(field, 'GRAPHQL_VALIDATION_FAILED');
    expect(field.text.includes('passwordHash')).toBe(false);
  });

  it('conta aliases no mesmo limite de login e bloqueia antes do bcrypt', async () => {
    const isolated = await startTestApp();
    const user = await createUser();
    const spy = vi.spyOn(bcrypt, 'compare');
    try {
      const variables = { input: { email: user.email, password } };
      const fields = Array.from(
        { length: 10 },
        (_, index) => `attempt${index}: signIn(input: $input) { id }`,
      ).join(' ');
      const attempts = await send(
        isolated,
        `mutation ($input: SignInInput!) { ${fields} }`,
        variables,
      ).expect(200);
      expect(Object.keys(attempts.body.data ?? {})).toHaveLength(10);
      const blocked = await send(
        isolated,
        'mutation ($input: SignInInput!) { anotherAlias: signIn(input: $input) { id } }',
        variables,
      ).expect(200);
      expectError(blocked, 'TOO_MANY_REQUESTS');
      expect(spy).toHaveBeenCalledTimes(10);
    } finally {
      spy.mockRestore();
      await isolated.close();
    }
  }, 20000);

  it('bloqueia a sexta chamada de cadastro na mesma janela', async () => {
    const isolated = await startTestApp();
    try {
      const input = { fullName: '', email: newEmail(), password };
      for (let attempt = 0; attempt < 5; attempt++) {
        expectError(await send(isolated, signUp, { input }), 'BAD_USER_INPUT');
      }
      expectError(await send(isolated, signUp, { input }), 'TOO_MANY_REQUESTS');
    } finally {
      await isolated.close();
    }
  });
});
