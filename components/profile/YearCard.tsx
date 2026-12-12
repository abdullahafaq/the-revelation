'use client';

import Link from 'next/link';
import {
  type CSSProperties,
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  clampTipX,
  type DayActivity,
  type DayDetail,
  dayDetail,
  deviceDayLog,
  earliestYear,
  heatLevel,
  mergeQfDays,
  moveFocus,
  yearGrid,
  yearTotals,
} from '@/lib/profile/heatmap';
import { useYearActivity } from '@/lib/profile/use-year-activity';
import { readerHref } from '@/lib/quran/route-params';
import { fill } from '@/lib/text/template';
import styles from './OverviewCard.module.css';
import year from './YearCard.module.css';

export interface YearCardCopy {
  yearHeading: string;
  yearAria: string;
  previousYearAria: string;
  nextYearAria: string;
  yearLine: string;
  yearLineOneDay: string;
  heatmapAria: string;
  heatmapHint: string;
  heatmapLess: string;
  heatmapMore: string;
  heatmapTipRead: string;
  heatmapTipYouRead: string;
  heatmapTipNone: string;
  heatmapTipAyahs: string;
  heatmapTipMinutes: string;
  heatmapFailed: string;
  selectedDayRead: string;
  selectedDayYouRead: string;
  selectedDayNone: string;
  selectedDayAyahs: string;
  selectedDayMinutes: string;
  selectedDaySurah: string;
  selectedDayCloseAria: string;
}

interface YearCardProps {
  copy: YearCardCopy;
  /** This device's read surahs: surah number to the time it was marked read. */
  readSurahs: Readonly<Record<number, string>>;
  ayahCounts: readonly number[];
  names: Readonly<Record<number, string>>;
  dateLocale: string;
  loadingLabel: string;
  retryLabel: string;
}

type Spot = { row: number; column: number };
type Tip = { date: string; x: number; y: number; below: boolean };

const LEVELS = [0, 1, 2, 3, 4] as const;
const LEVEL_CLASS = [year.l0, year.l1, year.l2, year.l3, year.l4];

