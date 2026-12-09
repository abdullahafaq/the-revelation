'use client';

import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { endSignWidth, mobileStopLabelWidth, signWidth } from '@/lib/journey/label-width';
import { mobileHeaderSpan, mobileLayout } from '@/lib/journey/layout-mobile';
import type { GroupInput } from '@/lib/journey/layout-types';
import type { JourneyProgress } from '@/lib/journey/progress';
import { stopKey } from '@/lib/journey/road-input';
import type { RoadView } from '@/lib/journey/road-view';
import { chapterTop } from '@/lib/journey/scroll';
import type { JourneyCopy, JourneyData } from '@/lib/journey/types';
import { useMobileRoad } from '@/lib/journey/use-mobile-road';
import type { RoadAnchor } from '@/lib/journey/use-road-arrival';
import { useStopCard } from '@/lib/journey/use-stop-card';
import { ChapterChip } from './ChapterChip';
import page from './JourneyPage.module.css';
import type { TextMeasure } from './MeasureProbes';
import { MobileChapterHead } from './MobileChapterHead';
import styles from './MobileRoad.module.css';
import { RoadStops } from './RoadStops';
import { RoadSvg } from './RoadSvg';
import { Signpost } from './Signpost';
import { StopCard } from './StopCard';

const CARD_ID = 'journey-card-mobile';

// Focus scrolls the stop into view when it's off screen, clear of the nav, the chip, the tab bar and the card.
const focusStop = (id: number) => document.getElementById(`jstop-${id}`)?.focus();

interface MobileRoadProps {
  data: JourneyData;
  t: JourneyCopy;
  groups: readonly GroupInput[];
  /** Null until the reader's progress is known. */
  progress: JourneyProgress | null;
  measure: TextMeasure | null;
  /** The stage's width below 768 px; null while the sideways road shows. */
  width: number | null;
  /** The chapter in view, which the chip names. */
  group: number;
  anchor: RefObject<RoadAnchor | null>;
  reduced: boolean;
  onView: (view: RoadView) => void;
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
  groups,
  progress,
  measure,
  width,
  group,
  anchor,
  reduced,
  onView,
}: MobileRoadProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const heads = useRef<(HTMLElement | null)[]>([]);
  const [heights, setHeights] = useState<readonly number[] | null>(null);
  const [navH, setNavH] = useState(0);
  const [roving, setRoving] = useState<number | null>(null);
  const current = progress?.current ?? null;

  // The headers' rendered heights, again whenever one changes (fonts, width, a line wrapping), one
  // frame after the last change so a resize lays the road out once (approval change C).
  useEffect(() => {
    let frame = 0;
    const read = () => {
      const next = heads.current.map((el) => el?.offsetHeight ?? 0);
      if (next.some((h) => h === 0)) return;
      setHeights((before) => (before?.every((h, i) => h === next[i]) ? before : next));
    };
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    });
    for (const el of heads.current) if (el) observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  // The nav's reserved band (the board's navH) sets where the road starts; it changes at 744 px.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (root && width !== null)
      setNavH(Number.parseFloat(getComputedStyle(root).getPropertyValue('--nav-reserve')) || 0);
  }, [width]);

  const layout = useMemo(() => {
    if (width === null || !measure || !heights || !navH) return null;
    const { endSignName, endSignYear } = t.journey;
    return mobileLayout({
      width,
      navH,
      mode: 'rev',
      current,
      groups: groups.map((g, i) => ({ ...g, headerHeight: mobileHeaderSpan(heights[i] ?? 0) })),
      endSign: { name: endSignName, year: endSignYear, arabic: true },
      stopLabelWidth: (id) => {
        const s = data.surahs[id - 1];
        if (!s) return 0;
        return mobileStopLabelWidth({
          text: measure.name(s.name),
          arabic: measure.arabicLine(s.nameArabic),
          book: s.hasStory,
          current: id === current,
        });
      },
      signWidth: (name) =>
        name === endSignName ? endSignWidth(measure.signArabic(name)) : signWidth(measure.sign(name)),
    });
  }, [width, measure, heights, navH, current, groups, data.surahs, t.journey]);

  const { flow, breathe, past, scrollTo } = useMobileRoad({
    layout,
    resolved: progress !== null,
    rootRef,
    anchor,
    reduced,
    onView,
  });

  const card = useStopCard({ current, upNext: false });
  const { close } = card;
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
      if (
        e.key !== 'Escape' ||
        e.defaultPrevented ||
        document.querySelector('[aria-modal="true"], dialog[open]')
      )
        return;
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
      if (s) setRoving(s.id);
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
  const openSurah = card.open === null ? null : data.surahs[card.open - 1];

  return (
    <div
      ref={rootRef}
      className={styles.road}
      style={layout ? { height: layout.trackH } : undefined}
      data-past={past ? '' : undefined}
    >
      <ChapterChip
        chapters={data.chapters}
        progress={progress?.groups ?? null}
        current={group}
        onPick={pickChapter}
        t={t}
      />
      {data.chapters.map((c, i) => {
        const firstUnread = progress?.groups[i]?.firstUnread ?? null;
        const next = firstUnread === null ? null : data.surahs[firstUnread - 1];
        return (
          <MobileChapterHead
            key={c.id}
            chapter={c}
            progress={progress?.groups[i] ?? null}
            next={next ? { number: next.number, name: next.name } : null}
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
            {layout.signs.map((sign, i) => (
              <Signpost key={`${sign.name}-${sign.y}`} sign={sign} index={i} />
            ))}
            <RoadStops
              layout={layout}
              surahs={data.surahs}
              progress={progress}
              t={t.journey}
              tabbable={roving ?? current ?? layout.stops[0]?.id ?? null}
              open={card.open}
              cardId={CARD_ID}
              breathe={breathe}
              onToggle={card.toggle}
            />
            {openSurah && openStop ? (
              <StopCard
                key={openSurah.number}
                id={CARD_ID}
                surah={openSurah}
                chapterTitle={data.chapters[openStop.group]?.title ?? ''}
                current={openSurah.number === current}
                onClose={closeCard}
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
