import { parseSetCookie } from 'cookie';
import { describe, expect, it } from 'vitest';
import {
  clearSessionCookie,
  makeSessionCookie,
  readSessionCookie,
  sessionDuration,
} from './session-cookie.js';

describe('session cookie', () => {
  it('is a host-only session cookie in development without remember me', () => {
    const cookie = parseSetCookie(
      makeSessionCookie('fixture.jwt.value', false, false),
    );
    expect(cookie).toMatchObject({
      name: 'financy_session',
      httpOnly: true,
      sameSite: 'lax',
      path: '/graphql',
    });
    expect(cookie.secure).toBeUndefined();
    expect(cookie.domain).toBeUndefined();
    expect(cookie.maxAge).toBeUndefined();
    expect(cookie.expires).toBeUndefined();
  });

  it('uses expiry for remembered sessions and Secure in production', () => {
    expect(
      parseSetCookie(makeSessionCookie('fixture.jwt.value', true, true)),
    ).toMatchObject({
      maxAge: sessionDuration.remembered,
      secure: true,
    });
  });

  it('clears the same cookie scope and reads only the auth cookie', () => {
    expect(parseSetCookie(clearSessionCookie(true))).toMatchObject({
      name: 'financy_session',
      value: '',
      maxAge: 0,
      expires: new Date(0),
      path: '/graphql',
      secure: true,
      sameSite: 'lax',
      httpOnly: true,
    });
    expect(
      readSessionCookie('other=1; financy_session=fixture.jwt.value'),
    ).toBe('fixture.jwt.value');
    expect(readSessionCookie('other=1')).toBeUndefined();
  });
});
