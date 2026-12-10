'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FeelingsNote } from '@/components/feelings/FeelingsNote';
import { AyahText } from '@/components/story/AyahText';
import { PlayAyah } from '@/components/story/PlayAyah';
import { Divider } from '@/components/ui/Divider';
import { useToast } from '@/components/ui/Toast';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { Verse } from '@/lib/qf/types';
import { pageOfAyah } from '@/lib/quran/paging';
import { readerHref, tafsirHref } from '@/lib/quran/route-params';
import { chosenTranslationId } from '@/lib/reader/translation';
import type { StoryAyah } from '@/lib/story/types';
import { useAyahClip } from '@/lib/story/use-ayah-clip';
import { fill } from '@/lib/text/template';
import type { TheyAskCopy, TheyAskData, TheyAskVerseItem } from '@/lib/they-ask/types';
import styles from './TheyAskList.module.css';

interface TranslationOption {
  id: number;
  name: string;
}

interface TheyAskListProps {
  data: TheyAskData;
  t: TheyAskCopy;
  defaultReciterId: number;
  defaultTranslationId: number;
  translations: readonly TranslationOption[];
  reportHref: string;
}

interface PageKey {
  surah: number;
  page: number;
}

function uniqueVersePages(data: TheyAskData): PageKey[] {
  const seen = new Set<string>();
  const pages: PageKey[] = [];
  for (const q of data.questions) {
    for (const v of q.verses) {
      const page = pageOfAyah(v.ayahNumber);
      const id = `${v.surah}:${page}`;
      if (seen.has(id)) continue;
      seen.add(id);
      pages.push({ surah: v.surah, page });
    }
  }
  return pages;
}

