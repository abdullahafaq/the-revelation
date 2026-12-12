'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { useToast } from '@/components/ui/Toast';
import { cardPlace, coversHeader } from '@/lib/journey/card-place';
import { applyEdgeFades, type EdgeFades } from '@/lib/journey/edge-fades';
import { type LabelMeasure, measuredLabelWidth, measuredSignWidth } from '@/lib/journey/label-width';
import { deskLayout } from '@/lib/journey/layout-desk';
import type { JourneyMode, Rect } from '@/lib/journey/layout-types';
import { journeyProgress } from '@/lib/journey/progress';
import { stripSeekX } from '@/lib/journey/road-input';
import { cardText, headAction, hintText, reachedValue, roadModel } from '@/lib/journey/road-model';
import { type ChapterPick, pickHolds, type RoadView, roadView, sameView } from '@/lib/journey/road-view';
import { groupStartX, nearestStopAt } from '@/lib/journey/scroll';
import { stopMark } from '@/lib/journey/stop-mark';
import { stripFraction, stripWindow } from '@/lib/journey/strip';
import type { JourneyCopy, JourneyData } from '@/lib/journey/types';
import { type RoadAnchor, type RoadPlaced, useRoadArrival } from '@/lib/journey/use-road-arrival';
import { useRoadControls } from '@/lib/journey/use-road-controls';
import { useRoadGestures } from '@/lib/journey/use-road-gestures';
import { useRoadMotion } from '@/lib/journey/use-road-motion';
import { useRoadOrder } from '@/lib/journey/use-road-order';
import { useStageSize } from '@/lib/journey/use-stage-size';
import { useStopCard } from '@/lib/journey/use-stop-card';
import { useProgress } from '@/lib/progress/ProgressProvider';
import { useJuzRead } from '@/lib/progress/use-juz-read';
import { useReducedMotion } from '@/lib/ui/motion';
import { ChapterPanel } from './ChapterPanel';
import { JourneyBackdrop, type JourneyScene } from './JourneyBackdrop';
import { JourneyHeader } from './JourneyHeader';
import styles from './JourneyPage.module.css';
import { MeasureProbes } from './MeasureProbes';
import { MobileRoad } from './MobileRoad';
import { OrderSwitch } from './OrderSwitch';
import { OverviewStrip } from './OverviewStrip';
import { RoadHint } from './RoadHint';
import { RoadStops } from './RoadStops';
import { RoadSvg } from './RoadSvg';
import { Signpost } from './Signpost';
import { StopCard } from './StopCard';

const CARD_ID = 'journey-card';
// The board's glides for a chapter row and a press on the strip, and the hint's and strip keys' steps.
const CHAPTER_GLIDE_MS = 900;
const STRIP_GLIDE_MS = 520;
const HINT_STEP = 0.75;
const STRIP_STEP = 0.5;

const unique = (keys: readonly (string | undefined)[]) =>
  keys.filter((k, i): k is string => k !== undefined && keys.indexOf(k) === i);

interface JourneyPageProps {
  data: JourneyData;
  t: JourneyCopy;
}

/**
 * The journey's client island. The server renders it with no progress and no road: the header for
 * chapter 1, the chapter list, the strip and a skeleton where the road goes. Once the fonts are in
 * and the stage is measured, the road is laid out and glides in to the reader's place. The same
 * page walks the juz road (`?order=mushaf`): six stretches of five juz, Ramadan's thirty nights.
 */
