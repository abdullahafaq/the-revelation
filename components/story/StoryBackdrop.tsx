'use client';

import { type CSSProperties, useCallback, useEffect, useState } from 'react';
import { paintingParts } from '@/lib/story/navigate';
import type { StoryPartView, StoryScreen } from '@/lib/story/types';
import styles from './StoryBackdrop.module.css';

interface StoryBackdropProps {
  parts: readonly StoryPartView[];
  /** The part on screen, 1-based. */
  part: number;
  kind: StoryScreen['kind'];
  /** False until the URL's place is applied, so a deep link never fetches part 1's painting first. */
  placed: boolean;
}

// Each painting's framing comes from content/story/stage.json; CSS picks one by width and screen.
const framing = ({ stage }: StoryPartView): CSSProperties =>
  ({
    '--frame-pos': stage.pos,
    '--frame-step-pos': stage.stepPos,
    '--frame-step-scale': stage.stepScale,
    '--frame-mobile-pos': stage.mobilePos,
  }) as CSSProperties;

/**
 * The part's painting behind every screen, cross-fading between parts and zooming slowly, under a
 * dim, a vignette, a side shade and two scrims set by the kind of screen. Only the part on screen and the next one
 * are requested (D-041); a painting once requested is kept, so going back cross-fades too.
 */
export function StoryBackdrop({ parts, part, kind, placed }: StoryBackdropProps) {
  const [requested, setRequested] = useState<readonly number[]>([]);
  const [loaded, setLoaded] = useState<readonly number[]>([]);

  const markLoaded = useCallback((n: number) => {
    setLoaded((before) => (before.includes(n) ? before : [...before, n]));
  }, []);

  useEffect(() => {
    if (!placed) return;
    const wanted = paintingParts(part, parts.length);
    setRequested((before) => {
      const more = wanted.filter((n) => !before.includes(n));
      return more.length ? [...before, ...more] : before;
    });
  }, [placed, part, parts.length]);

  return (
    <div className={styles.backdrop} data-kind={kind} aria-hidden="true">
      {parts.map((p) =>
        requested.includes(p.part) ? (
          <div
            key={p.part}
            className={
              p.part === part && loaded.includes(p.part) ? `${styles.layer} ${styles.on}` : styles.layer
            }
            style={framing(p)}
          >
            <picture>
              {p.scene.portrait ? <source media="(max-width: 743px)" srcSet={p.scene.portrait} /> : null}
              <img
                alt=""
                decoding="async"
                fetchPriority={p.part === part ? 'high' : 'low'}
                className={styles.painting}
                onLoad={() => markLoaded(p.part)}
                // WebKit fetches an img's src the moment it's set, and React sets props before the
                // img is inside its <picture>, so a React src would also download the landscape file
                // on a phone (2d4e02d). A cached painting can finish before onLoad is attached; mark
                // it only once, since this callback is new on every render.
                ref={(img) => {
                  if (!img) return;
                  if (!img.hasAttribute('src')) img.src = p.scene.src;
                  if (img.complete && img.naturalWidth > 0 && !loaded.includes(p.part)) markLoaded(p.part);
                }}
              />
            </picture>
          </div>
        ) : null,
      )}
      <div className={styles.dim} />
      <div className={styles.vignette} />
      <div className={styles.shade} />
      <div className={styles.scrimTop} />
      <div className={styles.scrimBottom} />
    </div>
  );
}
