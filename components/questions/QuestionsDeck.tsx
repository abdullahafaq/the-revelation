'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PlayAyah } from '@/components/story/PlayAyah';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { nextCardIndex, prevCardIndex, swipeDirection } from '@/lib/questions/deck';
import type { StoryAyah } from '@/lib/story/types';
import { useAyahClip } from '@/lib/story/use-ayah-clip';
import { fill } from '@/lib/text/template';
import styles from './QuestionsDeck.module.css';

export interface QuestionItem {
  key: string;
  surah: number;
  ayah: number;
  surahName: string;
  place: 'makkah' | 'madinah';
  theme?: string | undefined;
  arabic: string;
  translation: string;
}

interface QuestionsDeckProps {
  items: readonly QuestionItem[];
  t: Record<string, string>;
  playAria: string;
  playerError: string;
  defaultReciterId: number;
}

const THEME_COPY_KEYS: Record<string, string> = {
  purpose: 'themePurpose',
  mercy: 'themeMercy',
  reflection: 'themeReflection',
  creation: 'themeCreation',
  faith: 'themeFaith',
  gratitude: 'themeGratitude',
  hereafter: 'themeHereafter',
};

export function QuestionsDeck({ items, t, playAria, playerError, defaultReciterId }: QuestionsDeckProps) {
  const toast = useToast();
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<'deck' | 'grid'>('deck');
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const clip = useAyahClip({ reciterId: defaultReciterId, onError: () => toast({ message: playerError }) });

  const goNext = useCallback(() => {
    clip.stop();
    setIndex((i) => nextCardIndex(i, items.length));
  }, [clip, items.length]);

  const goPrev = useCallback(() => {
    clip.stop();
    setIndex((i) => prevCardIndex(i, items.length));
  }, [clip, items.length]);

  useEffect(() => {
    if (mode !== 'deck') return;
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, goNext, goPrev]);

  const current = items[index];
  if (!current) return null;

  const storyAyah: StoryAyah = {
    key: current.key,
    ref: `${current.surahName} ${current.key}`,
    verses: [
      {
        key: current.key,
        number: current.ayah,
        text: current.arabic,
        words: [],
        translation: current.translation,
        page: 1,
        juz: 1,
        hizb: 1,
        sajdah: false,
      },
    ],
    translation: current.translation,
    clause: null,
  };

  const themeLabel = current.theme ? (t[THEME_COPY_KEYS[current.theme] ?? ''] ?? current.theme) : null;
  const placeLabel = current.place === 'makkah' ? t.placeMakkah : t.placeMadinah;

  return (
    <section className={styles.wrap}>
      <div className={styles.toolbar}>
        <div className={styles.progress}>
          <span className={styles.counter}>
            {mode === 'deck'
              ? fill(t.counter ?? '', { current: index + 1, total: items.length })
              : t.gridLead}
          </span>
          {mode === 'deck' ? (
            <span className={styles.progressBar} aria-hidden="true">
              <span style={{ width: `${((index + 1) / items.length) * 100}%` }} />
            </span>
          ) : null}
        </div>
        <div className={styles.viewSwitch} role="tablist" aria-label={t.viewAria}>
          <button
            type="button"
            role="tab"
            className={styles.viewBtn}
            aria-selected={mode === 'deck'}
            onClick={() => setMode('deck')}
          >
            {t.viewDeck}
          </button>
          <button
            type="button"
            role="tab"
            className={styles.viewBtn}
            aria-selected={mode === 'grid'}
            onClick={() => {
              clip.stop();
              setMode('grid');
            }}
          >
            {fill(t.viewGrid ?? '', { n: items.length })}
          </button>
        </div>
      </div>

      {mode === 'deck' ? (
        <div className={styles.deckWrap}>
          <article
            key={current.key}
            className={styles.card}
            // Longer ayahs set smaller, so the whole question fits on one screen.
            data-length={
              current.arabic.length > 150 ? 'long' : current.arabic.length > 80 ? 'medium' : undefined
            }
            onTouchStart={(e) => {
              const touch = e.touches[0];
              if (touch) touchStart.current = { x: touch.clientX, y: touch.clientY };
            }}
            onTouchEnd={(e) => {
              const start = touchStart.current;
              const touch = e.changedTouches[0];
              touchStart.current = null;
              if (!start || !touch) return;
              const dir = swipeDirection(touch.clientX - start.x, touch.clientY - start.y);
              if (dir === 'next') goNext();
              else if (dir === 'prev') goPrev();
            }}
          >
            <div className={styles.cardTop}>
              {themeLabel ? <p className={styles.themeKicker}>{themeLabel}</p> : <span />}
              <span className={styles.eraBadge}>{placeLabel}</span>
            </div>

            <p className={`${styles.arabic} notranslate`} lang="ar" dir="rtl" translate="no">
              {current.arabic}
            </p>
            <p className={`${styles.translation} notranslate`} translate="no">
              {current.translation}
            </p>

            <div className={styles.cardFoot}>
              <div className={styles.meta}>
                <span className={styles.surahName}>{current.surahName}</span>
                <span className={styles.verseKey}>{current.key}</span>
              </div>
              <div className={styles.actions}>
                <PlayAyah ayah={storyAyah} clip={clip} size="end" tone="ink" t={{ story: { playAria } }} />
                <Link href={`/quran/${current.surah}#ayah-${current.ayah}`} className={styles.readLink}>
                  {t.readInSurah}
                </Link>
              </div>
            </div>
          </article>

          <div className={styles.navRow}>
            <button type="button" className={styles.navBtn} aria-label={t.prevAria} onClick={goPrev}>
              <Icon name="left" size={16} />
              <span>{t.prevLabel}</span>
            </button>
            <button type="button" className={styles.navBtn} aria-label={t.nextAria} onClick={goNext}>
              <span>{t.nextLabel}</span>
              <Icon name="right" size={16} />
            </button>
          </div>
          <p className={styles.hint}>{t.deckHint}</p>
        </div>
      ) : (
        <div className={styles.index}>
          {Object.keys(THEME_COPY_KEYS)
            .map((theme) => ({
              theme,
              entries: items.map((item, i) => ({ item, i })).filter(({ item }) => item.theme === theme),
            }))
            .concat([
              {
                theme: '',
                entries: items
                  .map((item, i) => ({ item, i }))
                  .filter(({ item }) => !item.theme || !(item.theme in THEME_COPY_KEYS)),
              },
            ])
            .filter((group) => group.entries.length > 0)
            .map((group) => (
              <section
                key={group.theme || 'other'}
                className={styles.group}
                aria-labelledby={`q-${group.theme}`}
              >
                <div className={styles.groupHead}>
                  <h2 id={`q-${group.theme}`} className={styles.groupTitle}>
                    {group.theme ? (t[THEME_COPY_KEYS[group.theme] ?? ''] ?? group.theme) : ''}
                  </h2>
                  <p className={styles.groupCount}>{fill(t.groupCount ?? '', { n: group.entries.length })}</p>
                </div>
                <ul className={styles.rows}>
                  {group.entries.map(({ item, i }) => (
                    <li key={item.key}>
                      <button
                        type="button"
                        className={styles.row}
                        onClick={() => {
                          setIndex(i);
                          setMode('deck');
                        }}
                      >
                        <p className={`${styles.rowArabic} notranslate`} lang="ar" dir="rtl" translate="no">
                          {item.arabic}
                        </p>
                        <p className={`${styles.rowTr} notranslate`} translate="no">
                          {item.translation}
                        </p>
                        <p className={styles.rowMeta}>
                          {item.surahName} · {item.key} ·{' '}
                          {item.place === 'makkah' ? t.placeMakkah : t.placeMadinah}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
        </div>
      )}
    </section>
  );
}
