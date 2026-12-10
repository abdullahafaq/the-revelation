'use client';

import {
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { type LabelMeasure, measuredLabelWidth, measuredSignWidth } from '@/lib/journey/label-width';
import { estimatedRoadBox, mobileHeaderSpan, mobileLayout } from '@/lib/journey/layout-mobile';
import type { JourneyMode } from '@/lib/journey/layout-types';
import type { JourneyProgress } from '@/lib/journey/progress';
import { stopKey } from '@/lib/journey/road-input';
import { cardText, headAction, type RoadModel } from '@/lib/journey/road-model';
import type { RoadView } from '@/lib/journey/road-view';
import { chapterTop } from '@/lib/journey/scroll';
import { stopMark } from '@/lib/journey/stop-mark';
import type { JourneyCopy, JourneyData } from '@/lib/journey/types';
import { useMobileRoad } from '@/lib/journey/use-mobile-road';
import type { RoadAnchor } from '@/lib/journey/use-road-arrival';
import { useStopCard } from '@/lib/journey/use-stop-card';
import type { JuzRead } from '@/lib/progress/use-juz-read';
import { MODAL_OPEN } from '@/lib/ui/modal';
import { ChapterChip } from './ChapterChip';
import page from './JourneyPage.module.css';
import { MobileChapterHead } from './MobileChapterHead';
import styles from './MobileRoad.module.css';
import { RoadStops } from './RoadStops';
import { RoadSvg } from './RoadSvg';
import { Signpost } from './Signpost';
import { StartMark } from './StartMark';
import { StopCard } from './StopCard';

const CARD_ID = 'journey-card-mobile';

// Focus scrolls the stop into view when it's off screen, clear of the nav, the chip, the tab bar and the card.
const focusStop = (id: number) => document.getElementById(`jstop-${id}`)?.focus();

interface MobileRoadProps {
  data: JourneyData;
  t: JourneyCopy;
  /** The road shown: revelation, or juz. */
  model: RoadModel;
  /** Null until the reader's progress is known. */
  progress: JourneyProgress | null;
  measure: LabelMeasure | null;
  /** The stage's width below 768 px; null while the sideways road shows. */
  width: number | null;
  /** The chapter in view, which the chip names. */
  group: number;
  anchor: RefObject<RoadAnchor | null>;
  reduced: boolean;
  /** The reader's juz marked as read, for the juz card's button. */
  juz: JuzRead;
  onView: (view: RoadView) => void;
  /** Revelation | Mushaf, at the top of the chapter sheet. */
  orderSwitch: ReactNode;
}

/**
 * The road down the page, below 768 px (board 1638–1664): in the normal flow, so the page itself
 * scrolls. Each chapter's header sits beside the road's bend before its stops; the header heights
 * the layout needs are measured from the rendered headers. A tapped stop opens its card at the
 * bottom of the screen; the chip under the nav opens the chapter list.
 */
export function MobileRoad({
  data,
  t,
  model,
  progress,
  measure,
  width,
  group,
  anchor,
  reduced,
  juz,
  onView,
  orderSwitch,
}: MobileRoadProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const heads = useRef<(HTMLElement | null)[]>([]);
  const [heights, setHeights] = useState<{ mode: JourneyMode; values: readonly number[] } | null>(null);
  const [navH, setNavH] = useState(0);
  const [roving, setRoving] = useState<{ id: number; mode: JourneyMode } | null>(null);
  const current = progress?.current ?? null;
  const { mode } = model;
  const roadBox = estimatedRoadBox(
    model.groups.reduce((n, g) => n + g.items.length, 0),
    model.groups.length,
  );

  // The headers' rendered heights, again whenever one changes (fonts, width, a line wrapping), one
  // frame after the last change so a resize lays the road out once (approval change C). The other
  // road's headers are measured at once, before the first paint, so it never shows unplaced.
  const measured = useRef(mode);
  useLayoutEffect(() => {
    const read = () => {
      const next = heads.current.slice(0, model.heads.length).map((el) => el?.offsetHeight ?? 0);
      if (next.some((h) => h === 0)) return;
      setHeights((before) =>
        before?.mode === mode && before.values.every((h, i) => h === next[i])
          ? before
          : { mode, values: next },
      );
    };
    if (measured.current !== mode) {
      measured.current = mode;
      read();
    }
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    });
    for (const el of heads.current.slice(0, model.heads.length)) if (el) observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [mode, model.heads.length]);

  // The nav's reserved band (the board's navH) sets where the road starts; it changes at 744 px.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (root && width !== null)
      setNavH(Number.parseFloat(getComputedStyle(root).getPropertyValue('--nav-reserve')) || 0);
  }, [width]);

  const layout = useMemo(() => {
    if (width === null || !measure || heights?.mode !== mode || !navH) return null;
    const { endSign } = model;
    return mobileLayout({
      width,
      navH,
      mode,
      current,
      groups: model.groups.map((g, i) => ({ ...g, headerHeight: mobileHeaderSpan(heights.values[i] ?? 0) })),
      endSign,
      stopLabelWidth: (id) => {
        const s = model.stops.get(id);
        return s ? measuredLabelWidth(s, measure, false, id === current) : 0;
      },
      signWidth: (name) => measuredSignWidth(name, endSign, mode, measure),
    });
  }, [width, measure, heights, navH, current, model, mode]);

  const { flow, breathe, past, scrollTo } = useMobileRoad({
    layout,
    mode,
    away: width === null,
    resolved: progress !== null,
    rootRef,
    anchor,
    reduced,
    onView,
  });

  const card = useStopCard({ current, upNext: false });
  const { close } = card;
  // A card of the other road closes with it.
  const carded = useRef(mode);
  useLayoutEffect(() => {
    if (carded.current === mode) return;
    carded.current = mode;
    close();
  }, [mode, close]);
  const closeCard = useCallback(() => {
    const id = card.open;
    close();
    if (id !== null) focusStop(id);
  }, [card.open, close]);
  // Crossing to the sideways road takes the bottom card with it (its stops' ids live on there).
  useEffect(() => {
    if (!layout && card.pinned !== null) close();
  }, [layout, card.pinned, close]);
  useEffect(() => {
    if (card.open === null || !layout) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      // A modal over the page (the chapter sheet) takes its own Escape.
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector(MODAL_OPEN)) return;
      closeCard();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [card.open, closeCard, layout]);

  // While the card is open, a stop taking focus scrolls clear of it: the card's top, from the
  // screen's bottom, is the stops' bottom scroll margin. Read from its box, not its rect, which the
  // card's pop-in scales. A card that grew for a newly focused stop brings that stop back above it.
  const openId = card.open;
  useLayoutEffect(() => {
    const root = rootRef.current;
    const el = cardRef.current;
    if (!root) return;
    if (!el || openId === null) {
      root.style.removeProperty('--journey-card-reserve');
      return;
    }
    const reserve = () => {
      const bottom = Number.parseFloat(getComputedStyle(el).bottom) || 0;
      root.style.setProperty('--journey-card-reserve', `${el.offsetHeight + bottom}px`);
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && focused.id.startsWith('jstop-') && root.contains(focused))
        focused.scrollIntoView({ block: 'nearest' });
    };
    reserve();
    const observer = new ResizeObserver(reserve);
    observer.observe(el);
    return () => observer.disconnect();
  }, [openId]);

  const track = {
    onFocus(e: FocusEvent<HTMLElement>) {
      const el = e.target.closest<HTMLElement>('[data-stop]');
      const s = el ? layout?.stops[Number(el.dataset.stop)] : undefined;
      if (s) setRoving({ id: s.id, mode });
    },
    onKeyDown(e: KeyboardEvent<HTMLElement>) {
      if (!layout) return;
      if (e.key === 'Escape' && card.open !== null) {
        e.preventDefault();
        closeCard();
        return;
      }
      const el = e.target instanceof HTMLButtonElement ? e.target.closest<HTMLElement>('[data-stop]') : null;
      if (!el) return;
      const next = layout.stops[stopKey(e.key, Number(el.dataset.stop), layout.stops.length, true) ?? -1];
      if (!next) return;
      e.preventDefault();
      card.follow(next.id);
      document.getElementById(`jstop-${next.id}`)?.focus();
    },
    onClick(e: MouseEvent<HTMLElement>) {
      if (e.target instanceof Element && e.target.closest('[data-stop], [data-card], button, a')) return;
      if (card.pinned !== null) close();
    },
  };

  const pickChapter = (index: number) => {
    if (!layout) return;
    close();
    scrollTo(chapterTop(layout, index, navH));
  };

  const openIndex = layout && card.open !== null ? layout.stops.findIndex((s) => s.id === card.open) : -1;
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
    <div
      ref={rootRef}
      className={styles.road}
      style={
        layout ? { height: layout.trackH } : ({ '--journey-road-box-h-mobile': roadBox } as CSSProperties)
      }
      data-past={past ? '' : undefined}
    >
      <ChapterChip
        heads={model.heads}
        progress={progress?.groups ?? null}
        current={group}
        onPick={pickChapter}
        label={model.listLabel}
        toolbar={orderSwitch}
        t={t}
      />
      {model.heads.map((h, i) => {
        const g = progress?.groups[i] ?? null;
        return (
          <MobileChapterHead
            key={`${mode}-${h.id}`}
            head={h}
            progress={g}
            action={headAction(model, data, t, i, g)}
            top={layout?.groups[i]?.headerTop ?? null}
            measuring={!layout && i > 0}
            t={t}
            headRef={(el) => {
              heads.current[i] = el;
            }}
          />
        );
      })}
      {layout ? (
        <>
          <div
            className={styles.layer}
            style={{ width: layout.trackW, height: layout.trackH }}
            aria-hidden="true"
          >
            <RoadSvg layout={layout} lit={flow} />
          </div>
          <div className={styles.layer} style={{ width: layout.trackW, height: layout.trackH }} {...track}>
            {layout.startMark ? <StartMark mark={layout.startMark} /> : null}
            {layout.signs.map((sign, i) => (
              <Signpost key={`${sign.name}-${sign.y}`} sign={sign} index={i} />
            ))}
            <RoadStops
              layout={layout}
              texts={model.stops}
              progress={progress}
              t={t.journey}
              tabbable={(roving?.mode === mode ? roving.id : null) ?? current ?? layout.stops[0]?.id ?? null}
              open={card.open}
              cardId={CARD_ID}
              breathe={breathe}
              onToggle={card.toggle}
            />
            {open ? (
              <StopCard
                key={`${mode}-${card.open}`}
                id={CARD_ID}
                card={open}
                onClose={closeCard}
                mark={stopMark(mode, card.open, juz)}
                t={t}
                cardRef={cardRef}
              />
            ) : null}
          </div>
        </>
      ) : (
        <div className={page.waiting} role="status" aria-busy="true">
          <span className="visually-hidden">{t.journey.loading}</span>
          <Skeleton className={page.bar} />
        </div>
      )}
    </div>
  );
}
