import { describe, expect, it } from 'vitest';
import keys from './__fixtures__/test-only-rsa-key.json';
import { base64url } from './crypto';
import { verifyIdToken } from './id-token';

const ISSUER = 'https://oauth2.quran.foundation';
const CLIENT_ID = 'our-client';
const NONCE = 'the-nonce';
const NOW = 1_800_000_000_000;
const encoder = new TextEncoder();

const header = { alg: 'RS256', kid: keys.public.kid, typ: 'JWT' };
const claims = {
  sub: 'user-123',
  aud: CLIENT_ID,
  iss: ISSUER,
  exp: NOW / 1000 + 3600,
  iat: NOW / 1000,
  nonce: NONCE,
  first_name: '  Abdullah ',
  last_name: 'Kept out',
  email: 'kept-out@example.com',
};

function encode(value: object): string {
  return base64url(encoder.encode(JSON.stringify(value)));
}

async function sign(payload: object, head: object = header): Promise<string> {
  const key = await crypto.subtle.importKey(
    'jwk',
    keys.private,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const input = `${encode(head)}.${encode(payload)}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, encoder.encode(input));
  return `${input}.${base64url(new Uint8Array(signature))}`;
}

function verify(jwt: string, options: { nonce?: string; issuers?: string[] } = {}) {
  return verifyIdToken(jwt, {
    clientId: CLIENT_ID,
    nonce: options.nonce ?? NONCE,
    issuers: options.issuers ?? [ISSUER],
    jwks: async () => [keys.public],
    now: NOW,
  });
}

describe('verifyIdToken', () => {
  it('keeps only sub and the trimmed first name of a valid token', async () => {
    expect(await verify(await sign(claims))).toEqual({ sub: 'user-123', firstName: 'Abdullah' });
  });

  it('reads an empty or missing first name as null', async () => {
    expect(await verify(await sign({ ...claims, first_name: '  ' }))).toEqual({
      sub: 'user-123',
      firstName: null,
    });
    const { first_name: _, ...nameless } = claims;
    expect(await verify(await sign(nameless))).toEqual({ sub: 'user-123', firstName: null });
  });

  it('caps the first name at 64 characters', async () => {
    const result = await verify(await sign({ ...claims, first_name: ` ${'n'.repeat(100)} ` }));
    expect(result?.firstName).toBe('n'.repeat(64));
  });

  it('allows 60 s of clock skew on nbf', async () => {
    expect(await verify(await sign({ ...claims, nbf: NOW / 1000 + 59 }))).not.toBeNull();
  });

  it('accepts aud as an array holding our client id', async () => {
    expect(await verify(await sign({ ...claims, aud: ['other', CLIENT_ID] }))).not.toBeNull();
  });

  it('accepts the issuer with or without a trailing slash', async () => {
    expect(await verify(await sign({ ...claims, iss: `${ISSUER}/` }))).not.toBeNull();
    expect(await verify(await sign(claims), { issuers: [`${ISSUER}/`] })).not.toBeNull();
  });

  it('allows 60 s of clock skew on exp', async () => {
    expect(await verify(await sign({ ...claims, exp: NOW / 1000 - 59 }))).not.toBeNull();
  });

  it.each([
    ['a wrong nonce', async () => verify(await sign(claims), { nonce: 'other-nonce' })],
    ['a wrong aud', async () => verify(await sign({ ...claims, aud: 'someone-else' }))],
    ['a wrong aud array', async () => verify(await sign({ ...claims, aud: ['a', 'b'] }))],
    ['a wrong iss', async () => verify(await sign({ ...claims, iss: 'https://evil.example' }))],
    ['an expired token (beyond 60 s)', async () => verify(await sign({ ...claims, exp: NOW / 1000 - 61 }))],
    [
      'a token not valid yet (nbf beyond 60 s)',
      async () => verify(await sign({ ...claims, nbf: NOW / 1000 + 61 })),
    ],
    ['a crit header', async () => verify(await sign(claims, { ...header, crit: ['exp'] }))],
    ['an unknown kid', async () => verify(await sign(claims, { ...header, kid: 'not-in-jwks' }))],
    ['alg none', async () => verify(`${encode({ alg: 'none', kid: header.kid })}.${encode(claims)}.`)],
    ['alg HS256', async () => verify(await sign(claims, { ...header, alg: 'HS256' }))],
    [
      'a tampered payload',
      async () => {
        const [h, , s] = (await sign(claims)).split('.');
        return verify(`${h}.${encode({ ...claims, sub: 'attacker' })}.${s}`);
      },
    ],
    ['a missing sub', async () => verify(await sign({ ...claims, sub: '' }))],
    ['garbage', async () => verify('not.a.jwt')],
    ['too few parts', async () => verify('abc.def')],
  ])('rejects %s', async (_, run) => {
    expect(await run()).toBeNull();
  });
});
