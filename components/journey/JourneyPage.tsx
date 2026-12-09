'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { chapterGroups } from '@/lib/journey/groups';
import { endSignWidth, signWidth, stopLabelWidth } from '@/lib/journey/label-width';
import { deskLayout } from '@/lib/journey/layout-desk';
import type { RoadLayout } from '@/lib/journey/layout-types';
import { groupAt, journeyProgress } from '@/lib/journey/progress';
import { paintingGroups } from '@/lib/journey/scenes';
import { anchoredX, arrivalX, groupStartX } from '@/lib/journey/scroll';
import { HIJRAH_YEAR, stopYears, stripFraction, stripRange, stripWindow } from '@/lib/journey/strip';
import type { JourneyCopy, JourneyData } from '@/lib/journey/types';
import { useProgress } from '@/lib/progress/ProgressProvider';
import { fill } from '@/lib/text/template';
import { ChapterPanel } from './ChapterPanel';
import { JourneyBackdrop, type JourneyScene } from './JourneyBackdrop';
import { JourneyHeader } from './JourneyHeader';
import styles from './JourneyPage.module.css';
import { MeasureProbes, type TextMeasure } from './MeasureProbes';
import { OverviewStrip } from './OverviewStrip';
import { RoadStops } from './RoadStops';
import { RoadSvg } from './RoadSvg';
import { Signpost } from './Signpost';

// The same switch as the CSS (approval change B): the sideways road from 768 px.
const DESK_QUERY = '(min-width: 768px)';
// The revelation road has no season; only the juz road's "Tonight" needs one.
const NO_SEASON = { kind: 'none' } as const;
const [, STRIP_END] = stripRange('rev');

interface Size {
  width: number;
  height: number;
}

/** Where the road was last put, so a re-layout can keep the same stop in place (approval change C). */
interface Placed {
  layout: RoadLayout;
  x: number;
  resolved: boolean;
}

const unique = (keys: readonly (string | undefined)[]) =>
  keys.filter((k, i): k is string => k !== undefined && keys.indexOf(k) === i);

interface View {
  group: number;
  x: number;
  placed: RoadLayout | null;
}

interface JourneyPageProps {
  data: JourneyData;
  t: JourneyCopy;
}

/**
 * The journey's client island. The server renders it with no progress and no road: the header for
 * chapter 1, the chapter list, the strip and a skeleton where the road goes. Once the fonts are in
 * and the stage is measured, the road is laid out and moved to the reader's place.
 */
