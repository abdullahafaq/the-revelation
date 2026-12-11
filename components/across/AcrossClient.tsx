'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import {
  ACROSS_TABS,
  type AcrossTab,
  bucketThemeByEra,
  buildSurahTimelineMap,
  computeCallsInsight,
  parseAcrossTab,
  sparklinePaths,
} from '@/lib/across/model';
import { HIJRAH, MAKKAH_PERCENT, REVELATION_END, REVELATION_START } from '@/lib/reader/revelation-timeline';
import { fill } from '@/lib/text/template';
import styles from './AcrossClient.module.css';

interface AcrossSurah {
  number: number;
  nameSimple: string;
  nameArabic: string;
  place: 'makkah' | 'madinah';
  revelationOrder: number;
  chapterId: number;
}

interface AcrossChapter {
  id: number;
  title: string;
  years: string;
}

interface VersePreview {
  key: string;
  surah: number;
  ayah: number;
  surahName: string;
  revelationPlace: 'makkah' | 'madinah';
  arabic: string;
  translation: string;
}

export interface AcrossClientProps {
  t: Record<string, string>;
  calls: ReadonlyArray<{ id: string; keys: readonly string[] }>;
  themes: ReadonlyArray<{ id: string; keys: readonly string[]; featured: readonly string[] }>;
  openings: ReadonlyArray<{ id: string; surahs: readonly number[] }>;
  surahs: readonly AcrossSurah[];
  chapters: readonly AcrossChapter[];
}

const CALL_COLORS: Record<string, string> = {
  believers: 'var(--across-call-believers)',
  mankind: 'var(--across-call-mankind)',
  prophet: 'var(--across-call-prophet)',
  israel: 'var(--across-call-israel)',
  book: 'var(--across-call-book)',
};

const CALL_LABEL_KEYS: Record<string, string> = {
  believers: 'callBelievers',
  mankind: 'callMankind',
  prophet: 'callProphet',
  israel: 'callIsrael',
  book: 'callBook',
};

const THEME_LABEL_KEYS: Record<string, { name: string; sub: string }> = {
  sabr: { name: 'themeSabr', sub: 'themeSabrSub' },
  rahmah: { name: 'themeRahmah', sub: 'themeRahmahSub' },
  tawbah: { name: 'themeTawbah', sub: 'themeTawbahSub' },
  shukr: { name: 'themeShukr', sub: 'themeShukrSub' },
  akhirah: { name: 'themeAkhirah', sub: 'themeAkhirahSub' },
  rizq: { name: 'themeRizq', sub: 'themeRizqSub' },
  yaqin: { name: 'themeYaqin', sub: 'themeYaqinSub' },
  dhikr: { name: 'themeDhikr', sub: 'themeDhikrSub' },
  jannah: { name: 'themeJannah', sub: 'themeJannahSub' },
  tawakkul: { name: 'themeTawakkul', sub: 'themeTawakkulSub' },
};

const OPENING_LABEL_KEYS: Record<string, { name: string; note: string }> = {
  praise: { name: 'openingPraise', note: 'openingPraiseNote' },
  glorification: { name: 'openingGlorification', note: 'openingGlorificationNote' },
  'separate-letters': { name: 'openingSeparateLetters', note: 'openingSeparateLettersNote' },
  oath: { name: 'openingOath', note: 'openingOathNote' },
  command: { name: 'openingCommand', note: 'openingCommandNote' },
  question: { name: 'openingQuestion', note: 'openingQuestionNote' },
  address: { name: 'openingAddress', note: 'openingAddressNote' },
  statement: { name: 'openingStatement', note: 'openingStatementNote' },
};

const TAB_LABEL_KEYS: Record<AcrossTab, string> = {
  calls: 'tabCalls',
  themes: 'tabThemes',
  openings: 'tabOpenings',
};

