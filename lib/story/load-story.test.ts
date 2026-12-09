import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QfError } from '../qf/errors.ts';

const qf = vi.hoisted(() => ({
  getChapters: vi.fn(),
  getChapterReciters: vi.fn(),
  getVerseRange: vi.fn(),
}));
vi.mock('../qf/content.ts', () => qf);

beforeEach(() => {
  vi.resetModules();
  qf.getChapters.mockResolvedValue([]);
  qf.getChapterReciters.mockResolvedValue([]);
  qf.getVerseRange.mockImplementation(async (key: string) => [
    { key, number: 1, text: '', words: [], translation: '', page: 1, juz: 1, hizb: 1, sajdah: false },
  ]);
});

describe('loadStory', () => {
  it('lets a failed QF call throw, so the page is never cached with an empty ayah', async () => {
    qf.getVerseRange.mockRejectedValue(new QfError('server', '/verses/by_chapter/96', 500));
    const { loadStory } = await import('./load-story.ts');
    await expect(loadStory()).rejects.toBeInstanceOf(QfError);
  });

  it('fetches each distinct verse key once', async () => {
    const { loadStory } = await import('./load-story.ts');
    await loadStory();
    const keys = qf.getVerseRange.mock.calls.map(([key]) => key as string);
    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('offers only the reciters the reader shows', async () => {
    const { getSite } = await import('../content/site.ts');
    const hidden = getSite().quran.hiddenReciters[0] ?? 0;
    qf.getChapterReciters.mockResolvedValue([{ id: 7 }, { id: hidden }]);
    const { loadStory } = await import('./load-story.ts');
    expect((await loadStory()).reciters.shownIds).toEqual([7]);
  });
});
