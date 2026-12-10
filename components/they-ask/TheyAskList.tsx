'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
        return (await res.json()) as Record<string, string>;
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
      <nav aria-label={t.theyAsk.topicsAria} className={styles.topics}>
        <ul className={styles.topicList}>
          {data.questions.map((q) => (
            <li key={q.id}>
              <a href={`#${q.id}`} className={styles.chip}>
                {q.topic}
              </a>
            </li>
          ))}
        </ul>
      </nav>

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
        {data.questions.map((q) => {
          const multi = q.verses.length > 1;
          return (
            <article key={q.id} id={q.id} aria-labelledby={`${q.id}-heading`} className={styles.card}>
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
                        <span className={styles.verseKey}>{multi ? `${v.surahName} · ${v.key}` : v.key}</span>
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
  );
}
