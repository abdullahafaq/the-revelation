import { describe, expect, it } from 'vitest';
import { pageOfAyah } from '../quran/paging.ts';
import { createVerseTextLoader } from './verse-text-loader.ts';

interface Card {
  key: string;
}

/** A body like `/api/verses/{surah}/{page}` returns: every ayah on the page. */
function pageBody(page: number) {
  const first = (page - 1) * 50 + 1;
  return {
    verses: Array.from({ length: 50 }, (_, i) => ({
      number: first + i,
      text: `ar ${first + i}`,
      translation: `tr ${first + i}`,
    })),
  };
}

function setup(failing: ReadonlySet<string> = new Set()) {
  const calls: string[] = [];
  let inFlight = 0;
  let maxInFlight = 0;
  let near: (cards: Card[]) => void = () => {};
  const observed = new Set<Card>();
  let changes = 0;
  const loader = createVerseTextLoader<Card>({
    fetch: async (url) => {
      calls.push(url);
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 1));
      inFlight -= 1;
      if (failing.has(url)) return new Response(null, { status: 502 });
      return Response.json(pageBody(Number(url.split('/').at(-1))));
    },
    watch: (onNear) => {
      near = onNear;
      return {
        observe: (card) => observed.add(card),
        unobserve: (card) => observed.delete(card),
      };
    },
    onChange: () => {
      changes += 1;
    },
  });
  return {
    loader,
    calls,
    observed,
    reportNear: (cards: Card[]) => near(cards),
    maxInFlight: () => maxInFlight,
    changes: () => changes,
  };
}

async function settle() {
  for (let i = 0; i < 40; i++) await new Promise((resolve) => setTimeout(resolve, 2));
}

// 300 bookmarks over many surahs and pages, as a long-time reader might have.
const keys = Array.from({ length: 300 }, (_, i) => `${(i % 100) + 2}:${Math.floor(i / 100) * 60 + 1}`);
const pathOf = (key: string) => {
  const [surah = '', ayah = ''] = key.split(':');
  return `/api/verses/${surah}/${pageOfAyah(Number(ayah))}`;
};

describe('createVerseTextLoader', () => {
  it('fetches only the pages of cards reported near the screen, one request at a time', async () => {
    const t = setup();
    const cards = keys.map((key) => ({ key }));
    for (const card of cards) t.loader.track(card.key, card);
    // Twelve cards near the screen, two of them on the same page.
    const near = [...cards.slice(0, 11), { key: '2:7' }];
    t.loader.track('2:7', near[11] as Card);
    t.reportNear(near);
    await settle();

    const pages = new Set(near.map((card) => pathOf(card.key)));
    expect(t.calls.length).toBeLessThanOrEqual(pages.size);
    expect(new Set(t.calls)).toEqual(pages);
    expect(t.maxInFlight()).toBe(1);
    expect(t.loader.textOf('2:7')).toEqual({ status: 'ready', arabic: 'ar 7', translation: 'tr 7' });
    expect(t.loader.textOf(keys[299] as string)).toEqual({ status: 'waiting' });
  });

  it('reuses a page already fetched for every key on it', async () => {
    const t = setup();
    const first = { key: '2:5' };
    t.loader.track(first.key, first);
    t.reportNear([first]);
    await settle();
    const second = { key: '2:40' };
    t.loader.track(second.key, second);
    t.reportNear([second]);
    await settle();

    expect(t.calls).toEqual(['/api/verses/2/1']);
    expect(t.loader.textOf('2:40')).toMatchObject({ status: 'ready', arabic: 'ar 40' });
    // A card whose page is in hand needs no watching.
    expect(t.observed.has(second)).toBe(false);
  });

  it('stops watching a card once it is near, or once it is gone', () => {
    const t = setup();
    const a = { key: '2:5' };
    const b = { key: '3:5' };
    t.loader.track(a.key, a);
    const untrackB = t.loader.track(b.key, b);
    untrackB();
    expect(t.observed.has(b)).toBe(false);
    t.reportNear([a]);
    expect(t.observed.has(a)).toBe(false);
  });

  it('gives the cards on a failed page the fallback and keeps going', async () => {
    const t = setup(new Set(['/api/verses/2/1']));
    const cards = [{ key: '2:5' }, { key: '2:9' }, { key: '3:5' }];
    for (const card of cards) t.loader.track(card.key, card);
    t.reportNear(cards);
    await settle();

    expect(t.loader.textOf('2:5')).toEqual({ status: 'failed' });
    expect(t.loader.textOf('2:9')).toEqual({ status: 'failed' });
    expect(t.loader.textOf('3:5')).toMatchObject({ status: 'ready' });
    expect(t.calls).toEqual(['/api/verses/2/1', '/api/verses/3/1']);
    expect(t.changes()).toBeGreaterThan(0);
  });

  it('reads a range from its first ayah and fails a key that is not a verse', async () => {
    const t = setup();
    const card = { key: '2:255-257' };
    t.loader.track(card.key, card);
    t.reportNear([card]);
    await settle();

    expect(t.loader.textOf('2:255-257')).toMatchObject({ status: 'ready', arabic: 'ar 255' });
    expect(t.loader.textOf('nope')).toEqual({ status: 'failed' });
  });

  it('drops what is queued when cancelled', async () => {
    const t = setup();
    const cards = [{ key: '2:5' }, { key: '3:5' }, { key: '4:5' }];
    for (const card of cards) t.loader.track(card.key, card);
    t.reportNear(cards);
    t.loader.cancel();
    await settle();

    expect(t.calls).toEqual(['/api/verses/2/1']);
    expect(t.loader.textOf('3:5')).toEqual({ status: 'waiting' });
  });
});
