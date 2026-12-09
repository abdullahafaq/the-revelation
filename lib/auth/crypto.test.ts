import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { base64url, codeChallenge, randomToken, safeEqual, seal, unseal } from './crypto';

const schema = z.object({ sub: z.string(), exp: z.number() });
const SECRET = 'a-test-secret-of-reasonable-length';
const NOW = 1_000_000;

describe('codeChallenge', () => {
  it('matches the RFC 7636 appendix B vector', async () => {
    expect(await codeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });
});

describe('base64url', () => {
  it('uses the URL alphabet without padding', () => {
    expect(base64url(new Uint8Array([251, 255, 254]))).toBe('-__-');
    expect(base64url(new Uint8Array([1]))).toBe('AQ');
  });
});

describe('randomToken', () => {
  it('is 43 base64url characters and unique', () => {
    const a = randomToken();
    expect(a).toMatch(/^[\w-]{43}$/);
    expect(randomToken()).not.toBe(a);
  });
});

describe('safeEqual', () => {
  it('compares strings', () => {
    expect(safeEqual('a', 'a')).toBe(true);
    expect(safeEqual('a', 'b')).toBe(false);
    expect(safeEqual('a', 'aa')).toBe(false);
  });
});

describe('seal / unseal', () => {
  const payload = { sub: 'u1', exp: NOW + 1000 };

  it('round-trips and has the v1 format', async () => {
    const sealed = await seal(payload, SECRET, 'login');
    expect(sealed).toMatch(/^v1\.[\w-]+\.[\w-]+$/);
    expect(await unseal(sealed, SECRET, 'login', schema, NOW)).toEqual(payload);
  });

  it('rejects a tampered ciphertext', async () => {
    const sealed = await seal(payload, SECRET, 'login');
    // Flip a character mid-ciphertext: the last base64url character may carry only padding bits.
    const [format, iv, ciphertext = ''] = sealed.split('.');
    const mid = Math.floor(ciphertext.length / 2);
    const swapped = ciphertext[mid] === 'A' ? 'B' : 'A';
    const flipped = `${format}.${iv}.${ciphertext.slice(0, mid)}${swapped}${ciphertext.slice(mid + 1)}`;
    expect(await unseal(flipped, SECRET, 'login', schema, NOW)).toBeNull();
  });

  it('rejects another secret or purpose', async () => {
    const sealed = await seal(payload, SECRET, 'login');
    expect(await unseal(sealed, 'another-secret-entirely', 'login', schema, NOW)).toBeNull();
    expect(await unseal(sealed, SECRET, 'session', schema, NOW)).toBeNull();
  });

  it('rejects expired, garbage and missing values', async () => {
    const sealed = await seal(payload, SECRET, 'login');
    expect(await unseal(sealed, SECRET, 'login', schema, NOW + 1000)).toBeNull();
    expect(await unseal('garbage', SECRET, 'login', schema, NOW)).toBeNull();
    expect(await unseal('v1.!!.@@', SECRET, 'login', schema, NOW)).toBeNull();
    expect(await unseal(undefined, SECRET, 'login', schema, NOW)).toBeNull();
  });

  it('rejects a payload that fails the schema', async () => {
    const sealed = await seal({ exp: NOW + 1000 }, SECRET, 'login');
    expect(await unseal(sealed, SECRET, 'login', schema, NOW)).toBeNull();
  });

  it('keeps a session with a 1,800-character access token under 3,800 bytes', async () => {
    const session = {
      v: 1,
      sub: 'u1',
      firstName: 'Abdullah',
      at: 'x'.repeat(1800),
      atExp: NOW,
      rt: 'r'.repeat(87),
      rtExp: NOW,
      scope: 'openid offline_access bookmark reading_session goal note activity_day preference',
      exp: NOW + 1000,
    };
    const sealed = await seal(session, SECRET, 'session');
    expect(new TextEncoder().encode(sealed).length).toBeLessThan(3800);
  });
});
