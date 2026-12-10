import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QfError } from '@/lib/qf/errors';

const loadSearchChapters = vi.fn();
vi.mock('@/lib/search/load-chapters', () => ({ loadSearchChapters }));

const { GET } = await import('./route.ts');

describe('GET /api/search/chapters', () => {
  beforeEach(() => {
    loadSearchChapters.mockReset();
  });

  it('returns chapters with a day-long browser cache', async () => {
    const sample = [
      {
        number: 1,
        name: 'Al-Fatihah',
        arabic: 'الفاتحة',
        meaning: 'The Opener',
        versesCount: 7,
        place: 'makkah',
      },
    ];
    loadSearchChapters.mockResolvedValue(sample);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=86400');
    await expect(response.json()).resolves.toEqual({ chapters: sample });
  });

  it('answers a QF failure with an uncached 502', async () => {
    loadSearchChapters.mockRejectedValue(new QfError('network', '/content/api/v4/chapters'));
    const response = await GET();
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
});
