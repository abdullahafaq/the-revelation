import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fixture = JSON.parse(
  readFileSync(new URL('./__fixtures__/reflect-68-4.json', import.meta.url), 'utf8'),
) as unknown;

const requested: URL[] = [];
let override: unknown;

const fetchMock = vi.fn<typeof fetch>(async (input) => {
  const url = new URL(String(input));
  if (url.hostname.startsWith('oauth2.')) {
    return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }));
  }
  requested.push(url);
  return new Response(JSON.stringify(override ?? fixture));
});

async function load() {
  vi.resetModules();
  const env = await import('./env.ts');
  env.setQfCredentials({ clientId: 'client', clientSecret: 'secret' });
  return import('./reflect.ts');
}

beforeEach(() => {
  requested.length = 0;
  override = undefined;
  vi.stubGlobal('fetch', fetchMock);
});

describe('getReflectFeed', () => {
  it('keeps reviewed or verified posts and drops drafts, reports and other types', async () => {
    const { getReflectFeed } = await load();
    const feed = await getReflectFeed(68, 4, 'reflections');
    expect(feed.posts.map((p) => p.id)).toEqual(['1001', '1002', '1007', '1008']);
    expect(feed.total).toBe(42);
  });

  it('falls back from full name to first and last name, to username, to null', async () => {
    const { getReflectFeed } = await load();
    const authors = (await getReflectFeed(68, 4, 'reflections')).posts.map((p) => p.author);
    expect(authors[1]).toBe('Sam Sample');
    expect(authors[2]).toBe('anon_user');
    expect(authors[3]).toBeNull();
  });

  it('builds URLs itself and ignores url/link fields from the API', async () => {
    const { getReflectFeed } = await load();
    const feed = await getReflectFeed(68, 4, 'reflections');
    expect(feed.posts[0]?.url).toBe('https://quranreflect.com/posts/1001');
    expect(feed.moreUrl).toBe('https://quranreflect.com/68/4?feed=true');
    expect(JSON.stringify(feed)).not.toMatch(/evil\.example|javascript:/);
  });

  it('splits bodies into paragraphs and truncates long ones', async () => {
    const { getReflectFeed } = await load();
    const { posts } = await getReflectFeed(68, 4, 'reflections');
    expect(posts[0]?.paragraphs).toHaveLength(2);
    expect(posts[0]?.truncated).toBe(false);
    expect(posts[3]?.truncated).toBe(true);
    expect(posts[3]?.paragraphs.join('').length).toBeLessThanOrEqual(600);
  });

  it('asks QF for the right post type, language and verse', async () => {
    const { getReflectFeed } = await load();
    await getReflectFeed(68, 4, 'lessons');
    await getReflectFeed(68, 4, 'reflections');
    const [lessons, reflections] = requested.map((u) => u.searchParams);
    expect(lessons?.get('filter[postTypeIds]')).toBe('2');
    expect(reflections?.get('filter[postTypeIds]')).toBe('1');
    expect(lessons?.get('languages')).toBe('2');
    expect(lessons?.get('filter[references][0][chapterId]')).toBe('68');
    expect(lessons?.get('filter[references][0][from]')).toBe('4');
    expect(lessons?.get('filter[references][0][to]')).toBe('4');
  });

  it('keeps at most five posts, in order, and drops unsafe ids', async () => {
    const post = (id: number | string) => ({ id, body: 'x', postTypeId: 1, reviewStatus: 1 });
    override = { data: [1, 2, 3, 4, 5, 6, 7, 1e21, '12ab'].map(post), total: 9 };
    const { getReflectFeed } = await load();
    const feed = await getReflectFeed(1, 1, 'reflections');
    expect(feed.posts.map((p) => p.id)).toEqual(['1', '2', '3', '4', '5']);
    override = { data: [post(1e21), post('12ab'), post(9)], total: 3 };
    expect((await getReflectFeed(1, 1, 'reflections')).posts.map((p) => p.id)).toEqual(['9']);
  });

  it('rejects bad input without calling QF', async () => {
    const { getReflectFeed } = await load();
    await expect(getReflectFeed(0, 1, 'lessons')).rejects.toMatchObject({ kind: 'bad_request' });
    await expect(getReflectFeed(115, 1, 'lessons')).rejects.toMatchObject({ kind: 'bad_request' });
    await expect(getReflectFeed(1, 0, 'lessons')).rejects.toMatchObject({ kind: 'bad_request' });
    await expect(getReflectFeed(1, 1.5, 'lessons')).rejects.toMatchObject({ kind: 'bad_request' });
    expect(requested).toHaveLength(0);
  });
});
