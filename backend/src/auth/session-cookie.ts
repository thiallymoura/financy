import { parseCookie, stringifySetCookie } from 'cookie';

const name = 'financy_session';

export const sessionDuration = {
  standard: 8 * 60 * 60,
  remembered: 7 * 24 * 60 * 60,
};

const scope = {
  name,
  httpOnly: true,
  sameSite: 'lax',
  path: '/graphql',
} as const;

export function readSessionCookie(
  header: string | undefined,
): string | undefined {
  return header ? parseCookie(header)[name] : undefined;
}

export function makeSessionCookie(
  token: string,
  secure: boolean,
  rememberMe: boolean,
): string {
  return stringifySetCookie({
    ...scope,
    value: token,
    secure,
    ...(rememberMe ? { maxAge: sessionDuration.remembered } : {}),
  });
}

export function clearSessionCookie(secure: boolean): string {
  return stringifySetCookie({
    ...scope,
    value: '',
    secure,
    maxAge: 0,
    expires: new Date(0),
  });
}
