import { type CSSProperties, useId } from 'react';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { JourneyMode } from '@/lib/journey/layout-types';
import type { RoadStop } from '@/lib/profile/overview';
import type { RoadSign } from '@/lib/profile/road-order';
import { PROFILE_ROAD_D, signPosition, stopPositions } from '@/lib/profile/road-shape';
import styles from './OverviewCard.module.css';
import road from './ProfileRoad.module.css';

interface RoadOrderControl {
  value: JourneyMode;
  onChange: (mode: JourneyMode) => void;
  label: string;
  revelationLabel: string;
  revelationShortLabel: string;
  mushafLabel: string;
}

interface ProfileRoadProps {
  eyebrow: string;
  heading: string;
  nextLine: string;
  order: RoadOrderControl;
  /** The Read-next button; null once the road is complete. */
  read: { label: string; href: string } | null;
  journey: { label: string; href: string };
  stops: readonly (RoadStop & { name: string })[];
  signs: readonly RoadSign[];
  narrow: boolean;
}

// The road is drawn in the board's 1000 x 150 box; the lit part ends just past the current stop.
const LIT_START = -40;
const LIT_ALL = 1100;
const LIT_PAST = 40;
const BOX_H = 150;

/** "Your road" (board §2): where the next stop is, and the road around it, drawn for show. */
export function ProfileRoad({
  eyebrow,
  heading,
  nextLine,
  order,
  read,
  journey,
  stops,
  signs,
  narrow,
}: ProfileRoadProps) {
  const positions = stopPositions(stops.length, narrow);
  const currentAt = stops.findIndex((stop) => stop.current);
  const litEnd = currentAt >= 0 ? (positions[currentAt]?.left ?? 0) * 10 + LIT_PAST : LIT_ALL;
  const lit = `${useId()}-lit`;
  const at = (position: { left: number; top: number } | undefined): CSSProperties => ({
    left: `${(position?.left ?? 0).toFixed(2)}%`,
    top: `${(position?.top ?? 0).toFixed(2)}%`,
  });

  return (
    <article className={road.card} aria-labelledby="pf-road">
      <div className={road.header}>
        <span className={styles.eyebrow}>{eyebrow}</span>
        <SegmentedControl
          label={order.label}
          size="row"
          value={order.value}
          onChange={(next) => {
            if (next === 'rev' || next === 'juz') order.onChange(next);
          }}
          options={[
            { value: 'rev', label: order.revelationLabel, shortLabel: order.revelationShortLabel },
            { value: 'juz', label: order.mushafLabel },
          ]}
        />
      </div>
      <div className={road.top}>
        <div className={road.text}>
          <h2 id="pf-road" className={road.title}>
            {heading}
          </h2>
          <p className={road.next}>{nextLine}</p>
        </div>
        <div className={road.actions}>
          {read ? <Button href={read.href}>{read.label}</Button> : null}
          <Button variant="link" href={journey.href}>
            {journey.label}
          </Button>
        </div>
      </div>
      <div className={road.box} aria-hidden="true">
        <svg aria-hidden="true" viewBox={`0 0 1000 ${BOX_H}`} preserveAspectRatio="none" className={road.svg}>
          <defs>
            <clipPath id={lit}>
              <rect x={LIT_START} y="0" width={litEnd - LIT_START} height={BOX_H} />
            </clipPath>
          </defs>
          <path d={PROFILE_ROAD_D} className={road.bed} vectorEffect="non-scaling-stroke" />
          <path d={PROFILE_ROAD_D} className={road.edge} vectorEffect="non-scaling-stroke" />
          <path d={PROFILE_ROAD_D} className={road.sand} vectorEffect="non-scaling-stroke" />
          <path
            d={PROFILE_ROAD_D}
            className={road.lit}
            vectorEffect="non-scaling-stroke"
            clipPath={`url(#${lit})`}
          />
          <path d={PROFILE_ROAD_D} className={road.track} vectorEffect="non-scaling-stroke" />
        </svg>
        {signs.map((sign) => (
          <span
            key={sign.index}
            className={road.spot}
            style={at(signPosition(stops.length, narrow, sign.index))}
          >
            <span className={road.post} />
            <span className={road.sign}>{sign.text}</span>
          </span>
        ))}
        {stops.map((stop, index) => {
          return (
            <span
              key={stop.surah}
              className={[road.spot, stop.current ? road.spotCurrent : ''].filter(Boolean).join(' ')}
              style={at(positions[index])}
            >
              {stop.current ? <span className={road.glow} /> : null}
              <span
                className={[road.stop, stop.current ? road.current : stop.read ? road.read : '']
                  .filter(Boolean)
                  .join(' ')}
              >
                {stop.read && !stop.current ? (
                  <svg aria-hidden="true" viewBox="0 0 24 24" className={road.check}>
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                ) : (
                  stop.surah
                )}
              </span>
              {stop.name ? (
                <span className={[road.name, stop.current ? road.nameCurrent : ''].filter(Boolean).join(' ')}>
                  {stop.name}
                </span>
              ) : null}
            </span>
          );
        })}
      </div>
    </article>
  );
}
