import { describe, expect, it } from 'vitest';
import { cookieFrom, isAllowedWrite, isSecure, NO_STORE, safeNext } from './request';

const ORIGIN = 'https://quranrevelation.org';

function post(headers: Record<string, string>, url = `${ORIGIN}/api/auth/logout`): Request {
  return new Request(url, { method: 'POST', headers });
}

describe('isAllowedWrite', () => {
  const json = { 'content-type': 'application/json' };

  it('accepts JSON from the request’s own origin, with or without content-type parameters', () => {
    expect(isAllowedWrite(post({ origin: ORIGIN, ...json }))).toBe(true);
    expect(isAllowedWrite(post({ origin: ORIGIN, 'content-type': 'Application/JSON; charset=utf-8' }))).toBe(
      true,
    );
  });

  it('refuses any other origin, or none', () => {
    for (const origin of ['https://evil.com', 'http://quranrevelation.org', 'null']) {
      expect(isAllowedWrite(post({ origin, ...json }))).toBe(false);
    }
    expect(isAllowedWrite(post(json))).toBe(false);
  });

  it('refuses the content types a cross-site form can send, and none', () => {
    for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data']) {
      expect(isAllowedWrite(post({ origin: ORIGIN, 'content-type': type }))).toBe(false);
    }
    expect(isAllowedWrite(post({ origin: ORIGIN }))).toBe(false);
  });
});

describe('safeNext', () => {
  it('keeps a same-origin path with its query and hash', () => {
    expect(safeNext('/quran/68')).toBe('/quran/68');
    expect(safeNext('/journey?view=juz#5')).toBe('/journey?view=juz#5');
    expect(safeNext('/a/../quran/68')).toBe('/quran/68');
  });

  it('falls back to /today for anything that could leave the site', () => {
    for (const value of [
      null,
      '',
      'today',
      '//evil.com',
      '/\\evil.com',
      '\\\\evil.com',
      'https://evil.com',
      'javascript:alert(1)',
      '/\t/evil.com',
      '/\n/evil.com',
      '/.//evil.com',
      '/a/..//evil.com',
      '/%2e//evil.com',
      '/./\\evil.com',
    ]) {
      expect(safeNext(value)).toBe('/today');
    }
  });

  it('falls back to /today for a path too long to fit in the login cookie', () => {
    expect(safeNext(`/${'a'.repeat(600)}`)).toBe('/today');
  });
});

describe('isSecure', () => {
  it('is true only for https requests', () => {
    expect(isSecure(new Request(`${ORIGIN}/callback`))).toBe(true);
    expect(isSecure(new Request('http://localhost:3000/callback'))).toBe(false);
  });
});

describe('cookieFrom', () => {
  it('finds one cookie among several', () => {
    const request = new Request(ORIGIN, { headers: { cookie: 'a=1; rv_login=v1.x.y;b=2' } });
    expect(cookieFrom(request, 'rv_login')).toBe('v1.x.y');
    expect(cookieFrom(request, 'rv')).toBeUndefined();
    expect(cookieFrom(new Request(ORIGIN), 'rv_login')).toBeUndefined();
  });
});

describe('NO_STORE', () => {
  it('keeps auth responses out of every cache', () => {
    expect(NO_STORE).toBe('private, no-store');
  });
});
