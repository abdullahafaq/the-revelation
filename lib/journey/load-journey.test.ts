import { describe, expect, it, vi } from 'vitest';

vi.mock('../qf/content.ts', () => ({
  getChapters: vi.fn(() => Promise.reject(new Error('QF is down'))),
}));

describe('loadJourney', () => {
  it('lets a failed QF call throw, so the page is never cached without names', async () => {
    const { loadJourney } = await import('./load-journey.ts');
    await expect(loadJourney()).rejects.toThrow('QF is down');
  });
});
