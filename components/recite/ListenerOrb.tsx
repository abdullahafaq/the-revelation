'use client';

import type { CSSProperties } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useListener } from '@/lib/recite/use-recitation-session';
import { fill } from '@/lib/text/template';
import styles from './ListenerOrb.module.css';

const RING_RADIUS = 68;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** "31 of 68 MB" while it downloads, then "Getting ready". The same words on every page that listens. */
export function useLoadLabel(copy: Record<string, string>): string {
  const { view } = useListener();
  return view.kind === 'download'
    ? fill(copy.loadingDownload ?? '', { mb: view.mb, total: view.totalMb })
    : (copy.loadingReady ?? '');
}

/** "First use downloads 68 MB, once", until the listener is saved on this device. */
export function DownloadNotice({
  copy,
  className,
  otherwise = '\u00a0',
}: {
  copy: Record<string, string>;
  className?: string;
  /** Said instead once there is nothing to download. */
  otherwise?: string | undefined;
}) {
  const { saved, status, tier } = useListener();
  const label = useLoadLabel(copy);
  // The line keeps its height while the answer is looked up, so nothing below it moves.
  const text =
    status === 'loading'
      ? label
      : saved === false && status === 'idle'
        ? fill(copy.downloadNotice ?? '', {
            size: (tier === 'lite' ? copy.sizeLite : copy.sizeFull) ?? '',
          })
        : otherwise;
  return <p className={className}>{text}</p>;
}

interface ListenerOrbProps {
  copy: Record<string, string>;
  state: 'idle' | 'loading' | 'listening' | 'paused';
  /** 0 to 1. */
  level?: number;
  label: string;
  onClick(): void;
  onWarm?(): void;
}

/** The gold microphone: start, download ring, listening and paused, all in one unmoving place. */
export function ListenerOrb({ copy, state, level = 0, label, onClick, onWarm }: ListenerOrbProps) {
  const { view } = useListener();
  const loading = state === 'loading';
  const downloading = loading && view.kind === 'download';
  const fraction = view.kind === 'download' ? view.fraction : 1;

  return (
    <div className={styles.wrap}>
      <button
        type="button"
        className={styles.orb}
        data-state={state}
        disabled={loading}
        style={{ '--voice-scale': 1 + level * 0.24 } as CSSProperties}
        onClick={onClick}
        onPointerEnter={onWarm}
        onFocus={onWarm}
        aria-label={label}
      >
        {loading ? null : <span className={styles.ring} aria-hidden="true" />}
        <Icon name={state === 'paused' ? 'play' : 'mic'} size={44} />
      </button>
      {loading ? (
        <svg
          className={styles.progress}
          viewBox="0 0 152 152"
          role="progressbar"
          aria-label={copy.loadingProgressAria}
          aria-valuemin={0}
          aria-valuemax={100}
          // Getting ready has no honest percentage, so it announces none.
          aria-valuenow={downloading ? Math.round(fraction * 100) : undefined}
          data-busy={downloading ? undefined : true}
        >
          <circle className={styles.track} cx="76" cy="76" r={RING_RADIUS} />
          <circle
            className={styles.arc}
            cx="76"
            cy="76"
            r={RING_RADIUS}
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={RING_CIRCUMFERENCE * (1 - (downloading ? fraction : 0.25))}
          />
        </svg>
      ) : null}
    </div>
  );
}
