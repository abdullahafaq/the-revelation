'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { DEFAULT_PREFS } from '@/lib/progress/local-store';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { ReaderPrefs, ReadingSession } from '@/lib/progress/types';
import type { Verse } from '@/lib/qf/types';
import { parseVerseKey } from '@/lib/quran/verse-key';
import type { ReaderCopy, ReaderData } from '@/lib/reader/types';
import { useCurrentVerse } from '@/lib/reader/use-current-verse';
import { useVersePages } from '@/lib/reader/use-verse-pages';
import { ordinal } from '@/lib/text/ordinal';
import { fill } from '@/lib/text/template';
import { Bismillah } from './Bismillah';
import { LoadMore } from './LoadMore';
import styles from './Reader.module.css';
import { ReaderHero } from './ReaderHero';
import { type VerseActions, VerseRow } from './VerseRow';

interface ReaderProps {
  data: ReaderData;
  t: ReaderCopy;
}

/** How long a verse must stay at the top before it becomes the Continue point (board: 2.5s). */
const SESSION_DWELL_MS = 2500;

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The surah reader: everything below the site nav that reacts to the reader. */
export function Reader({ data, t }: ReaderProps) {
  const { surah } = data;
  const store = useProgress();
  const toast = useToast();
  const list = useRef<HTMLDivElement>(null);
  const pages = useVersePages(surah.number, data.firstPage);
  const current = useCurrentVerse(list, pages.verses.length);

  const [prefs, setPrefs] = useState<ReaderPrefs>(DEFAULT_PREFS);
  const [bookmarks, setBookmarks] = useState<ReadonlySet<string>>(new Set());
  const [lastSession, setLastSession] = useState<ReadingSession | null>(null);
  const [read, setRead] = useState(false);

  useEffect(() => {
    let live = true;
    void Promise.all([
      store.getPrefs(),
      store.getBookmarks(),
      store.getLastSession(),
      store.getReadSurahs(),
    ]).then(([savedPrefs, savedBookmarks, session, readSurahs]) => {
      if (!live) return;
      setPrefs(savedPrefs);
      setBookmarks(new Set(savedBookmarks));
      setLastSession(session);
      setRead(readSurahs[surah.number] !== undefined);
    });
    return () => {
      live = false;
    };
  }, [store, surah.number]);

  // The verse at the top becomes the Continue point once the reader has stayed on it.
  useEffect(() => {
    if (current === null) return;
    const timer = window.setTimeout(() => {
      void store.saveSession({ surah: surah.number, ayah: current, at: new Date().toISOString() });
    }, SESSION_DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [current, store, surah.number]);

  const scrollToAyah = useCallback(
    async (ayah: number) => {
      if (!(await pages.ensureLoaded(ayah))) return;
      // Rows render after the state update; wait a frame for the new one.
      requestAnimationFrame(() => {
        document
          .getElementById(`ayah-${ayah}`)
          ?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      });
    },
    [pages.ensureLoaded],
  );

  const copyText = useCallback(
    async (text: string, message: string) => {
      try {
        await navigator.clipboard.writeText(text);
        toast({ message });
      } catch {
        toast({ message: t.toasts.copyUnavailable });
      }
    },
    [toast, t.toasts.copyUnavailable],
  );

  const actions = useMemo<VerseActions>(() => {
    const withKey = (verse: Verse) => `${verse.text} (${verse.key})`;
    const withTranslation = (verse: Verse) => `${verse.text}\n\n${verse.translation} (${verse.key})`;
    return {
      play: () => undefined,
      bookmark: (key) => {
        const was = bookmarks.has(key);
        const optimistic = new Set(bookmarks);
        if (was) optimistic.delete(key);
        else optimistic.add(key);
        setBookmarks(optimistic);
        store.toggleBookmark(key).then(
          (now) => toast({ message: now ? fill(t.toasts.bookmarked, { key }) : t.toasts.bookmarkRemoved }),
          () => setBookmarks(bookmarks),
        );
      },
      copy: (verse, translation) =>
        void copyText(
          translation ? withTranslation(verse) : withKey(verse),
          translation
            ? fill(t.toasts.copiedWithTranslation, { key: verse.key })
            : fill(t.toasts.copied, { label: verse.key }),
        ),
      share: (verse) => {
        const text = withTranslation(verse);
        if (typeof navigator.share === 'function') {
          navigator.share({ text }).catch(() => undefined);
        } else {
          void copyText(text, fill(t.toasts.copiedWithTranslation, { key: verse.key }));
        }
      },
      note: () => undefined,
      story: () => undefined,
      word: () => undefined,
    };
  }, [bookmarks, store, toast, t.toasts, copyText]);

  // Each "behind" paragraph about some ayahs gets an "Its story" chip on its first ayah.
  const storyAt = useMemo(() => {
    const at = new Map<number, number>();
    data.story.behind.forEach((paragraph, index) => {
      const range = paragraph.verses ? parseVerseKey(paragraph.verses) : null;
      if (range && range.surah === surah.number && !at.has(range.from)) at.set(range.from, index);
    });
    return at;
  }, [data.story.behind, surah.number]);

  const facts = fill(t.surah.factsLine, {
    era: surah.place === 'madinah' ? t.surah.eraMadani : t.surah.eraMakkan,
    ordinal: ordinal(surah.revealed),
    n: surah.versesCount,
    id: data.era.id,
    title: data.era.title,
  });
  const resumeAyah =
    lastSession &&
    lastSession.surah === surah.number &&
    lastSession.ayah > 1 &&
    !read &&
    prefs.mode === 'verse'
      ? lastSession.ayah
      : null;

  return (
    <div className={styles.reader}>
      <ReaderHero
        image={data.image}
        nameArabic={surah.nameArabic}
        title={`${surah.number} · ${surah.name} · ${surah.meaning}`}
        facts={facts}
        storyLine={data.story.line}
        listenLabel={t.surah.listenButton}
        playing={false}
        onListen={() => undefined}
        story={
          data.story.behind.length > 0 ? { label: t.surah.storyBehindButton, onOpen: () => undefined } : null
        }
        info={{ label: t.surah.surahInfoButton, onOpen: () => undefined }}
        resume={
          resumeAyah === null
            ? null
            : {
                label: fill(t.surah.continueFrom, { key: `${surah.number}:${resumeAyah}` }),
                onResume: () => void scrollToAyah(resumeAyah),
              }
        }
      />
      <div className={styles.page}>
        {surah.bismillah ? <Bismillah {...data.bismillah} /> : null}
        <div ref={list} className={styles.list}>
          {pages.verses.map((verse) => (
            <VerseRow
              key={verse.key}
              verse={verse}
              surahName={surah.name}
              t={t.surah}
              reportHref={data.reportHref}
              bookmarked={bookmarks.has(verse.key)}
              audio={null}
              activeWord={null}
              wordByWord={prefs.wordByWord}
              storyIndex={storyAt.get(verse.number) ?? null}
              actions={actions}
            />
          ))}
          <LoadMore
            status={pages.status}
            loadingLabel={fill(t.surah.restLoadingAria, { surah: surah.name })}
            errorText={t.surah.restError}
            retryLabel={t.common.tryAgain}
            onLoad={() => void pages.loadNext()}
          />
        </div>
      </div>
    </div>
  );
}
