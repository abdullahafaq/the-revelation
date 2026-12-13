import data from '@/content/explore.json';
import { type ExploreCard, type ExploreContent, exploreSchema } from './schemas.ts';

const explore = exploreSchema.parse(data);

export interface ExploreRow {
  id: string;
  title: string;
  lead: string;
  cards: ExploreCard[];
}

/** The rows on Discover and in its nav menu, in order, without hidden cards or the rows they empty. */
export function exploreRows({ cards, categories }: ExploreContent): ExploreRow[] {
  const shown = new Map(cards.filter((card) => !card.hidden).map((card) => [card.id, card]));
  return categories
    .map(({ id, title, lead, items }) => ({
      id,
      title,
      lead,
      cards: items.flatMap((item) => shown.get(item) ?? []),
    }))
    .filter((row) => row.cards.length > 0);
}

export function getExplore(): { hero: string; rows: ExploreRow[] } {
  return { hero: explore.hero, rows: exploreRows(explore) };
}