export function JourneyPage({ data, t }: JourneyPageProps) {
  const store = useProgress();
  const stageRef = useRef<HTMLDivElement>(null);
  const roadRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const placed = useRef<Placed | null>(null);
  const [read, setRead] = useState<Readonly<Record<number, string>> | null>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [measure, setMeasure] = useState<TextMeasure | null>(null);
  // What's on screen, for the chrome; `placed` is set once the road is placed where the reader is.
  const [view, setView] = useState<View>({ group: 0, x: 0, placed: null });

  useEffect(() => {
    let live = true;
    void store.getReadSurahs().then((r) => {
      if (live) setRead(r);
    });
    return () => {
      live = false;
    };
  }, [store]);

  // Measured again on resize and orientation change, one frame after the last change.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const desk = window.matchMedia(DESK_QUERY);
    let frame = 0;
    const update = () => {
      const { width, height } = stage.getBoundingClientRect();
      setSize((before) => {
        if (!desk.matches) return null;
        return before?.width === width && before.height === height ? before : { width, height };
      });
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(stage);
    desk.addEventListener('change', schedule);
    return () => {
      observer.disconnect();
      desk.removeEventListener('change', schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  const groups = useMemo(() => chapterGroups(data.chapters), [data.chapters]);
  const years = useMemo(() => stopYears(data.chapters), [data.chapters]);
  const progress = useMemo(
    () =>
      read
        ? journeyProgress({
            mode: 'rev',
            read,
            order: data.order,
            groups,
            juzs: data.juzs,
            season: NO_SEASON,
          })
        : null,
    [read, data.order, data.juzs, groups],
  );
  const current = progress?.current ?? null;

  const layout = useMemo(() => {
    if (!size || !measure) return null;
    const { endSignName, endSignYear } = t.journey;
    return deskLayout({
      width: size.width,
      height: size.height,
      mode: 'rev',
      current,
      groups,
      years: (id) => years.get(id) ?? STRIP_END,
      endSign: { name: endSignName, year: endSignYear, arabic: true },
      stopLabelWidth: (id) => {
        const s = data.surahs[id - 1];
        if (!s) return 0;
        const text = measure.name(s.name) + measure.arabic(s.nameArabic);
        return stopLabelWidth({ text, book: s.hasStory, current: id === current });
      },
      signWidth: (name) =>
        name === endSignName ? endSignWidth(measure.signArabic(name)) : signWidth(measure.sign(name)),
    });
  }, [size, measure, current, groups, years, data.surahs, t.journey]);

  // The road's x lives in `placed`; this is the one place that moves the road and the strip's window.
  const applyX = useCallback(() => {
    const at = placed.current;
    if (!at) return;
    const shift = `translate3d(${-at.x}px, 0, 0)`;
    if (roadRef.current) roadRef.current.style.transform = shift;
    if (trackRef.current) trackRef.current.style.transform = shift;
    const win = windowRef.current;
    if (win && at.layout.toStrip) {
      const w = stripWindow(at.layout.toStrip, at.x, at.layout.viewW);
      win.style.left = `${w.left.toFixed(2)}%`;
      win.style.width = `${w.width.toFixed(2)}%`;
    }
  }, []);

  const moveTo = useCallback(
    (x: number) => {
      const at = placed.current;
      if (!at) return;
      at.x = x;
      applyX();
      const group = groupAt(x + at.layout.viewW / 2, at.layout);
      const layout = at.resolved ? at.layout : null;
      setView((v) =>
        v.group === group && v.x === x && v.placed === layout ? v : { group, x, placed: layout },
      );
    },
    [applyX],
  );

  const resolved = progress !== null;
  useLayoutEffect(() => {
    if (!layout) {
      placed.current = null;
      return;
    }
    const before = placed.current;
    // The reader's place is known: arrive there. Otherwise keep the stop in view where it was.
    const x =
      before && (before.resolved || !resolved)
        ? anchoredX(before.layout, before.x, layout)
        : resolved
          ? arrivalX(layout)
          : 0;
    placed.current = { layout, x, resolved };
    moveTo(x);
  }, [layout, resolved, moveTo]);

  const pickChapter = useCallback(
    (index: number) => {
      const at = placed.current;
      if (at) moveTo(groupStartX(at.layout, index));
    },
    [moveTo],
  );

  const scenes = useMemo<JourneyScene[]>(() => {
    const keys = unique(data.chapters.map((c) => c.sceneKey));
    return keys.flatMap((key) => {
      const image = data.chapters.find((c) => c.sceneKey === key)?.scene;
      return image ? [{ key, image }] : [];
    });
  }, [data.chapters]);
  // Nothing is requested before the road is at the reader's place, so no painting loads for nothing.
  const wanted = useMemo(
    () =>
      view.placed ? unique(paintingGroups(view.placed, view.x).map((g) => data.chapters[g]?.sceneKey)) : [],
    [view, data.chapters],
  );

  const chapter = data.chapters[view.group] ?? data.chapters[0];
  if (!chapter) return null;
  const firstUnread = progress?.groups[view.group]?.firstUnread ?? null;
  const next = firstUnread === null ? null : data.surahs[firstUnread - 1];
  const reached = progress
    ? stripFraction(current === null ? STRIP_END : (years.get(current) ?? STRIP_END), 'rev')
    : null;

  return (
    <div ref={stageRef} className={`${styles.stage} ${surahNameFont.variable}`}>
      <div className={styles.frame}>
        <h1 className="visually-hidden">{t.journey.metaTitle}</h1>
        <JourneyBackdrop scenes={scenes} wanted={wanted} active={view.placed ? chapter.sceneKey : null} />
        <div className={styles.viewport}>
          {layout ? (
            <>
              <div className={styles.mask} aria-hidden="true">
                <div
                  ref={roadRef}
                  className={styles.layer}
                  style={{ width: layout.trackW, height: layout.trackH }}
                >
                  <RoadSvg layout={layout} lit={resolved} />
                </div>
              </div>
              <div
                ref={trackRef}
                className={styles.layer}
                style={{ width: layout.trackW, height: layout.trackH }}
              >
                {layout.signs.map((sign) => (
                  <Signpost key={`${sign.name}-${sign.x}`} sign={sign} />
                ))}
                <RoadStops layout={layout} surahs={data.surahs} progress={progress} t={t.journey} />
              </div>
            </>
          ) : (
            <div className={styles.waiting} role="status" aria-busy="true">
              <span className="visually-hidden">{t.journey.loading}</span>
              <Skeleton className={styles.bar} />
            </div>
          )}
        </div>
        <JourneyHeader
          chapter={chapter}
          progress={progress?.groups[view.group] ?? null}
          next={next ? { number: next.number, name: next.name } : null}
          t={t}
        />
        <ChapterPanel
          chapters={data.chapters}
          progress={progress?.groups ?? null}
          current={view.group}
          onPick={pickChapter}
          t={t.journey}
        />
        <OverviewStrip
          ticks={data.chapters.map((c, i) => ({
            at: i === 0 ? 0 : stripFraction(c.start, 'rev'),
            on: i === view.group,
          }))}
          labels={[
            { at: 0, text: t.journey.stripStartLabel, align: 'start' },
            { at: stripFraction(HIJRAH_YEAR, 'rev'), text: t.journey.stripHijrahLabel, align: 'middle' },
            { at: 1, text: t.journey.stripEndLabel, align: 'end' },
          ]}
          reached={reached}
          label={t.journey.stripAriaRevelation}
          valueText={fill(t.journey.stripText, { n: chapter.id, title: chapter.title })}
          windowRef={windowRef}
        />
        <MeasureProbes
          latin={chapter.title}
          arabic={data.surahs[0]?.nameArabic ?? ''}
          onMeasure={setMeasure}
        />
      </div>
    </div>
  );
}
