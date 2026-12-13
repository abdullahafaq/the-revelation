import { describe, expect, it } from 'vitest';
import { exploreRows } from './explore.ts';
import type { ExploreCard } from './schemas.ts';

function card(id: string, hidden?: boolean): ExploreCard {
  const base = { id, href: `/${id}`, icon: id, image: 'scene.a', title: id, meta: 'm', description: 'd' };
  return hidden === undefined ? base : { ...base, hidden };
}

describe('exploreRows', () => {
  it('follows the category order, leaves hidden cards out and drops a row they empty', () => {
    const rows = exploreRows({
      hero: 'scene.a',
      cards: [card('a'), card('b'), card('c', true), card('d', true)],
      categories: [
        { id: 'one', title: 'One', lead: 'l', items: ['b', 'c', 'a'] },
        { id: 'two', title: 'Two', lead: 'l', items: ['d'] },
      ],
    });
    expect(rows.map((row) => [row.id, row.cards.map((c) => c.id)])).toEqual([['one', ['b', 'a']]]);
  });
});
