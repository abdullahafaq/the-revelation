import { afterEach, describe, expect, it, vi } from 'vitest';

const env: { SESSION_SECRET?: string } = {};

vi.mock('@opennextjs/cloudflare', () => ({
  getCloudflareContext: async () => ({ env }),
}));

afterEach(() => {
  delete env.SESSION_SECRET;
});

describe('sessionSecret', () => {
  it('reads SESSION_SECRET from the Cloudflare env', async () => {
    env.SESSION_SECRET = 'from-the-env';
    const { sessionSecret } = await import('./env');
    expect(await sessionSecret()).toBe('from-the-env');
  });

  it('throws when it is missing', async () => {
    const { sessionSecret } = await import('./env');
    await expect(sessionSecret()).rejects.toThrow('SESSION_SECRET is not set');
  });
});
