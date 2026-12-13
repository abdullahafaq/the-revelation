'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';
import type { ReaderPrefs } from '@/lib/progress/types';
import type { ReaderCopy } from '@/lib/reader/types';
import { errorText } from '@/lib/recite/error-text';
import { formatElapsed } from '@/lib/recite/summary';
import type { ReciteErrorKind } from '@/lib/recite/types';
import { fill } from '@/lib/text/template';
import styles from './RecitationBar.module.css';
import { RecitationCustomise, type Switch } from './RecitationCustomise';

/** The reader's display copy, for the names of its themes. */
export interface DisplayCopy {
  surah: ReaderCopy['surah'];
  close: string;
}

interface RecitationBarProps {
  title: string;
  copy: Record<string, string>;
  displayCopy: DisplayCopy;
  prefs: ReaderPrefs;
  onPrefs(patch: Partial<ReaderPrefs>): void;
  /** The one tool this screen adds before Pause (Peek, Hear it). */
  tool?: { icon: IconName; label: string; onClick(): void } | null;
  /** Rows Customise has beside the display settings. */
  switches?: readonly Switch[];
  /** The ayah being recited, counted from 1. */
  place: { n: number; total: number };
  elapsedSeconds: number;
  paused: boolean;
  /** Why the microphone didn't come back, if Continue was tried. */
  error: ReciteErrorKind | null;
  /** Replaces the paused line; null shows none, where the screen already says what to do. */
  pausedNote?: string | null;
  onPause(): void;
  onContinue(): void;
  onStop(): void;
}

/**
 * The floating bar under a recitation, built like Ambient's: the place above it and along its top edge, then
 * one tool, Pause or Continue, Finish and Customise. Everything else is in the Customise sheet.
 */
export function RecitationBar({
  title,
  copy,
  displayCopy,
  prefs,
  onPrefs,
  tool = null,
  switches = [],
  place,
  elapsedSeconds,
  paused,
  error,
  pausedNote = copy.pausedBody ?? null,
  onPause,
  onContinue,
  onStop,
}: RecitationBarProps) {
  const [customising, setCustomising] = useState(false);
  const customiseId = useId();
  const panel = useRef<HTMLElement>(null);
  const time = formatElapsed(elapsedSeconds);
  const position = fill(copy.barPlace ?? '', place);

  useEffect(() => {
    if (!customising) return;
    // Escape closes the sheet alone: caught first, so the session's own Escape (finish) never sees it.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      event.preventDefault();
      setCustomising(false);
    };
    const onPress = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (panel.current?.contains(target) || target?.closest(`[aria-controls="${customiseId}"]`)) return;
      setCustomising(false);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    window.addEventListener('pointerdown', onPress);
    return () => {
      window.removeEventListener('keydown', onKey, { capture: true });
      window.removeEventListener('pointerdown', onPress);
    };
  }, [customising, customiseId]);

  return (
    <>
      <div className={styles.dock}>
        {paused && (error || pausedNote) ? (
          <p className={styles.note} role={error ? 'alert' : 'status'}>
            {error ? errorText(error, copy).body : pausedNote}
          </p>
        ) : null}
        <p className={styles.position}>
          {paused && pausedNote ? `${copy.barPaused} · ` : null}
          {position} ·{' '}
          <span role="timer" aria-label={fill(copy.capsuleElapsedAria ?? '', { time })}>
            {time}
          </span>
        </p>
        <div className={styles.bar} role="toolbar" aria-label={title}>
          <div
            role="progressbar"
            aria-label={copy.barProgressAria}
            aria-valuemin={1}
            aria-valuemax={place.total}
            aria-valuenow={place.n}
            aria-valuetext={position}
            className={styles.progress}
          >
            <div className={styles.reached} style={{ transform: `scaleX(${place.n / place.total})` }} />
          </div>
          {tool ? (
            <button type="button" className={styles.tool} aria-label={tool.label} onClick={tool.onClick}>
              <Icon name={tool.icon} size={17} />
              <span className={styles.word}>{tool.label}</span>
            </button>
          ) : null}
          {/* One button that changes its job, so keyboard focus stays on it through pause and continue. */}
          <button
            type="button"
            className={styles.play}
            aria-label={paused ? copy.continueAria : copy.capsulePause}
            onClick={paused ? onContinue : onPause}
          >
            <Icon name={paused ? 'play' : 'pause'} size={20} />
          </button>
          <button type="button" className={styles.tool} aria-label={copy.barFinish} onClick={onStop}>
            <Icon name="stop" size={17} />
            <span className={styles.word}>{copy.barFinish}</span>
          </button>
          <span className={styles.divider} aria-hidden="true" />
          <button
            type="button"
            className={styles.tool}
            aria-label={copy.barCustomise}
            aria-expanded={customising}
            aria-controls={customiseId}
            onClick={() => setCustomising((open) => !open)}
          >
            <Icon name="sliders" size={17} />
            <span className={styles.word}>{copy.barCustomise}</span>
          </button>
        </div>
      </div>

      {customising ? (
        <RecitationCustomise
          id={customiseId}
          copy={copy}
          displayCopy={displayCopy}
          prefs={prefs}
          onPrefs={onPrefs}
          switches={switches}
          panelRef={panel}
          onClose={() => setCustomising(false)}
        />
      ) : null}
    </>
  );
}
