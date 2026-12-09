import { useId } from 'react';
import { HIJRAH_MAP, type MapBox, mapView } from '@/lib/story/hijrah-map';
import type { StoryCopy } from '@/lib/story/types';
import { fill } from '@/lib/text/template';
import styles from './StoryMapSvg.module.css';

interface StoryMapSvgProps {
  box: Pick<MapBox, 'cardW' | 'svgH'>;
  /** The map step (0-3) the reader is on. */
  stop: number;
  /** The stop the route has been drawn to; -1 before it starts. */
  shown: number;
  /** False under reduced motion: no route transition, no glow, no pulse. */
  animate: boolean;
  t: StoryCopy;
}

const STOP_LABELS = ['mapLabelLeaving', 'mapLabelCave', 'mapLabelCoast', 'mapLabelQuba'] as const;

/** The old map of the Hijaz, drawn from the measured card; every width and size scales with the viewBox. */
export function StoryMapSvg({ box, stop, shown, animate, t }: StoryMapSvgProps) {
  const glowId = `story-map-glow-${useId().replace(/\W/g, '')}`;
  const view = mapView(box, stop, shown);
  const { routeD, coastD, sea, grid, len, places } = HIJRAH_MAP;
  const k = view.scale;
  const [glowX, glowY] = view.glow;
  const [seaX, seaY] = [view.seaLabel.x, view.seaLabel.y];
  const label = t.story[STOP_LABELS[stop] ?? STOP_LABELS[0]];
  const f = (v: number) => v.toFixed(2);
  const dash = `${f(2 * k)} ${f(5 * k)}`;
  const text = (key: 'mk' | 'md' | 'th' | 'qb') => view.labels[key];
  const pin = (at: readonly [number, number], r: number, className: string | undefined) => (
    <circle className={className} cx={at[0]} cy={at[1]} r={f(r * k)} strokeWidth={f(1.5 * k)} />
  );
  const placeText = (
    key: 'mk' | 'md' | 'th' | 'qb',
    className: string | undefined,
    size: number,
    name: string,
  ) => (
    <text
      className={className}
      x={text(key).x}
      y={text(key).y}
      textAnchor={text(key).anchor}
      fontSize={f(size * k)}
      strokeWidth={f(3.2 * k)}
    >
      {name}
    </text>
  );

  return (
    <svg
      className={styles.svg}
      role="img"
      aria-label={fill(t.story.mapAria, { label })}
      viewBox={view.viewBox}
      width={box.cardW}
      height={box.svgH}
    >
      <defs>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" className={styles.glowCore} />
          <stop offset="45%" className={styles.glowMid} />
          <stop offset="100%" className={styles.glowEdge} />
        </radialGradient>
      </defs>
      <path className={styles.grid} d={grid} strokeWidth={f(k)} />
      <path className={styles.sea} d={sea} />
      <path className={styles.waveFar} d={view.waves[1]} strokeWidth={f(k)} strokeDasharray={dash} />
      <path className={styles.waveNear} d={view.waves[0]} strokeWidth={f(k)} />
      <path className={styles.coast} d={coastD} strokeWidth={f(1.5 * k)} />
      <path className={styles.hatch} d={view.hatch} strokeWidth={f(k)} />
      <rect
        className={styles.frame}
        x={view.frame.x}
        y={view.frame.y}
        width={view.frame.w}
        height={view.frame.h}
        strokeWidth={f(k)}
      />
      <text
        className={styles.seaLabel}
        x={seaX}
        y={seaY}
        transform={`rotate(${view.seaLabel.rotate} ${seaX.toFixed(1)} ${seaY.toFixed(1)})`}
        fontSize={f(14 * k)}
      >
        {t.story.mapPlaceRedSea}
      </text>
      <path className={styles.plan} d={routeD} strokeWidth={f(1.5 * k)} strokeDasharray={dash} />
      <path
        className={`${styles.route} ${animate ? styles.routeMoves : ''}`}
        d={routeD}
        strokeWidth={f(3.2 * k)}
        style={{
          strokeDasharray: `${len.toFixed(1)} ${len.toFixed(1)}`,
          strokeDashoffset: view.dashOffset.toFixed(1),
        }}
      />
      <g className={animate ? styles.glow : undefined}>
        <circle
          className={animate ? styles.pulse : undefined}
          cx={glowX}
          cy={glowY}
          r={f(20 * k)}
          fill={`url(#${glowId})`}
        />
      </g>
      {pin(places.mk, 5, styles.city)}
      {pin(places.md, 5, styles.city)}
      {pin(places.th, 3.5, styles.stop)}
      {pin(places.qb, 3.5, styles.stop)}
      <circle className={styles.here} cx={glowX} cy={glowY} r={f(3 * k)} />
      {placeText('mk', styles.cityName, 16, t.story.mapPlaceMakkah)}
      {placeText('md', styles.cityName, 16, t.story.mapPlaceMadinah)}
      {placeText('th', styles.stopName, 13, t.story.mapPlaceThawr)}
      {placeText('qb', styles.stopName, 13, t.story.mapPlaceQuba)}
      <path className={styles.scaleBar} d={view.scaleBar.d} strokeWidth={f(k)} />
      <text className={styles.note} x={view.scaleBar.lx} y={view.scaleBar.ly} fontSize={f(11 * k)}>
        {t.story.mapScale}
      </text>
      <path className={styles.north} d={view.north.d} />
      <text
        className={`${styles.note} ${styles.northLabel}`}
        x={view.north.lx}
        y={view.north.ly}
        fontSize={f(11 * k)}
      >
        {t.story.mapNorth}
      </text>
    </svg>
  );
}
