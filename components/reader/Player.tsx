'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { Reciter } from '@/lib/qf/types';
import type { ReaderCopy } from '@/lib/reader/types';
import type { RecitationState, Repeat } from '@/lib/reader/use-recitation';
import { fill } from '@/lib/text/template';
import styles from './Player.module.css';

interface PlayerProps {
  t: ReaderCopy['surah'];
  surahName: string;
  state: RecitationState;
  verseKey: string | null;
  progress: number;
  speed: number;
  repeat: Repeat;
  reciters: Reciter[];
  reciterId: number;
  onToggle(): void;
  onStep(dir: 1 | -1): void;
  onSpeed(): void;
  onRepeat(): void;
  onStop(): void;
  onReciter(id: number): void;
}

/** The ring around the mini player: 2πr for r = 25 (board miniDash). */
const RING = 157.1;

/**
 * Board §5: hidden until something plays, then a bar along the bottom. Scrolling down while it
 * plays tucks it into a small disc; scrolling up brings the bar back.
 */
export function Player(props: PlayerProps) {
  const { t, state, verseKey } = props;
  const playing = state === 'playing' || state === 'loading';
  const [mini, setMini] = useState(false);

  // Only the reader's own scrolling tucks the bar away, never the page following the recitation.
  useEffect(() => {
    let touchY = 0;
    const toward = (dy: number) => {
      if (dy > 8 && playing) setMini(true);
      else if (dy < -8) setMini(false);
    };
    const onWheel = (event: WheelEvent) => toward(event.deltaY);
    const onTouchStart = (event: TouchEvent) => {
      touchY = event.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (event: TouchEvent) => {
      const y = event.touches[0]?.clientY ?? touchY;
      toward(touchY - y);
      touchY = y;
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [playing]);

  if (state === 'off' || !verseKey) return null;
  const pct = Math.round(props.progress * 1000) / 10;
  const toggleIcon = playing ? 'pause' : 'play';

  if (mini) {
    return (
      <button
        type="button"
        className={styles.mini}
        onClick={() => setMini(false)}
        aria-label={fill(playing ? t.playerMiniPlayingAria : t.playerMiniPausedAria, { key: verseKey })}
      >
        <svg aria-hidden="true" viewBox="0 0 56 56" className={styles.ring}>
          <circle cx="28" cy="28" r="25" className={styles.track} />
          <circle
            cx="28"
            cy="28"
            r="25"
            className={styles.fill}
            strokeDasharray={`${((pct / 100) * RING).toFixed(1)} ${RING}`}
          />
        </svg>
        <Icon name={toggleIcon} size={16} className={playing ? undefined : styles.nudge} />
      </button>
    );
  }

  const reciter = props.reciters.find((r) => r.id === props.reciterId);
  const repeatLabel = props.repeat === 'verse' ? t.playerRepeatVerse : t.playerRepeatOff;
  return (
    <section className={styles.player} aria-label={t.playerAria}>
      <div className={styles.progress} style={{ width: `${pct}%` }} aria-hidden="true" />
      <div className={styles.inner}>
        <div className={styles.controls}>
          <button
            type="button"
            className={styles.tool}
            onClick={() => props.onStep(-1)}
            aria-label={t.playerPreviousVerseAria}
          >
            <Icon name="left" size={16} />
          </button>
          <button
            type="button"
            className={styles.disc}
            onClick={props.onToggle}
            aria-label={playing ? t.playerPauseAria : t.playerPlayAria}
            aria-busy={state === 'loading' || undefined}
          >
            <Icon name={toggleIcon} size={15} className={playing ? undefined : styles.nudge} />
          </button>
          <button
            type="button"
            className={styles.tool}
            onClick={() => props.onStep(1)}
            aria-label={t.playerNextVerseAria}
          >
            <Icon name="right" size={16} />
          </button>
        </div>
        <div className={styles.now}>
          <span className={styles.nowLine}>
            {fill(t.playerNow, { surah: props.surahName, key: verseKey })}
          </span>
          <label className={styles.reciter}>
            <span className={styles.reciterName}>{reciter?.name}</span>
            <Icon name="down" size={11} />
            <select
              aria-label={t.playerReciterAria}
              value={props.reciterId}
              onChange={(e) => props.onReciter(Number(e.target.value))}
            >
              {props.reciters.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className={styles.extras}>
          <button
            type="button"
            className={`${styles.tool} ${styles.text}`}
            onClick={props.onSpeed}
            aria-label={fill(t.playerSpeedAria, { speed: props.speed })}
          >
            {fill(t.playerSpeedLabel, { speed: props.speed })}
          </button>
          <button
            type="button"
            className={`${styles.tool} ${styles.text} ${styles.wide}`}
            data-on={props.repeat === 'verse' || undefined}
            onClick={props.onRepeat}
            aria-label={fill(t.playerRepeatAria, { mode: repeatLabel })}
          >
            <Icon name="repeat" size={16} />
            {repeatLabel}
          </button>
          <button type="button" className={styles.tool} onClick={props.onStop} aria-label={t.playerStopAria}>
            <Icon name="close" size={14} />
          </button>
        </div>
      </div>
    </section>
  );
}
