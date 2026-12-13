'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import {
  ACROSS_TABS,
  type AcrossTab,
  bucketThemeByEra,
  buildSurahTimelineMap,
  computeCallsInsight,
  parseAcrossTab,
  peakIndex,
  smoothPath,
  sparklinePaths,
  splitByPlace,
  surahMarks,
  tapArea,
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

  const [callsView, setCallsView] = useState<'chart' | 'list'>('chart');
  // The dots sit at a percent of the timeline, so their distances in pixels need its width.
  const [track, setTrack] = useState<{ width: number; lane: number; tap: number } | null>(null);
  const measureTrack = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(() => {
      const css = getComputedStyle(node);
      setTrack({
        width: node.clientWidth,
        lane: Number.parseFloat(css.getPropertyValue('--lane-step')),
        tap: Number.parseFloat(css.getPropertyValue('--tap')),
      });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Verse preview sheet (Calls dot tap)
  const verseDialogRef = useRef<HTMLDialogElement>(null);
  const [activeCallVerse, setActiveCallVerse] = useState<{
    callLabel: string;
    key: string;
    keys: readonly string[];
  } | null>(null);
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
    (callLabel: string, keys: readonly string[]) => {
      const key = keys[0];
      if (!key) return;
      setActiveCallVerse({ callLabel, key, keys });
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
        <div className={styles.panel}>
          <header className={styles.intro}>
            <p className={styles.kicker}>{t.callsKicker}</p>
            <p className={styles.insight}>
              {fill(t.callsInsight ?? '', {
                mankindMakkah: insight.mankindMakkah,
                believersMadinah: insight.believersMadinah,
              })}
            </p>
            <p className={styles.hint}>{callsView === 'chart' ? t.callsHint : t.callsListHint}</p>
            <div className={styles.viewSwitch}>
              <SegmentedControl
                label={t.callsViewAria ?? ''}
                value={callsView}
                onChange={(value) => setCallsView(value === 'list' ? 'list' : 'chart')}
                options={[
                  { value: 'chart', label: t.callsViewChart ?? '' },
                  { value: 'list', label: t.callsViewList ?? '' },
                ]}
              />
            </div>
          </header>

          {callsView === 'list' ? (
            <section className={styles.sheet} aria-label={t.callsTimelineAria}>
              {calls.map((call) => {
                const label = t[CALL_LABEL_KEYS[call.id] ?? ''] ?? call.id;
                return (
                  <article key={call.id} className={styles.openingGroup}>
                    <div className={styles.openingHead}>
                      <h2 className={styles.openingTitle}>{label}</h2>
                      <p className={styles.openingCount}>
                        {fill(t.callCount ?? '', { n: call.keys.length })}
                      </p>
                    </div>
                    <ul className={styles.markList}>
                      {surahMarks(call.keys, surahMap).map((mark) => {
                        const meta = surahMap.get(mark.surah);
                        if (!meta) return null;
                        const n = mark.keys.length;
                        return (
                          <li key={mark.surah}>
                            <button
                              type="button"
                              className={styles.markRow}
                              style={
                                {
                                  '--row-color': CALL_COLORS[call.id] ?? 'var(--gold-500)',
                                } as CSSProperties
                              }
                              onClick={() => openCallVerse(label, mark.keys)}
                            >
                              <span className={styles.markName}>{meta.nameSimple}</span>{' '}
                              <span className={styles.markPlace}>
                                {meta.place === 'makkah' ? t.placeMakkah : t.placeMadinah}
                              </span>{' '}
                              <span className={styles.markCount}>
                                {n === 1 ? t.callCountOne : fill(t.callCount ?? '', { n })}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </article>
                );
              })}
            </section>
          ) : (
            <section
              className={styles.sheet}
              aria-label={t.callsTimelineAria}
              style={{ '--hijrah': `${MAKKAH_PERCENT}%` } as CSSProperties}
            >
              <div className={styles.callGrid}>
                <div className={styles.axisTop} aria-hidden="true">
                  <span className={styles.eraMakkah}>{t.placeMakkah}</span>
                  <span className={styles.eraMadinah}>{t.placeMadinah}</span>
                </div>
                <span className={styles.splitHead} aria-hidden="true">
                  {t.placeMakkah} · {t.placeMadinah}
                </span>

                {calls.map((call, row) => {
                  const label = t[CALL_LABEL_KEYS[call.id] ?? ''] ?? call.id;
                  const color = CALL_COLORS[call.id] ?? 'var(--gold-500)';
                  const split = splitByPlace(call.keys, surahMap);
                  const total = Math.max(1, split.makkah + split.madinah);
                  const marks = surahMarks(call.keys, surahMap);
                  const centres = track
                    ? marks.map((m) => ({ x: (m.percent / 100) * track.width, y: m.lane * track.lane }))
                    : [];
                  return (
                    <div
                      key={call.id}
                      className={styles.callRow}
                      style={{ '--row-color': color } as CSSProperties}
                    >
                      <div className={styles.callMeta}>
                        <span className={styles.callName}>{label}</span>
                        <span className={styles.callCount}>
                          {fill(t.callCount ?? '', { n: call.keys.length })}
                        </span>
                      </div>
                      {/* Every row's timeline is the same width, so the first is measured for all. */}
                      <div className={styles.track} ref={row === 0 ? measureTrack : undefined}>
                        {marks.map((mark, i) => {
                          const meta = surahMap.get(mark.surah);
                          if (!meta) return null;
                          const placeLabel = meta.place === 'makkah' ? t.placeMakkah : t.placeMadinah;
                          const n = mark.keys.length;
                          const centre = centres[i];
                          const area =
                            centre && track
                              ? tapArea(
                                  centre,
                                  centres.filter((_, j) => j !== i),
                                  track.tap,
                                )
                              : null;
                          return (
                            <button
                              key={mark.surah}
                              type="button"
                              className={styles.dotBtn}
                              data-size={n >= 5 ? 'l' : n >= 2 ? 'm' : undefined}
                              style={
                                {
                                  left: `${mark.percent}%`,
                                  '--lane': mark.lane,
                                  '--tap-area': area
                                    ? `polygon(${area.map((p) => `${p.x}px ${p.y}px`).join(', ')})`
                                    : undefined,
                                } as CSSProperties
                              }
                              aria-label={fill(t.markAria ?? '', {
                                call: label,
                                surah: meta.nameSimple,
                                n,
                                place: placeLabel ?? meta.place,
                              })}
                              onClick={() => openCallVerse(label, mark.keys)}
                            >
                              {n > 1 ? <span className={styles.dotNum}>{n}</span> : null}
                            </button>
                          );
                        })}
                      </div>
                      <div
                        className={styles.split}
                        role="img"
                        aria-label={fill(t.callsSplitAria ?? '', split)}
                      >
                        <span className={styles.splitBar}>
                          <span
                            className={styles.splitMakkah}
                            style={{ width: `${(split.makkah / total) * 100}%` }}
                          />
                          <span
                            className={styles.splitMadinah}
                            style={{ width: `${(split.madinah / total) * 100}%` }}
                          />
                        </span>
                        <span className={styles.splitNums}>
                          <span>{split.makkah}</span>
                          <span>{split.madinah}</span>
                        </span>
                      </div>
                    </div>
                  );
                })}

                <div className={styles.axisFoot} aria-hidden="true">
                  <span>{REVELATION_START}</span>
                  <span className={styles.hijrahYear}>
                    {HIJRAH} · {t.hijrah}
                  </span>
                  <span>{REVELATION_END}</span>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'themes' && (
        <div className={styles.panel}>
          <header className={styles.intro}>
            <p className={styles.kicker}>{t.themesKicker}</p>
            <p className={styles.hint}>{t.themesLead}</p>
          </header>
          <div className={styles.themesGrid}>
            {themes.map((theme) => {
              const keys = THEME_LABEL_KEYS[theme.id];
              const name = keys ? (t[keys.name] ?? theme.id) : theme.id;
              const sub = keys ? (t[keys.sub] ?? '') : '';
              const counts = bucketThemeByEra(theme.keys, surahMap, chapterIds);
              const W = 480;
              const H = 112;
              const chart = sparklinePaths(counts, W, H, 14);
              const line = smoothPath(chart.points);
              const firstPt = chart.points[0];
              const lastPt = chart.points.at(-1);
              const area = firstPt && lastPt ? `${line} L${lastPt.x} ${H} L${firstPt.x} ${H} Z` : '';
              const hijrahX = Math.round((6 / Math.max(1, chapterIds.length - 1)) * W);
              const peak = peakIndex(counts);
              const peakPt = chart.points[peak];
              const peakChapter = chapters[peak]?.title;
              const gradId = `across-grad-${theme.id}`;
              return (
                <button
                  key={theme.id}
                  type="button"
                  className={styles.themeCard}
                  onClick={() => openTheme(theme.id, theme.featured)}
                >
                  <div className={styles.themeTop}>
                    <div>
                      <h2 className={styles.themeName}>{name}</h2>
                      <p className={styles.themeSub}>{sub}</p>
                    </div>
                    <p className={styles.themeStat}>
                      <span className={styles.themeNum}>{theme.keys.length}</span>
                      <span className={styles.themeUnit}>{t.themeVersesUnit}</span>
                    </p>
                  </div>
                  <svg className={styles.chart} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
                    <defs>
                      <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--across-spark-stroke)" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="var(--across-spark-stroke)" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <rect
                      x={hijrahX}
                      y="0"
                      width={W - hijrahX}
                      height={H}
                      fill="var(--across-madinah-shade)"
                    />
                    <line x1="0" y1={H - 0.5} x2={W} y2={H - 0.5} className={styles.chartBase} />
                    <line x1={hijrahX} y1="0" x2={hijrahX} y2={H} className={styles.chartHijrah} />
                    <path d={area} fill={`url(#${gradId})`} />
                    <path d={line} fill="none" className={styles.chartLine} />
                    {peakPt ? (
                      <circle cx={peakPt.x} cy={peakPt.y} r="4.5" className={styles.chartPeak} />
                    ) : null}
                  </svg>
                  <div className={styles.chartAxis} aria-hidden="true">
                    <span>{REVELATION_START}</span>
                    <span className={styles.chartAxisHijrah} style={{ left: `${(hijrahX / W) * 100}%` }}>
                      {t.hijrah}
                    </span>
                    <span>{REVELATION_END}</span>
                  </div>
                  {peakChapter ? (
                    <p className={styles.themePeak}>{fill(t.themePeak ?? '', { chapter: peakChapter })}</p>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'openings' && (
        <div className={styles.panel}>
          <header className={styles.intro}>
            <p className={styles.kicker}>{t.openingsKicker}</p>
            <p className={styles.hint}>{t.openingsLead}</p>
            <p className={styles.legend}>
              <span className={styles.legendItem} data-place="makkah">
                {t.legendMakkan}
              </span>
              <span className={styles.legendItem} data-place="madinah">
                {t.legendMadinan}
              </span>
            </p>
          </header>
          <div className={styles.sheet}>
            {openings.map((group) => {
              const keys = OPENING_LABEL_KEYS[group.id];
              const name = keys ? (t[keys.name] ?? group.id) : group.id;
              const note = keys ? (t[keys.note] ?? '') : '';
              return (
                <article key={group.id} className={styles.openingGroup}>
                  <div className={styles.openingHead}>
                    <h2 className={styles.openingTitle}>{name}</h2>
                    <p className={styles.openingCount}>
                      {fill(t.openingsCount ?? '', { n: group.surahs.length })}
                    </p>
                    <p className={styles.openingNote}>{note}</p>
                  </div>
                  <ul className={styles.tiles}>
                    {group.surahs.map((num) => {
                      const meta = surahMap.get(num);
                      if (!meta) return null;
                      return (
                        <li key={num}>
                          <Link href={`/quran/${num}`} className={styles.tile} data-place={meta.place}>
                            <span className={styles.tileNum}>{num}</span>
                            <span className={styles.tileName}>{meta.nameSimple}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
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
            {activeCallVerse && activeCallVerse.keys.length > 1 ? (
              <fieldset className={styles.keyPicker} aria-label={t.keyPickerAria}>
                {activeCallVerse.keys.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={styles.keyChip}
                    aria-pressed={k === activeCallVerse.key}
                    onClick={() => {
                      setActiveCallVerse({ ...activeCallVerse, key: k });
                      void loadVerse(k);
                    }}
                  >
                    {k}
                  </button>
                ))}
              </fieldset>
            ) : null}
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
                  <path
                    d={(() => {
                      const pts = activeThemeSpark.points;
                      const a = pts[0];
                      const b = pts.at(-1);
                      return a && b ? `${smoothPath(pts)} L${b.x} 120 L${a.x} 120 Z` : '';
                    })()}
                    fill="var(--across-spark-fill)"
                  />
                  <path
                    d={smoothPath(activeThemeSpark.points)}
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
