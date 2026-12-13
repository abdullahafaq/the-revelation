'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { AaPanel } from '@/components/reader/AaPanel';
import { Icon, type IconName } from '@/components/ui/Icon';
import type { ReaderPrefs } from '@/lib/progress/types';
import type { ReaderCopy } from '@/lib/reader/types';
import { errorText } from '@/lib/recite/error-text';
import { formatElapsed } from '@/lib/recite/summary';
import type { ReciteErrorKind } from '@/lib/recite/types';
import { fill } from '@/lib/text/template';
import styles from './RecitationBar.module.css';

/** The reader's display copy, so the Aa panel here is the Quran page's own. */
export interface DisplayCopy {
  surah: ReaderCopy['surah'];
  close: string;
}

export interface BarTool {
  id: string;
  icon: IconName;
  label: string;
  /** Set on a tool that is on or off; left out for one that just acts. */
  pressed?: boolean;
  onClick(): void;
}

interface RecitationBarProps {
  title: string;
  copy: Record<string, string>;
  displayCopy: DisplayCopy;
  prefs: ReaderPrefs;
  previewWord: string;
  onPrefs(patch: Partial<ReaderPrefs>): void;
  tools?: readonly BarTool[];
  progress?: ReactNode;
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

/** The floating bar under a recitation: progress above, then display, tools, Pause / Continue and Stop. */
export function RecitationBar({
  title,
  copy,
  displayCopy,
  prefs,
  previewWord,
  onPrefs,
  tools = [],
  progress,
  elapsedSeconds,
  paused,
  error,
  pausedNote = copy.pausedBody ?? null,
  onPause,
  onContinue,
  onStop,
}: RecitationBarProps) {
  const [aaOpen, setAaOpen] = useState(false);
  const time = formatElapsed(elapsedSeconds);

  // Escape with the Aa panel open closes only the panel: caught first, so the session's own Escape
  // (stop reciting) never sees it.
  useEffect(() => {
    if (!aaOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      event.preventDefault();
      setAaOpen(false);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [aaOpen]);

  return (
    <>
      <div className={styles.dock}>
        {paused && (error || pausedNote) ? (
          <p className={styles.paused} role={error ? 'alert' : 'status'}>
            <strong>{copy.pausedTitle}.</strong> {error ? errorText(error, copy).body : pausedNote}
          </p>
        ) : null}
        <div className={styles.bar} data-paused={paused || undefined}>
          <div className={styles.progress}>
            {progress}
            <span
              role="timer"
              className={styles.time}
              aria-label={fill(copy.capsuleElapsedAria ?? '', { time })}
            >
              {time}
            </span>
          </div>
          <div className={styles.row} role="toolbar" aria-label={title}>
            <button
              type="button"
              className={styles.tool}
              data-on={aaOpen || undefined}
              aria-label={displayCopy.surah.readingSettingsAria}
              aria-expanded={aaOpen}
              onClick={() => setAaOpen((open) => !open)}
            >
              <Icon name="aa" size={18} />
            </button>
            {tools.map((tool) => (
              <button
                key={tool.id}
                type="button"
                className={styles.tool}
                data-on={tool.pressed || undefined}
                aria-pressed={tool.pressed}
                aria-label={tool.label}
                onClick={tool.onClick}
              >
                <Icon name={tool.icon} size={18} />
                <span className={styles.label}>{tool.label}</span>
              </button>
            ))}
            <span className={styles.gap} />
            {/* One button that changes its job, so keyboard focus stays on it through pause and continue. */}
            <button
              type="button"
              className={styles.pause}
              data-paused={paused || undefined}
              aria-label={paused ? copy.continueAria : copy.capsulePause}
              onClick={paused ? onContinue : onPause}
            >
              <Icon name={paused ? 'play' : 'pause'} size={16} />
              <span className={styles.pauseLabel}>{paused ? copy.pausedContinue : copy.capsulePause}</span>
            </button>
            <button type="button" className={styles.stop} onClick={onStop}>
              {copy.capsuleStop}
            </button>
          </div>
        </div>
      </div>

      {aaOpen ? (
        <AaPanel
          t={displayCopy.surah}
          prefs={prefs}
          previewWord={previewWord}
          hideMode
          className={styles.aa}
          closeLabel={displayCopy.close}
          onChange={onPrefs}
          onClose={() => setAaOpen(false)}
        />
      ) : null}
    </>
  );
}
