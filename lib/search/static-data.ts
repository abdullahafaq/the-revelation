import { copy, copyGroup, pageCopy } from '@/lib/content/copy';
import { getChapters } from '@/lib/content/journey';
import { getSearchContent } from '@/lib/content/search';
import { getSite } from '@/lib/content/site';
import { getStoryParts } from '@/lib/content/story';
import type { SearchCopy, SearchStaticData } from './types';

/** Compact static data passed from server layouts/pages into the palette and /search. */
export function getSearchStaticData(): SearchStaticData {
  const site = getSite();
  const search = getSearchContent();
  const navLabels: Record<string, string> = {};
  for (const item of site.nav) navLabels[item.id] = pageCopy('nav', item.id);
  for (const page of search.pages) navLabels[page.id] = pageCopy('nav', page.id);
  return {
    search,
    journeyChapters: getChapters().map(({ id, title, years, line, storyPart }) => ({
      id,
      title,
      years,
      line,
      storyPart,
    })),
    storyParts: getStoryParts().map(({ part, title, years }) => ({ part, title, years })),
    navLabels,
  };
}

/** Copy bundle for the palette and /search page, including era labels and the empty-state line. */
export function getSearchCopy(): SearchCopy {
  return {
    ...copyGroup('search'),
    eraMakkan: copy('surah.eraMakkan'),
    eraMadani: copy('surah.eraMadani'),
    searchNoMatches: copy('empty.searchNoMatches'),
  };
}
