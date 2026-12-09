import { afterEach, describe, expect, it, vi } from 'vitest';
import { authEndpoints, QF_MUSHAF_ID, USER_SCOPES } from './config';

const MOCK = 'http://localhost:4010';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('authEndpoints', () => {
  it("uses QF's hosts when no override is set", () => {
    vi.stubEnv('QF_AUTH_ORIGIN', '');
    vi.stubEnv('QF_USER_API_ORIGIN', '');
    const endpoints = authEndpoints();
    expect(endpoints.authorize).toBe('https://oauth2.quran.com/oauth2/auth');
    expect(endpoints.token).toBe('https://oauth2.quran.foundation/oauth2/token');
    expect(endpoints.revoke).toBe('https://oauth2.quran.foundation/oauth2/revoke');
    expect(endpoints.jwks).toBe('https://oauth2.quran.foundation/.well-known/jwks.json');
    expect(endpoints.issuer).toEqual(['https://oauth2.quran.foundation']);
    expect(endpoints.userApi).toBe('https://apis.quran.foundation/auth/v1');
  });

  it('points every auth endpoint and the user API at the overrides outside production', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('QF_AUTH_ORIGIN', MOCK);
    vi.stubEnv('QF_USER_API_ORIGIN', MOCK);
    const endpoints = authEndpoints();
    for (const url of [endpoints.authorize, endpoints.token, endpoints.revoke, endpoints.jwks]) {
      expect(new URL(url).origin).toBe(MOCK);
    }
    expect(endpoints.userApi).toBe(`${MOCK}/auth/v1`);
    expect(endpoints.issuer).toContain(MOCK);
  });

  it('ignores the overrides in production, so it can never be pointed elsewhere', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('QF_AUTH_ORIGIN', MOCK);
    vi.stubEnv('QF_USER_API_ORIGIN', MOCK);
    const endpoints = authEndpoints();
    for (const url of [
      endpoints.authorize,
      endpoints.token,
      endpoints.revoke,
      endpoints.jwks,
      endpoints.userApi,
    ]) {
      expect(url).not.toContain('localhost');
    }
    expect(new URL(endpoints.token).origin).toBe('https://oauth2.quran.foundation');
    expect(endpoints.issuer).toEqual(['https://oauth2.quran.foundation']);
  });
});

describe('USER_SCOPES', () => {
  it('asks for an ID token and a refresh token, and only for scopes discovery supports', () => {
    const scopes = USER_SCOPES.split(' ');
    expect(scopes).toEqual(expect.arrayContaining(['openid', 'offline_access']));
    expect(scopes).not.toContain('profile');
    expect(new Set(scopes).size).toBe(scopes.length);
  });
});

describe('QF_MUSHAF_ID', () => {
  it('is a QF mushaf id: a positive integer', () => {
    expect(Number.isInteger(QF_MUSHAF_ID) && QF_MUSHAF_ID > 0).toBe(true);
  });
});
