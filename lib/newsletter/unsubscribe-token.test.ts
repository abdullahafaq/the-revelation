import { describe, expect, it, vi } from 'vitest';
import { emailFromToken, unsubscribeToken } from './unsubscribe-token.ts';

vi.mock('server-only', () => ({}));

const SECRET = 'a-test-secret-of-reasonable-length';

describe('the unsubscribe link', () => {
  it('gives the address back, without showing it', async () => {
    const token = await unsubscribeToken('a@example.com', SECRET);
    expect(token).not.toContain('example');
    expect(await emailFromToken(token, SECRET)).toBe('a@example.com');
  });

  it('refuses a missing, changed or foreign token', async () => {
    const token = await unsubscribeToken('a@example.com', SECRET);
    expect(await emailFromToken(null, SECRET)).toBeNull();
    expect(await emailFromToken(`${token.slice(0, -2)}xx`, SECRET)).toBeNull();
    expect(await emailFromToken(token, `${SECRET}!`)).toBeNull();
  });
});