/** Topic chips and single-column cards for /they-ask, with recitation and reader translation preference. */
export function TheyAskList({
  data,
  t,
  defaultReciterId,
  defaultTranslationId,
  translations,
  reportHref,
}: TheyAskListProps) {
  const store = useProgress();
  const toast = useToast();
  const [reciterId, setReciterId] = useState(defaultReciterId);
  const [translationId, setTranslationId] = useState(defaultTranslationId);
  const [translationMap, setTranslationMap] = useState<Readonly<Record<string, string>>>({});
  const [translationError, setTranslationError] = useState(false);
  const [translationRetry, setTranslationRetry] = useState(0);
  const [retriedVerses, setRetriedVerses] = useState<Readonly<Record<string, StoryAyah>>>({});
  const [retryingKey, setRetryingKey] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const listTop = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLElement>(null);

  // A shared link (#new-moons) opens with that question first.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (data.questions.some((q) => q.id === id)) {
      setChosen(id);
      setReading(id);
    }
  }, [data.questions]);

  const choose = useCallback(
    (id: string | null) => {
      setChosen(id);
      setReading(id ?? data.questions[0]?.id ?? null);
      const url = id ? `#${id}` : window.location.pathname + window.location.search;
      window.history.replaceState(null, '', url);
      // Bring the start of the list into view: the chosen card now sits there, just below the menu.
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      listTop.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    },
    [data.questions],
  );

  const ordered = useMemo(() => {
    if (!chosen) return data.questions;
    const first = data.questions.find((q) => q.id === chosen);
    return first ? [first, ...data.questions.filter((q) => q.id !== chosen)] : data.questions;
  }, [data.questions, chosen]);

  // The question being read is the one crossing a line a third of the way down the screen; the
  // menu marks it and scrolls to keep it in view, so the menu follows the page as you scroll.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `ordered` changes when the cards are re-rendered in a new order; the observer must watch the new nodes.
  useEffect(() => {
    const cards = listTop.current?.querySelectorAll<HTMLElement>('article[id]');
    if (!cards?.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setReading(entry.target.id);
      },
      { rootMargin: '-30% 0px -65% 0px' },
    );
    for (const card of cards) observer.observe(card);
    return () => observer.disconnect();
  }, [ordered]);

  useEffect(() => {
    const nav = menu.current;
    const item = reading ? nav?.querySelector<HTMLElement>(`[data-question="${reading}"]`) : null;
    if (!nav || !item) return;
    const box = nav.getBoundingClientRect();
    const at = item.getBoundingClientRect();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior = reduce ? 'auto' : 'smooth';
    if (nav.scrollHeight > nav.clientHeight && (at.top < box.top || at.bottom > box.bottom)) {
      nav.scrollTo({ top: nav.scrollTop + at.top - box.top - box.height / 3, behavior });
    } else if (nav.scrollWidth > nav.clientWidth && (at.left < box.left || at.right > box.right)) {
      nav.scrollTo({ left: nav.scrollLeft + at.left - box.left - box.width / 3, behavior });
    }
  }, [reading]);

  const groups = useMemo(
    () =>
      (['makkah', 'madinah'] as const)
        .map((place) => ({ place, questions: data.questions.filter((q) => q.place === place) }))
        .filter((g) => g.questions.length > 0),
    [data.questions],
  );

  const clip = useAyahClip({
    reciterId,
    onError: () => toast({ message: t.surah.playerError }),
  });

  useEffect(() => {
    let live = true;
    void store.getPrefs().then((prefs) => {
      if (!live) return;
      if (prefs.reciterId !== null) setReciterId(prefs.reciterId);
      setTranslationId(chosenTranslationId(translations, prefs.translationId, defaultTranslationId));
    });
    return () => {
      live = false;
    };
  }, [store, translations, defaultTranslationId]);

  const neededPages = useMemo(() => uniqueVersePages(data), [data]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: translationRetry intentionally re-triggers fetch.
  useEffect(() => {
    if (translationId === defaultTranslationId) {
      setTranslationMap({});
      setTranslationError(false);
      return;
    }
    const controller = new AbortController();
    setTranslationError(false);
    void Promise.all(
      neededPages.map(async ({ surah, page }) => {
        const res = await fetch(`/api/translation/${surah}/${page}?id=${translationId}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = (await res.json()) as { texts?: Record<string, string> };
        return body.texts ?? {};
      }),
    )
      .then((chunks) => {
        if (controller.signal.aborted) return;
        const merged: Record<string, string> = {};
        for (const chunk of chunks) Object.assign(merged, chunk);
        setTranslationMap(merged);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setTranslationError(true);
      });
    return () => controller.abort();
  }, [translationId, defaultTranslationId, neededPages, translationRetry]);

  const retryVerse = useCallback(
    async (item: TheyAskVerseItem) => {
      setRetryingKey(item.key);
      try {
        const page = pageOfAyah(item.ayahNumber);
        const res = await fetch(`/api/verses/${item.surah}/${page}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = (await res.json()) as { verses?: Verse[] };
        const found = payload.verses?.find((v) => v.key === item.key);
        if (!found) throw new Error('missing');
        const ayah: StoryAyah = {
          key: item.key,
          ref: `${item.surahName} ${item.key}`,
          verses: [found],
          translation: found.translation,
          clause: null,
        };
        setRetriedVerses((prev) => ({ ...prev, [item.key]: ayah }));
      } catch {
        toast({ message: t.theyAsk.verseError ?? '' });
      } finally {
        setRetryingKey(null);
      }
    },
    [toast, t.theyAsk.verseError],
  );

  const placeLabel = (place: 'makkah' | 'madinah') =>
    place === 'madinah' ? (t.theyAsk.placeMadinah ?? 'Madinah') : (t.theyAsk.placeMakkah ?? 'Makkah');

  return (
    <div className={styles.body}>
      <nav aria-label={t.theyAsk.topicsAria} className={styles.topics} ref={menu}>
        <p className={styles.topicsHeading}>{t.theyAsk.topicsHeading}</p>
        {chosen ? (
          <button type="button" className={styles.reset} onClick={() => choose(null)}>
            {t.theyAsk.showAll}
          </button>
        ) : null}
        {groups.map((g) => (
          <div key={g.place} className={styles.topicGroup}>
            <p className={styles.groupLabel}>{placeLabel(g.place)}</p>
            <ul className={styles.topicList}>
              {g.questions.map((q) => (
                <li key={q.id}>
                  <button
                    type="button"
                    className={styles.chip}
                    aria-current={reading === q.id ? 'location' : undefined}
                    data-question={q.id}
                    onClick={() => choose(q.id)}
                  >
                    {q.topic}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className={styles.main} ref={listTop}>
        {translationError ? (
          <div className={styles.notice} role="status">
            <p className={styles.noticeText}>
              {fill(t.theyAsk.translationError ?? '', { fallback: t.defaultTranslationName })}
            </p>
            <button
              type="button"
              className={styles.retryButton}
              onClick={() => setTranslationRetry((n) => n + 1)}
            >
              {t.theyAsk.tryAgain}
            </button>
          </div>
        ) : null}

        <section aria-label={t.theyAsk.questionsAria} className={styles.list}>
          {ordered.map((q) => {
            const multi = q.verses.length > 1;
            return (
              <article
                key={q.id}
                id={q.id}
                aria-labelledby={`${q.id}-heading`}
                className={styles.card}
                data-current={reading === q.id || undefined}
              >
                <header className={styles.cardHeader}>
                  <div className={styles.metaRow}>
                    <span className={styles.topic}>{q.topic}</span>
                    <span className={styles.place}>{placeLabel(q.place)}</span>
                  </div>
                  <h2 id={`${q.id}-heading`} className={styles.question}>
                    {q.question}
                  </h2>
                  <p className={styles.asker}>
                    <span>
                      <span className={styles.askedLabel}>{t.theyAsk.askedBy}</span> {q.asker}
                    </span>
                    <span className={styles.dot} aria-hidden="true">
                      ·
                    </span>
                    <span>{fill(t.theyAsk.surahRef ?? '', { surah: q.surahName, number: q.surah })}</span>
                  </p>
                </header>

                <div className={styles.verses}>
                  {q.verses.map((v) => {
                    const ayah = v.ayah ?? retriedVerses[v.key] ?? null;
                    const playing = ayah !== null && clip.playing === ayah.key;
                    const translated = translationMap[v.key];
                    return (
                      <div key={v.key} className={styles.verseBlock} data-playing={playing || undefined}>
                        <div className={styles.verseTop}>
                          <span className={styles.verseKey}>
                            {multi ? `${v.surahName} · ${v.key}` : v.key}
                          </span>
                          {ayah ? <PlayAyah ayah={ayah} clip={clip} size="end" tone="ink" t={t} /> : null}
                        </div>

                        {ayah ? (
                          <AyahText
                            ayah={ayah}
                            arabicClassName={styles.arabic}
                            translationClassName={styles.translation}
                            translationText={translated}
                            tone="ivory"
                          >
                            <div className={styles.rule} aria-hidden="true">
                              <Divider />
                            </div>
                          </AyahText>
                        ) : (
                          <div className={styles.verseError}>
                            <p className={styles.verseErrorText}>{t.theyAsk.verseError}</p>
                            <button
                              type="button"
                              className={styles.retryButton}
                              disabled={retryingKey === v.key}
                              onClick={() => void retryVerse(v)}
                            >
                              {t.theyAsk.tryAgain}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className={styles.story}>
                  <p className={styles.context}>{q.context}</p>
                  {q.note ? <p className={styles.note}>{q.note}</p> : null}
                </div>

                <footer className={styles.cardFooter}>
                  <p className={styles.source}>
                    <span>{fill(t.theyAsk.sourceLine ?? '', { source: q.source })}</span>{' '}
                    <Link href={tafsirHref(q.surah, q.firstAyah)} className={styles.link}>
                      {t.theyAsk.readTafsir} <span aria-hidden="true">→</span>
                    </Link>
                  </p>
                  <Link href={readerHref(q.surah, q.firstAyah)} className={styles.link}>
                    {t.theyAsk.readSurah} <span aria-hidden="true">→</span>
                  </Link>
                </footer>
              </article>
            );
          })}
        </section>

        <FeelingsNote
          text={t.theyAsk.safetyNote ?? ''}
          reportLabel={t.theyAsk.reportErrorLink ?? ''}
          reportHref={reportHref}
        />
      </div>
    </div>
  );
}