export function AcrossClient({ t, calls, themes, openings, surahs, chapters }: AcrossClientProps) {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<AcrossTab>(() => parseAcrossTab(searchParams.get('tab')));

  useEffect(() => {
    setTab(parseAcrossTab(searchParams.get('tab')));
  }, [searchParams]);

  const selectTab = useCallback((next: AcrossTab) => {
    setTab(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', next);
      window.history.replaceState(null, '', url.toString());
    }
  }, []);

  const surahMap = useMemo(() => buildSurahTimelineMap(surahs), [surahs]);
  const chapterIds = useMemo(() => chapters.map((c) => c.id), [chapters]);
  const insight = useMemo(() => computeCallsInsight(calls, surahMap), [calls, surahMap]);

  // Verse preview sheet (Calls dot tap)
  const verseDialogRef = useRef<HTMLDialogElement>(null);
  const [activeCallVerse, setActiveCallVerse] = useState<{ callLabel: string; key: string } | null>(null);
  const [verseState, setVerseState] = useState<
    { status: 'idle' | 'loading' | 'error' } | { status: 'ready'; verse: VersePreview }
  >({ status: 'idle' });

  const loadVerse = useCallback(async (key: string) => {
    setVerseState({ status: 'loading' });
    try {
      const res = await fetch(`/api/verse/${encodeURIComponent(key)}`);
      if (!res.ok) throw new Error('bad status');
      const data = (await res.json()) as VersePreview;
      setVerseState({ status: 'ready', verse: data });
    } catch {
      setVerseState({ status: 'error' });
    }
  }, []);

  const openCallVerse = useCallback(
    (callLabel: string, key: string) => {
      setActiveCallVerse({ callLabel, key });
      void loadVerse(key);
      verseDialogRef.current?.showModal();
    },
    [loadVerse],
  );

  const closeCallVerse = useCallback(() => {
    verseDialogRef.current?.close();
    setActiveCallVerse(null);
  }, []);

  // Theme detail sheet
  const themeDialogRef = useRef<HTMLDialogElement>(null);
  const [activeThemeId, setActiveThemeId] = useState<string | null>(null);
  const [themeVerses, setThemeVerses] = useState<
    { status: 'idle' | 'loading' | 'error' } | { status: 'ready'; verses: VersePreview[] }
  >({ status: 'idle' });

  const activeTheme = useMemo(
    () => (activeThemeId ? (themes.find((th) => th.id === activeThemeId) ?? null) : null),
    [activeThemeId, themes],
  );

  const loadThemeVerses = useCallback(async (keys: readonly string[]) => {
    setThemeVerses({ status: 'loading' });
    try {
      const results = await Promise.all(
        keys.map(async (key) => {
          const res = await fetch(`/api/verse/${encodeURIComponent(key)}`);
          if (!res.ok) throw new Error('bad status');
          return (await res.json()) as VersePreview;
        }),
      );
      setThemeVerses({ status: 'ready', verses: results });
    } catch {
      setThemeVerses({ status: 'error' });
    }
  }, []);

  const openTheme = useCallback(
    (themeId: string, featured: readonly string[]) => {
      setActiveThemeId(themeId);
      void loadThemeVerses(featured);
      themeDialogRef.current?.showModal();
    },
    [loadThemeVerses],
  );

  const closeTheme = useCallback(() => {
    themeDialogRef.current?.close();
    setActiveThemeId(null);
  }, []);

  const activeThemeCounts = useMemo(
    () => (activeTheme ? bucketThemeByEra(activeTheme.keys, surahMap, chapterIds) : []),
    [activeTheme, surahMap, chapterIds],
  );
  const activeThemeSpark = useMemo(
    () => sparklinePaths(activeThemeCounts, 520, 120, 12),
    [activeThemeCounts],
  );

  return (
    <section className={styles.wrap}>
      <div className={styles.bar}>
        <div className={styles.tabs} role="tablist" aria-label={t.tabsAria}>
          {ACROSS_TABS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={styles.tab}
              onClick={() => selectTab(id)}
            >
              {t[TAB_LABEL_KEYS[id]]}
            </button>
          ))}
        </div>
      </div>

      {tab === 'calls' && (
        <div>
          <p className={styles.insight}>
            {fill(t.callsInsight ?? '', {
              mankindMakkah: insight.mankindMakkah,
              believersMadinah: insight.believersMadinah,
            })}
          </p>
          <p className={styles.hint}>{t.callsHint}</p>

          <section
            className={styles.timelineCard}
            aria-label={t.callsTimelineAria}
            style={{ '--hijrah': `${MAKKAH_PERCENT}%` } as CSSProperties}
          >
            <div className={styles.axisHead} aria-hidden="true">
              <span />
              <div className={styles.eras}>
                <span>{t.placeMakkah}</span>
                <span>{t.placeMadinah}</span>
              </div>
            </div>

            <div className={styles.rows}>
              {calls.map((call) => {
                const label = t[CALL_LABEL_KEYS[call.id] ?? ''] ?? call.id;
                const color = CALL_COLORS[call.id] ?? 'var(--gold-500)';
                const perSurahSeen = new Map<number, number>();
                return (
                  <div
                    key={call.id}
                    className={styles.callRow}
                    style={{ '--row-color': color } as CSSProperties}
                  >
                    <div className={styles.callMeta}>
                      <span className={styles.callName}>
                        <span className={styles.swatch} aria-hidden="true" />
                        {label}
                      </span>
                      <span className={styles.callCount}>
                        {fill(t.callCount ?? '', { n: call.keys.length })}
                      </span>
                    </div>
                    <div className={styles.track}>
                      <span className={styles.hijrahLine} aria-hidden="true" />
                      {call.keys.map((key) => {
                        const surahNum = Number(key.split(':')[0]);
                        const meta = surahMap.get(surahNum);
                        if (!meta) return null;
                        const idx = perSurahSeen.get(surahNum) ?? 0;
                        perSurahSeen.set(surahNum, idx + 1);
                        const jitter = ((idx % 5) - 2) * 3;
                        const placeLabel = meta.place === 'makkah' ? t.placeMakkah : t.placeMadinah;
                        return (
                          <button
                            key={key}
                            type="button"
                            className={styles.dotBtn}
                            style={{ left: `${meta.percent}%`, '--jitter': `${jitter}px` } as CSSProperties}
                            aria-label={fill(t.dotAria ?? '', {
                              call: label,
                              surah: meta.nameSimple,
                              key,
                              place: placeLabel ?? meta.place,
                            })}
                            onClick={() => openCallVerse(label, key)}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className={styles.axisFoot} aria-hidden="true">
              <span />
              <div className={styles.years}>
                <span>{REVELATION_START}</span>
                <span className={styles.hijrahYear}>
                  {HIJRAH} · {t.hijrah}
                </span>
                <span>{REVELATION_END}</span>
              </div>
            </div>
          </section>
        </div>
      )}

      {tab === 'themes' && (
        <div>
          <p className={styles.hint}>{t.themesLead}</p>
          <div className={styles.themesGrid}>
            {themes.map((theme) => {
              const keys = THEME_LABEL_KEYS[theme.id];
              const name = keys ? (t[keys.name] ?? theme.id) : theme.id;
              const sub = keys ? (t[keys.sub] ?? '') : '';
              const counts = bucketThemeByEra(theme.keys, surahMap, chapterIds);
              const spark = sparklinePaths(counts, 240, 56, 8);
              const hijrahX = Math.round((6 / Math.max(1, chapterIds.length - 1)) * 240);
              return (
                <button
                  key={theme.id}
                  type="button"
                  className={styles.themeCard}
                  aria-label={fill(t.themeOpenAria ?? '', { name })}
                  onClick={() => openTheme(theme.id, theme.featured)}
                >
                  <div className={styles.themeTop}>
                    <h2 className={styles.themeName}>{name}</h2>
                    <span className={styles.themeCount}>
                      {fill(t.themeOccurrences ?? '', { n: theme.keys.length })}
                    </span>
                  </div>
                  <p className={styles.themeSub}>{sub}</p>
                  <svg className={styles.spark} viewBox="0 0 240 56" aria-hidden="true">
                    <rect x="0" y="0" width={hijrahX} height="56" fill="var(--across-makkah-shade)" />
                    <rect
                      x={hijrahX}
                      y="0"
                      width={240 - hijrahX}
                      height="56"
                      fill="var(--across-madinah-shade)"
                    />
                    <path d={spark.area} fill="var(--across-spark-fill)" />
                    <path d={spark.line} fill="none" stroke="var(--across-spark-stroke)" strokeWidth="2" />
                  </svg>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'openings' && (
        <div>
          <p className={styles.hint}>{t.openingsLead}</p>
          <div className={styles.openingsList}>
            {openings.map((group) => {
              const keys = OPENING_LABEL_KEYS[group.id];
              const name = keys ? (t[keys.name] ?? group.id) : group.id;
              const note = keys ? (t[keys.note] ?? '') : '';
              return (
                <article key={group.id} className={styles.openingGroup}>
                  <div className={styles.openingHead}>
                    <h2 className={styles.openingTitle}>{name}</h2>
                    <span className={styles.themeCount}>
                      {fill(t.openingsCount ?? '', { n: group.surahs.length })}
                    </span>
                  </div>
                  <p className={styles.openingNote}>{note}</p>
                  <div className={styles.chips}>
                    {group.surahs.map((num) => {
                      const meta = surahMap.get(num);
                      if (!meta) return null;
                      return (
                        <Link key={num} href={`/quran/${num}`} className={styles.chip}>
                          <span className={styles.placeDot} data-place={meta.place} aria-hidden="true" />
                          <span className={styles.chipNum}>{num}</span>
                          <span>{meta.nameSimple}</span>
                        </Link>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Calls dot verse preview sheet */}
      <dialog
        ref={verseDialogRef}
        className={styles.dialog}
        onCancel={closeCallVerse}
        onMouseDown={(e) => {
          if (e.target === verseDialogRef.current) closeCallVerse();
        }}
      >
        <div className={styles.dialogInner}>
          <div className={styles.dialogHead}>
            <div>
              <p className={styles.dialogKicker}>{activeCallVerse?.callLabel}</p>
              <h2 className={styles.dialogTitle}>
                {verseState.status === 'ready'
                  ? `${verseState.verse.surahName} · ${verseState.verse.key}`
                  : activeCallVerse?.key}
              </h2>
            </div>
            <button
              type="button"
              className={styles.closeBtn}
              aria-label={t.sheetCloseAria}
              onClick={closeCallVerse}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
          <div className={styles.dialogBody}>
            {verseState.status === 'loading' && (
              <div role="status" aria-label={t.verseLoading}>
                <div className={styles.skelTall} />
                <div className={styles.skel} />
              </div>
            )}
            {verseState.status === 'error' && activeCallVerse && (
              <div className={styles.errorBox}>
                <p>{t.verseError}</p>
                <button
                  type="button"
                  className={styles.retryBtn}
                  onClick={() => void loadVerse(activeCallVerse.key)}
                >
                  {t.retry}
                </button>
              </div>
            )}
            {verseState.status === 'ready' && (
              <>
                <p className={`${styles.arabic} notranslate`} lang="ar" dir="rtl" translate="no">
                  {verseState.verse.arabic}
                </p>
                <p className={`${styles.translation} notranslate`} translate="no">
                  {verseState.verse.translation}
                </p>
                <Link
                  href={`/quran/${verseState.verse.surah}#ayah-${verseState.verse.ayah}`}
                  className={styles.readLink}
                  onClick={closeCallVerse}
                >
                  {t.readInSurah}
                </Link>
              </>
            )}
          </div>
        </div>
      </dialog>

      {/* Theme detail sheet */}
      <dialog
        ref={themeDialogRef}
        className={styles.dialog}
        onCancel={closeTheme}
        onMouseDown={(e) => {
          if (e.target === themeDialogRef.current) closeTheme();
        }}
      >
        <div className={styles.dialogInner}>
          <div className={styles.dialogHead}>
            <div>
              <p className={styles.dialogKicker}>
                {activeTheme ? fill(t.themeOccurrences ?? '', { n: activeTheme.keys.length }) : ''}
              </p>
              <h2 className={styles.dialogTitle}>
                {activeTheme ? (t[THEME_LABEL_KEYS[activeTheme.id]?.name ?? ''] ?? activeTheme.id) : ''}
              </h2>
            </div>
            <button
              type="button"
              className={styles.closeBtn}
              aria-label={t.themeCloseAria}
              onClick={closeTheme}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
          <div className={styles.dialogBody}>
            {activeTheme && (
              <div className={styles.largeSparkWrap}>
                <svg className={styles.largeSpark} viewBox="0 0 520 120" aria-hidden="true">
                  <rect
                    x="0"
                    y="0"
                    width={Math.round((6 / Math.max(1, chapterIds.length - 1)) * 520)}
                    height="120"
                    fill="var(--across-makkah-shade)"
                  />
                  <rect
                    x={Math.round((6 / Math.max(1, chapterIds.length - 1)) * 520)}
                    y="0"
                    width={520 - Math.round((6 / Math.max(1, chapterIds.length - 1)) * 520)}
                    height="120"
                    fill="var(--across-madinah-shade)"
                  />
                  <path d={activeThemeSpark.area} fill="var(--across-spark-fill)" />
                  <path
                    d={activeThemeSpark.line}
                    fill="none"
                    stroke="var(--across-spark-stroke)"
                    strokeWidth="2.5"
                  />
                  {activeThemeSpark.points.map((pt, i) => (
                    <circle key={chapterIds[i]} cx={pt.x} cy={pt.y} r="3.5" fill="var(--gold-600)" />
                  ))}
                </svg>
                <div className={styles.eraLegend}>
                  <span>
                    {REVELATION_START} · {t.placeMakkah}
                  </span>
                  <span>
                    {HIJRAH} · {t.hijrah}
                  </span>
                  <span>
                    {REVELATION_END} · {t.placeMadinah}
                  </span>
                </div>
              </div>
            )}

            <p className={styles.dialogKicker}>{t.themeKeyVerses}</p>
            {themeVerses.status === 'loading' && (
              <div className={styles.featuredList} role="status" aria-label={t.verseLoading}>
                <div className={styles.skelTall} />
                <div className={styles.skelTall} />
              </div>
            )}
            {themeVerses.status === 'error' && activeTheme && (
              <div className={styles.errorBox}>
                <p>{t.verseError}</p>
                <button
                  type="button"
                  className={styles.retryBtn}
                  onClick={() => void loadThemeVerses(activeTheme.featured)}
                >
                  {t.retry}
                </button>
              </div>
            )}
            {themeVerses.status === 'ready' && (
              <div className={styles.featuredList}>
                {themeVerses.verses.map((v) => (
                  <div key={v.key} className={styles.featuredItem}>
                    <div className={styles.featuredMeta}>
                      <span>
                        {v.surahName} · {v.key}
                      </span>
                      <Link
                        href={`/quran/${v.surah}#ayah-${v.ayah}`}
                        className={styles.featuredLink}
                        onClick={closeTheme}
                      >
                        {t.readInSurah}
                      </Link>
                    </div>
                    <p className={`${styles.arabic} notranslate`} lang="ar" dir="rtl" translate="no">
                      {v.arabic}
                    </p>
                    <p className={`${styles.translation} notranslate`} translate="no">
                      {v.translation}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </dialog>
    </section>
  );
}