export function JourneyPage({ data, t }: JourneyPageProps) {
  const store = useProgress();
  const toast = useToast();
  const markFailed = t.journey.popMarkFailed;
  const juz = useJuzRead(useCallback(() => toast({ message: markFailed }), [toast, markFailed]));
  const reduced = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const roadRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const placed = useRef<RoadPlaced | null>(null);
  // The reader's stop on whichever road shows, so crossing 768 px opens the other road there.
  const anchor = useRef<RoadAnchor | null>(null);
  const fades = useRef<EdgeFades | null>(null);
  // The open card and the header, relative to the road's viewport, for dimming the header.
  const boxes = useRef<{ card: Rect | null; header: Rect | null }>({ card: null, header: null });
  const shown = useRef<{ view: RoadView | null; dim: boolean }>({ view: null, dim: false });
  // The chapter last picked from the panel, shown until the reader next moves the road.
  const pick = useRef<ChapterPick | null>(null);
  const [read, setRead] = useState<Readonly<Record<number, string>> | null>(null);
  const [measure, setMeasure] = useState<LabelMeasure | null>(null);
  // What the chrome shows; null until the road is at the reader's place.
  const [view, setView] = useState<RoadView | null>(null);
  const [dim, setDim] = useState(false);
  const stage = useStageSize(stageRef);
  const size = stage?.desk ? stage : null;
  const order = useRoadOrder(data.countdownDays);
  const { mode, season } = order;
  const tonight = season.kind === 'ramadan' ? season.night : null;

  useEffect(() => {
    let live = true;
    void store.getReadSurahs().then((r) => {
      if (live) setRead(r);
    });
    return () => {
      live = false;
    };
  }, [store]);

  const model = useMemo(() => roadModel(mode, data, t, tonight), [mode, data, t, tonight]);
  const progress = useMemo(
    () =>
      read
        ? journeyProgress({
            mode,
            read,
            order: data.order,
            groups: model.groups,
            juzs: data.juzs,
            season,
            ...(juz.read ? { juzRead: juz.read } : {}),
          })
        : null,
    [mode, read, juz.read, data.order, data.juzs, model.groups, season],
  );
  const current = progress?.current ?? null;

  const layout = useMemo(() => {
    if (!size || !measure) return null;
    const { years, endSign } = model;
    return deskLayout({
      width: size.width,
      height: size.height,
      mode: model.mode,
      current,
      groups: model.groups,
      ...(years ? { years: (id: number) => years.get(id) ?? reachedValue(model, null) } : {}),
      endSign,
      stopLabelWidth: (id) => {
        const s = model.stops.get(id);
        return s ? measuredLabelWidth(s, measure, true, id === current) : 0;
      },
      signWidth: (name) => measuredSignWidth(name, endSign, model.mode, measure),
    });
  }, [size, measure, current, model]);

  const showView = useCallback((next: RoadView) => {
    if (shown.current.view && sameView(shown.current.view, next)) return;
    shown.current.view = next;
    setView(next);
  }, []);

  // Every frame of the road's movement comes through here: transforms, the strip's window and the
  // edge fades go straight to the DOM; React only hears when what the chrome shows changes.
  const apply = useCallback(
    (x: number, aim: number) => {
      const at = placed.current;
      if (!at) return;
      const shift = `translate3d(${(-x).toFixed(1)}px, 0, 0)`;
      if (roadRef.current) roadRef.current.style.transform = shift;
      if (trackRef.current) {
        trackRef.current.style.transform = shift;
        fades.current = applyEdgeFades(fades.current, trackRef.current, at.layout, x);
      }
      const win = windowRef.current;
      if (win && at.layout.toStrip) {
        const w = stripWindow(at.layout.toStrip, x, at.layout.viewW);
        win.style.left = `${w.left.toFixed(2)}%`;
        win.style.width = `${w.width.toFixed(2)}%`;
      }
      if (!at.resolved) return;
      if (!pickHolds(pick.current, aim)) pick.current = null;
      showView(roadView(at.layout, x, aim, pick.current));
      const focused = at.layout.stops[nearestStopAt(x + at.layout.focusX, at.layout)];
      if (focused) anchor.current = { id: focused.id, road: 'desk' };
      const { card, header } = boxes.current;
      const covered =
        !!card && !!header && coversHeader({ ...card, left: card.left - x, right: card.right - x }, header);
      if (shown.current.dim !== covered) {
        shown.current.dim = covered;
        setDim(covered);
      }
    },
    [showView],
  );

  const motion = useRoadMotion({ maxX: () => placed.current?.layout.maxX ?? 0, apply, reduced });
  const gestures = useRoadGestures({ stageRef, motion, layout: () => placed.current?.layout ?? null });
  const { flow, breathe, arrived } = useRoadArrival({
    layout,
    resolved: progress !== null,
    motion,
    placed,
    trackRef,
    viewportRef,
    anchor,
    reduced,
  });
  const card = useStopCard({ current, upNext: arrived && !!view?.upNext });
  const controls = useRoadControls({
    placed,
    motion,
    card,
    firstTabbable: current ?? layout?.stops[0]?.id ?? null,
    mode,
  });

  // The card's width lives in its token (--journey-card-w); placement reads it from the stage.
  const [cardW, setCardW] = useState(0);
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (stage) setCardW(Number.parseFloat(getComputedStyle(stage).getPropertyValue('--journey-card-w')) || 0);
  }, []);
  const openIndex = layout && card.open !== null ? layout.stops.findIndex((s) => s.id === card.open) : -1;
  // Placed for where the road is heading, so a card opened mid-glide lands inside the view.
  const place = useMemo(
    () => (layout && openIndex >= 0 && cardW > 0 ? cardPlace(layout, openIndex, motion.aim(), cardW) : null),
    [layout, openIndex, motion, cardW],
  );

  // The card and the header by their offsets (the card's pop and the header's rise don't skew
  // them), relative to the road's viewport, so each frame can tell whether they overlap.
  useLayoutEffect(() => {
    const el = cardRef.current;
    boxes.current.card =
      el && place
        ? {
            left: place.left,
            right: place.left + el.offsetWidth,
            top: place.top - el.offsetHeight,
            bottom: place.top,
          }
        : null;
    apply(motion.x(), motion.aim());
  }, [place, apply, motion]);
  useEffect(() => {
    const head = headerRef.current;
    const vp = viewportRef.current;
    if (!head || !vp) return;
    const observer = new ResizeObserver(() => {
      const left = head.offsetLeft - vp.offsetLeft;
      const top = head.offsetTop - vp.offsetTop;
      boxes.current.header = { left, right: left + head.offsetWidth, top, bottom: top + head.offsetHeight };
      apply(motion.x(), motion.aim());
    });
    observer.observe(head);
    return () => observer.disconnect();
  }, [apply, motion]);

  const { close } = card;
  // A card pinned on the sideways road doesn't wait under the road down the page to come back.
  const desk = size !== null;
  useEffect(() => {
    if (!desk && card.pinned !== null) close();
  }, [desk, card.pinned, close]);
  const pickChapter = useCallback(
    (index: number) => {
      const at = placed.current;
      if (!at) return;
      close();
      const to = groupStartX(at.layout, index);
      pick.current = { group: index, at: to };
      motion.glide(to, CHAPTER_GLIDE_MS);
    },
    [motion, close],
  );
  // Desktop arrow keys step chapter by chapter when focus is not inside an interactive control.
  const groupCount = model.heads.length;
  useEffect(() => {
    if (!desk) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (document.querySelector('dialog[open]')) return;
      const target = event.target instanceof Element ? event.target : null;
      if (
        target?.closest(
          'a, button, input, textarea, select, [contenteditable], [role="slider"], [role="radiogroup"], [role="dialog"]',
        )
      ) {
        return;
      }
      const from = pick.current?.group ?? shown.current.view?.group ?? 0;
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      const next = Math.max(0, Math.min(groupCount - 1, from + delta));
      event.preventDefault();
      if (next !== from) pickChapter(next);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [desk, groupCount, pickChapter]);
  const seek = (f: number, glide: boolean) => {
    const at = placed.current;
    const x = at ? stripSeekX(at.layout, f) : null;
    if (x === null) return;
    if (glide) motion.glide(x, STRIP_GLIDE_MS);
    else motion.jump(x);
  };
  const step = (views: number) => {
    const at = placed.current;
    if (at) motion.follow(motion.target() + views * at.layout.viewW);
  };

  // The other road starts afresh (board 1818–1819): no card, nothing in view until it arrives,
  // and no stop of this road to open the other at.
  const pickRoad = order.pick;
  const pickMode = useCallback(
    (next: JourneyMode) => {
      close();
      anchor.current = null;
      pick.current = null;
      shown.current = { view: null, dim: false };
      setView(null);
      setDim(false);
      pickRoad(next);
    },
    [close, pickRoad],
  );
  const orderSwitch = (size: 'panel' | 'sheet') => (
    <OrderSwitch
      mode={mode}
      onPick={pickMode}
      label={t.journey.orderAria}
      labels={{ rev: t.journey.modeRevelation, juz: t.journey.modeMushaf }}
      size={size}
    />
  );

  // Every painting either road may show; only those `wanted` are ever requested.
  const scenes = useMemo<JourneyScene[]>(() => {
    const all = [...data.chapters, ...data.stretches];
    return unique(all.map((g) => g.sceneKey)).flatMap((key) => {
      const image = all.find((g) => g.sceneKey === key)?.scene;
      return image ? [{ key, image }] : [];
    });
  }, [data.chapters, data.stretches]);
  // Nothing is requested before the road is at the reader's place, so no painting loads for nothing.
  const wanted = useMemo(
    () => (view ? unique(view.paint.map((g) => model.heads[g]?.sceneKey)) : []),
    [view, model.heads],
  );

  const group = view?.group ?? 0;
  const head = model.heads[group] ?? model.heads[0];
  if (!head) return null;
  const action = headAction(model, data, t, group, progress?.groups[group] ?? null);
  const reached = progress ? stripFraction(reachedValue(model, current), mode) : null;
  const hint = hintText(model, t, view?.hint ?? null);
  const openStop = layout?.stops[openIndex];
  const open =
    card.open !== null && openStop
      ? cardText(
          model,
          data,
          t,
          card.open,
          openStop.group,
          card.open === current ? (progress?.tag ?? null) : null,
        )
      : null;

  return (
    <div ref={stageRef} className={`${styles.stage} ${surahNameFont.variable}`} data-journey>
      <div className={styles.frame}>
        <h1 className="visually-hidden">{t.journey.metaTitle}</h1>
        <JourneyBackdrop
          scenes={scenes}
          wanted={wanted}
          active={view ? (model.heads[view.scene]?.sceneKey ?? null) : null}
        />
        <div
          ref={viewportRef}
          className={`${styles.viewport} ${styles.deskOnly}`}
          {...controls.viewport}
          {...gestures}
        >
          {layout ? (
            <>
              <div className={styles.mask} aria-hidden="true">
                <div
                  ref={roadRef}
                  className={styles.layer}
                  style={{ width: layout.trackW, height: layout.trackH }}
                >
                  <RoadSvg layout={layout} lit={flow} />
                </div>
              </div>
              <div
                ref={trackRef}
                className={styles.layer}
                style={{ width: layout.trackW, height: layout.trackH }}
                {...controls.track}
              >
                {layout.signs.map((sign, i) => (
                  <Signpost key={`${sign.name}-${sign.x}`} sign={sign} index={i} />
                ))}
                <RoadStops
                  layout={layout}
                  texts={model.stops}
                  progress={progress}
                  t={t.journey}
                  tabbable={controls.tabbable}
                  open={card.open}
                  cardId={CARD_ID}
                  breathe={breathe}
                  onToggle={card.toggle}
                />
                {open && place ? (
                  <StopCard
                    key={`${mode}-${card.open}`}
                    id={CARD_ID}
                    card={open}
                    place={place}
                    mark={stopMark(mode, card.open, juz)}
                    t={t}
                    cardRef={cardRef}
                  />
                ) : null}
              </div>
            </>
          ) : (
            <div className={styles.waiting} role="status" aria-busy="true">
              <span className="visually-hidden">{t.journey.loading}</span>
              <Skeleton className={styles.bar} />
            </div>
          )}
        </div>
        <MobileRoad
          data={data}
          t={t}
          model={model}
          progress={progress}
          measure={measure}
          width={stage && !stage.desk ? stage.width : null}
          group={group}
          anchor={anchor}
          reduced={reduced}
          juz={juz}
          onView={showView}
          orderSwitch={orderSwitch('sheet')}
        />
        <JourneyHeader
          head={head}
          progress={progress?.groups[group] ?? null}
          action={action}
          t={t}
          dim={dim}
          headerRef={headerRef}
        />
        {hint ? <RoadHint text={hint} onGo={() => step(HINT_STEP)} /> : null}
        <ChapterPanel
          heads={model.heads}
          progress={progress?.groups ?? null}
          current={group}
          onPick={pickChapter}
          label={model.listLabel}
          t={t.journey}
          top={orderSwitch('panel')}
        />
        <OverviewStrip
          ticks={model.ticks.map((at, i) => ({ at, on: i === group }))}
          labels={model.stripLabels}
          reached={reached}
          label={model.stripLabel}
          valueText={head.stripText}
          windowRef={windowRef}
          onSeek={seek}
          onStep={(direction) => step(direction * STRIP_STEP)}
        />
        <MeasureProbes
          latin={head.title}
          arabic={data.surahs[0]?.nameArabic ?? ''}
          quran={mode === 'juz' ? (data.juzStops.find((j) => j.name)?.name ?? null) : null}
          onMeasure={setMeasure}
        />
      </div>
    </div>
  );
}