function dateOf(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

function tipTemplate(copy: YearCardCopy, detail: DayDetail): string {
  return {
    none: copy.heatmapTipNone,
    read: copy.heatmapTipRead,
    ayahs: copy.heatmapTipAyahs,
    minutes: copy.heatmapTipMinutes,
    youRead: copy.heatmapTipYouRead,
  }[detail];
}

function detailTemplate(copy: YearCardCopy, detail: DayDetail): string {
  return {
    none: copy.selectedDayNone,
    read: copy.selectedDayRead,
    ayahs: copy.selectedDayAyahs,
    minutes: copy.selectedDayMinutes,
    youRead: copy.selectedDayYouRead,
  }[detail];
}

/**
 * Your year with the Quran (board §4): a calendar year of days, a shade of gold by ayahs read. Signed
 * in the days come from Quran ID with this device's read surahs beside them; signed out, from this
 * device alone. One tab stop: the arrow keys walk the days and Enter opens one (D-059).
 */
export function YearCard({
  copy,
  readSurahs,
  ayahCounts,
  names,
  dateLocale,
  loadingLabel,
  retryLabel,
}: YearCardProps) {
  const [now] = useState(() => new Date());
  const [shown, setShown] = useState(now.getFullYear());
  const [selected, setSelected] = useState<string | null>(null);
  const [focus, setFocus] = useState<Spot | null>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const { signedIn, days, asked, retry } = useYearActivity(shown);
  const gridRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  const device = useMemo(() => deviceDayLog(readSurahs, ayahCounts), [readSurahs, ayahCounts]);
  const log = useMemo(
    () => (days.status === 'ready' ? mergeQfDays(device, days.value) : device),
    [device, days],
  );
  const grid = useMemo(() => yearGrid(shown, now), [shown, now]);
  const first = earliestYear(now, device, asked, signedIn);
  const last = now.getFullYear();
  const totals = yearTotals(log, shown);

  // The roving tab stop: today in this year, else the year's last day.
  const home = useMemo<Spot | null>(() => {
    for (const [row, cells] of grid.rows.entries()) {
      const column = cells.findIndex((cell) => cell.today);
      if (column >= 0) return { row, column };
    }
    return moveFocus(grid, { row: 0, column: grid.weeks }, 'End');
  }, [grid]);
  const active = focus ?? home;

  // A phone shows the year's end, where today is, as the board scrolls it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-run when the year (and so the grid) changes.
  useEffect(() => {
    const box = scrollRef.current;
    const todayCell = gridRef.current?.querySelector<HTMLElement>('[data-today]');
    if (!box || box.scrollWidth <= box.clientWidth) return;
    box.scrollLeft = todayCell ? Math.max(0, todayCell.offsetLeft - box.clientWidth / 2) : box.scrollWidth;
  }, [grid, days.status]);

  // Focus follows the arrow keys only after a key moved it, never on a render of its own.
  useEffect(() => {
    if (!moved.current || !focus) return;
    moved.current = false;
    gridRef.current?.querySelector<HTMLElement>(`[data-spot="${focus.row}-${focus.column}"]`)?.focus();
  }, [focus]);

  function stepYear(to: number) {
    if (to < first || to > last) return;
    setShown(to);
    setSelected(null);
    setFocus(null);
    setTip(null);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!active) return;
    if (event.key === 'Escape') {
      setSelected(null);
      setTip(null);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const date = grid.rows[active.row]?.[active.column]?.date;
      if (date) setSelected((current) => (current === date ? null : date));
      return;
    }
    const next = moveFocus(grid, active, event.key);
    if (!next) return;
    event.preventDefault();
    moved.current = true;
    setFocus(next);
  }

  // One tooltip for the whole year, placed over (or under, for the top two rows) the day under the pointer or focus.
  function showTip(cell: HTMLElement, date: string, row: number) {
    const map = gridRef.current?.getBoundingClientRect();
    if (!map) return;
    const box = cell.getBoundingClientRect();
    const below = row <= 1;
    setTip({
      date,
      x: box.left - map.left + box.width / 2,
      y: below ? box.bottom - map.top : box.top - map.top,
      below,
    });
  }

  useLayoutEffect(() => {
    const el = tipRef.current;
    const scroller = scrollRef.current;
    const map = gridRef.current;
    if (!tip || !el || !scroller || !map) return;
    const visibleLeft = scroller.getBoundingClientRect().left - map.getBoundingClientRect().left;
    const clamped = clampTipX(tip.x, el.offsetWidth, visibleLeft, scroller.clientWidth, 4);
    el.style.setProperty('--x', `${clamped}px`);
  }, [tip]);

  const long = (iso: string) =>
    dateOf(iso).toLocaleDateString(dateLocale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  const short = (iso: string) =>
    dateOf(iso).toLocaleDateString(dateLocale, { weekday: 'short', day: 'numeric', month: 'short' });
  const numbers = (day: DayActivity | undefined) => ({
    ayahs: (day?.ayahs ?? 0).toLocaleString(dateLocale),
    min: (day?.minutes ?? 0).toLocaleString(dateLocale),
  });
  const dayLabel = (iso: string, date: string) => {
    const day = log.get(iso);
    return fill(tipTemplate(copy, dayDetail(day)), { date, ...numbers(day) });
  };

  const monthNames = Array.from({ length: 12 }, (_, month) =>
    new Date(2000, month, 1).toLocaleDateString(dateLocale, { month: 'short' }),
  );
  // 3 Jan 2000 was a Monday: the rows' labels, every other one shown as the board does.
  const weekdayNames = Array.from({ length: 7 }, (_, row) =>
    row % 2 === 0 && row < 6
      ? new Date(2000, 0, 3 + row).toLocaleDateString(dateLocale, { weekday: 'short' })
      : '',
  );

  const selectedDay = selected ? log.get(selected) : undefined;
  const loading = days.status === 'loading';

  return (
    <article className={year.card} aria-labelledby="pf-year">
      <div className={year.head}>
        <div className={year.titles}>
          <h2 id="pf-year" className={styles.heading}>
            {copy.yearHeading}
          </h2>
          {days.status === 'error' ? null : (
            <span className={year.line}>
              {loading
                ? null
                : fill(totals.days === 1 ? copy.yearLineOneDay : copy.yearLine, {
                    days: totals.days.toLocaleString(dateLocale),
                    ayahs: totals.ayahs.toLocaleString(dateLocale),
                    year: shown,
                  })}
            </span>
          )}
        </div>
        {/* biome-ignore lint/a11y/useSemanticElements: a labelled pair of year buttons, not form fields, so not a fieldset. */}
        <div role="group" aria-label={copy.yearAria} className={year.years}>
          <IconButton
            icon="left"
            label={copy.previousYearAria}
            aria-disabled={shown <= first}
            className={year.step}
            onClick={() => stepYear(shown - 1)}
          />
          <span className={year.year} aria-live="polite">
            {shown}
          </span>
          <IconButton
            icon="right"
            label={copy.nextYearAria}
            aria-disabled={shown >= last}
            className={year.step}
            onClick={() => stepYear(shown + 1)}
          />
        </div>
      </div>

      {days.status === 'error' ? (
        <div className={year.failed}>
          <span className={year.line}>{copy.heatmapFailed}</span>
          <Button variant="link" onClick={retry}>
            {retryLabel}
          </Button>
        </div>
      ) : loading ? (
        <div role="status" aria-busy="true" className={year.loading}>
          <span className="visually-hidden">{loadingLabel}</span>
          <Skeleton className={year.skeleton} />
        </div>
      ) : (
        <>
          <div ref={scrollRef} className={year.scroll} data-heat-scroll="">
            <div
              ref={gridRef}
              className={year.map}
              style={{ '--weeks': grid.weeks } as CSSProperties}
              onPointerLeave={() => setTip(null)}
            >
              <div className={year.months} aria-hidden="true">
                {grid.months.map(({ month, column }) => (
                  <span key={month} className={year.month} style={{ gridColumn: column + 2 }}>
                    {monthNames[month]}
                  </span>
                ))}
              </div>
              {/* biome-ignore lint/a11y/useSemanticElements: a table can't lay its rows out as the board's week columns; the ARIA grid gives the same rows and cells. */}
              <div
                role="grid"
                aria-label={fill(copy.heatmapAria, {
                  days: totals.days.toLocaleString(dateLocale),
                  ayahs: totals.ayahs.toLocaleString(dateLocale),
                  year: shown,
                })}
                className={year.grid}
                onKeyDown={onKeyDown}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) setTip(null);
                }}
              >
                {grid.rows.map((cells, row) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: the seven weekdays, fixed and never reordered.
                  // biome-ignore lint/a11y/useSemanticElements: an ARIA grid row (see the grid above).
                  // biome-ignore lint/a11y/useFocusableInteractive: a row is never focused; its days are, with a roving tabindex.
                  <div role="row" key={row} className={year.row}>
                    <span className={year.weekday} aria-hidden="true">
                      {weekdayNames[row]}
                    </span>
                    {cells.map((cell, column) => {
                      const week = { '--w': column } as CSSProperties;
                      if (!cell.inYear || cell.future) {
                        const blank = cell.inYear ? year.future : year.blank;
                        return <span key={cell.date} className={blank} style={week} aria-hidden="true" />;
                      }
                      const isActive = active?.row === row && active.column === column;
                      const isSelected = selected === cell.date;
                      return (
                        // biome-ignore lint/a11y/useSemanticElements: an ARIA grid cell (see the grid above).
                        // biome-ignore lint/a11y/useKeyWithClickEvents: the grid's own onKeyDown opens the focused day with Enter or Space.
                        <span
                          key={cell.date}
                          role="gridcell"
                          tabIndex={isActive ? 0 : -1}
                          aria-selected={isSelected}
                          aria-label={dayLabel(cell.date, long(cell.date))}
                          data-spot={`${row}-${column}`}
                          data-today={cell.today || undefined}
                          className={[
                            year.cell,
                            LEVEL_CLASS[heatLevel(log.get(cell.date))],
                            cell.today ? year.today : '',
                            isSelected ? year.selected : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          style={week}
                          onClick={() => {
                            setFocus({ row, column });
                            setSelected((current) => (current === cell.date ? null : cell.date));
                          }}
                          onPointerEnter={(event) => {
                            if (event.pointerType !== 'touch') showTip(event.currentTarget, cell.date, row);
                          }}
                          onFocus={(event) => {
                            // Keyboard focus only: a tap focuses too, and must not pin the tip open.
                            if (event.currentTarget.matches(':focus-visible'))
                              showTip(event.currentTarget, cell.date, row);
                          }}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
              {tip ? (
                <div
                  ref={tipRef}
                  className={year.tip}
                  data-heat-tip=""
                  data-below={tip.below || undefined}
                  aria-hidden="true"
                  style={{ '--x': `${tip.x}px`, '--y': `${tip.y}px` } as CSSProperties}
                >
                  {dayLabel(tip.date, short(tip.date))}
                </div>
              ) : null}
            </div>
          </div>
          <div className={year.foot}>
            <span className={year.hint}>{copy.heatmapHint}</span>
            <span className={year.legend} aria-hidden="true">
              {copy.heatmapLess}
              {LEVELS.map((level) => (
                <span key={level} className={[year.swatch, LEVEL_CLASS[level]].join(' ')} />
              ))}
              {copy.heatmapMore}
            </span>
          </div>
        </>
      )}

      <div aria-live="polite">
        {selected ? (
          <div className={year.detail}>
            <div className={year.detailBody}>
              <span className={year.detailTitle}>{short(selected)}</span>
              <span className={year.detailLine}>
                {fill(detailTemplate(copy, dayDetail(selectedDay)), numbers(selectedDay))}
              </span>
              <span className={year.detailGap} />
              {(selectedDay?.surahs ?? []).map((surah) => (
                <Link key={surah} href={readerHref(surah)} className={year.surah}>
                  {fill(copy.selectedDaySurah, { surah: names[surah] ?? '' })}
                </Link>
              ))}
            </div>
            <IconButton
              icon="close"
              label={copy.selectedDayCloseAria}
              className={year.close}
              onClick={() => setSelected(null)}
            />
          </div>
        ) : null}
      </div>
    </article>
  );
}
