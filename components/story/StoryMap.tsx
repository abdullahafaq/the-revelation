'use client';

import { useEffect, useRef, useState } from 'react';
import { mapBox } from '@/lib/story/hijrah-map';
import { isLongPassage } from '@/lib/story/passage';
import type { StoryClipControls, StoryScreenProps } from '@/lib/story/types';
import { useStageSize } from '@/lib/story/use-stage-size';
import { fill } from '@/lib/text/template';
import { useReducedMotion } from '@/lib/ui/motion';
import entrance from './StoryEntrance.module.css';
import styles from './StoryMap.module.css';
import { StoryMapSvg } from './StoryMapSvg';
import { StoryPassage } from './StoryPassage';
import { StoryScroll } from './StoryScroll';

interface StoryMapProps extends StoryScreenProps<'map'> {
  clip: StoryClipControls;
  /** The stop the route was last drawn to, so a move draws on from there (-1 before any). */
  drawnFrom: number;
  onDrawn(stop: number): void;
}

/** The Hijrah, a stop at a time: the old map with the route so far, and the step's words beside it. */
export function StoryMap({ part, screen, t, narrow, clip, drawnFrom, onDrawn }: StoryMapProps) {
  const inner = useRef<HTMLDivElement>(null);
  const size = useStageSize(inner);
  const reduced = useReducedMotion();
  const [drawn, setDrawn] = useState(drawnFrom);
  const { stop } = screen;
  const stops = part.screens.filter((s) => s.kind === 'map').length;

  // The route is drawn up to the last stop first, then to this one a beat later, so the line
  // travels the leg between them (board `drawn`). Reduced motion shows it complete at once.
  useEffect(() => {
    onDrawn(stop);
    const timer = window.setTimeout(() => setDrawn(stop), 60);
    return () => window.clearTimeout(timer);
  }, [stop, onDrawn]);

  const long = isLongPassage(screen.ayah);
  const box = size ? mapBox(size.width, size.height, narrow, long) : null;
  const shown = reduced ? stop : drawn;
  return (
    <StoryScroll className={styles.inner}>
      <div
        ref={inner}
        className={styles.layout}
        data-narrow={(box ? box.dir === 'column' : narrow) || undefined}
        style={box ? { paddingTop: box.padT, paddingBottom: box.padB, gap: box.gap } : undefined}
      >
        <figure className={styles.card} style={box ? { width: box.cardW } : undefined}>
          {box ? <StoryMapSvg box={box} stop={stop} shown={shown} animate={!reduced} t={t} /> : null}
          <figcaption className={styles.caption}>{t.story.routeNote}</figcaption>
        </figure>
        <article
          className={`${styles.panel} ${entrance.panel}`}
          data-long={long || undefined}
          style={box ? { width: box.panelW } : undefined}
        >
          <p className={styles.eyebrow}>
            {fill(t.story.mapKicker, { year: part.years, n: stop + 1, total: stops })}
          </p>
          <h2 className={styles.heading}>{screen.heading}</h2>
          <p className={styles.text}>{screen.text}</p>
          {screen.ayah ? <StoryPassage ayah={screen.ayah} clip={clip} t={t} /> : null}
          <p className={styles.source}>{fill(t.story.sourceLabel, { source: screen.source })}</p>
        </article>
      </div>
    </StoryScroll>
  );
}
