import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import { copy } from '@/lib/content/copy';
import { QfError } from '@/lib/qf/errors';
import { loadSearchChapters } from '@/lib/search/load-chapters';
import { MAX_WORD_RESULTS_API } from '@/lib/search/qf-results';
import {
  MAX_SEARCH_QUERY,
  parseQuery,
  resolveParsedQuery,
  searchQuerySchema,
  shouldSearchWords,
} from '@/lib/search/query';
import { buildLocalResults, buildSurahRows, buildWordResults } from '@/lib/search/results';
import { searchQuranWords } from '@/lib/search/search-words';
import { getSearchCopy, getSearchStaticData } from '@/lib/search/static-data';
import type { SearchChapter, SearchResultItem, WordMatch } from '@/lib/search/types';
import { seasonFor } from '@/lib/season/hijri';
import { pageMetadata } from '@/lib/seo/metadata';
import styles from './page.module.css';

// Dynamic per query, never in KV, never per user.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = pageMetadata({
  title: copy('search.pageTitle'),
  description: copy('search.metaDescription'),
  path: '/search',
  robots: { index: false, follow: false },
});

interface SearchPageProps {
  searchParams: Promise<{ q?: string | string[] }>;
}

function renderRow(item: SearchResultItem) {
  const isVerseKeyBadge = item.isQuranText === true;
  return (
    <li key={item.id} className={styles.item}>
      <Link href={item.href} className={styles.row}>
        <span aria-hidden="true" className={isVerseKeyBadge ? styles.badgeWide : styles.badge}>
          {item.badge}
        </span>
        <span className={styles.meta}>
          <span className={styles.title}>{item.title}</span>
          <span className={item.isQuranText ? styles.subQuran : styles.sub}>{item.sub}</span>
        </span>
        {item.arabic ? (
          <span lang="ar" dir="rtl" className={styles.arabic}>
            {item.arabic}
          </span>
        ) : null}
      </Link>
    </li>
  );
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const rawParam = Array.isArray(params.q) ? (params.q[0] ?? '') : (params.q ?? '');
  const validated = searchQuerySchema.safeParse(rawParam);
  const query = validated.success ? validated.data : '';
  const initialParsed = parseQuery(query);

  const searchData = getSearchStaticData();
  const searchCopy = getSearchCopy();
  const season = seasonFor(new Date(), { previewRamadan: false });

  let chapters: SearchChapter[] | null = null;
  let words: WordMatch[] = [];
  let qfSurahs: number[] = [];
  let wordError = false;

  // Load chapters first when a query might be a named verse, so unmatched names fall back to word search.
  const needsChaptersFirst = initialParsed.kind === 'named_verse';
  const loadChapters = () =>
    loadSearchChapters()
      .then((list) => {
        chapters = list;
      })
      .catch((error) => {
        if (!(error instanceof QfError)) throw error;
      });

  if (needsChaptersFirst) await loadChapters();
  const parsed = resolveParsedQuery(initialParsed, chapters, searchData.search.aliases);
  const wantsWords = shouldSearchWords(parsed);
  const wordQuery = parsed.kind === 'text' ? parsed.raw : '';

  const wordsPromise = wantsWords
    ? searchQuranWords(wordQuery, { limit: MAX_WORD_RESULTS_API })
        .then(({ matches, surahs }) => {
          words = matches;
          qfSurahs = surahs;
        })
        .catch((error) => {
          if (!(error instanceof QfError)) throw error;
          wordError = true;
        })
    : Promise.resolve();

  await Promise.all([needsChaptersFirst ? Promise.resolve() : loadChapters(), wordsPromise]);

  const rawLocal = buildLocalResults({
    query,
    parsed,
    chapters,
    context: { lastSession: null, ramadanNight: season.ramadan ? season.night : null },
    data: searchData,
    copy: searchCopy,
  });
  const localItems =
    rawLocal.length === 0 && qfSurahs.length > 0 ? buildSurahRows(qfSurahs, chapters, searchCopy) : rawLocal;
  const wordItems = buildWordResults(words, chapters, searchCopy, MAX_WORD_RESULTS_API);

  const showWordSection = wantsWords && (wordError || wordItems.length > 0);
  const showEmpty = query.trim() !== '' && localItems.length === 0 && wordItems.length === 0 && !wordError;

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>{searchCopy.pageTitle}</h1>

      <search>
        <form method="GET" action="/search" className={styles.form}>
          <span className={styles.searchIcon} aria-hidden="true">
            <Icon name="search" size={20} />
          </span>
          <input
            type="search"
            name="q"
            defaultValue={query}
            maxLength={MAX_SEARCH_QUERY}
            aria-label={searchCopy.inputAria}
            placeholder={searchCopy.inputPlaceholder}
            className={styles.input}
          />
          <button type="submit" className={styles.submit}>
            {searchCopy.submitButton}
          </button>
        </form>
      </search>

      <section aria-label={searchCopy.resultsAria} className={styles.card}>
        {showEmpty ? <p className={styles.empty}>{searchCopy.searchNoMatches}</p> : null}

        {localItems.length > 0 ? <ul className={styles.list}>{localItems.map(renderRow)}</ul> : null}

        {showWordSection ? (
          <div className={localItems.length > 0 ? styles.wordGroup : styles.wordGroupOnly}>
            <h2 className={styles.sectionLabel}>{searchCopy.wordsHeading}</h2>
            {wordError ? (
              <div className={styles.wordError}>
                <span>{searchCopy.wordsError}</span>
                <Link href={`/search?q=${encodeURIComponent(query)}`} className={styles.retry}>
                  {searchCopy.wordsRetry}
                </Link>
              </div>
            ) : (
              <ul className={styles.list}>{wordItems.map(renderRow)}</ul>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
