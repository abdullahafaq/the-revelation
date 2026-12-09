import { describe, expect, it } from 'vitest';
import { accountKey } from './account';

describe('accountKey', () => {
  it('is 16 base64url characters, the same for the same sub', async () => {
    const key = await accountKey('user-1');
    expect(key).toMatch(/^[A-Za-z0-9_-]{16}$/);
    await expect(accountKey('user-1')).resolves.toBe(key);
  });

  it('differs between accounts and never contains the sub', async () => {
    const a = await accountKey('user-1');
    const b = await accountKey('user-2');
    expect(a).not.toBe(b);
    expect(a).not.toContain('user-1');
  });

  it('is the first 16 characters of the base64url SHA-256 of the sub', async () => {
    // SHA-256("abc") = ba7816bf…, whose base64url starts with "ungWv48Bz-pBQUDe".
    await expect(accountKey('abc')).resolves.toBe('ungWv48Bz-pBQUDe');
  });
});
