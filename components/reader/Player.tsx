'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { Reciter } from '@/lib/qf/types';
import { formatLoopStatus, LOOP_REPEATS, type LoopConfig, type LoopRepeat } from '@/lib/reader/loop';
import type { ReaderCopy } from '@/lib/reader/types';
import type { RecitationState, Repeat } from '@/lib/reader/use-recitation';
import { fill } from '@/lib/text/template';
import styles from './Player.module.css';

interface PlayerProps {
  t: ReaderCopy['surah'];
  surahNumber: number;
  surahName: string;
  versesCount: number;
  state: RecitationState;
  verseKey: string | null;
  progress: number;
  speed: number;
  repeat: Repeat;
  loop: LoopConfig | null;
  reciters: Reciter[];
  reciterId: number;
  onToggle(): void;
  onStep(dir: 1 | -1): void;
  onSpeed(): void;
  onRepeat(): void;
  onStartLoop(startAyah: number, endAyah: number, repeat: LoopRepeat): void;
  onClearLoop(): void;
  onStop(): void;
  onReciter(id: number): void;
}

/** The ring around the mini player: 2πr for r = 25 (board miniDash). */
const RING = 157.1;

/**
 * Board §5: hidden until something plays, then a bar along the bottom. Scrolling down while it
 * plays tucks it into a small disc that still plays and pauses; its arrow, or scrolling up, brings
 * the bar back.
 */
export function Player(props: PlayerProps) {
  const { t, state, verseKey } = props;
  const playing = state === 'playing' || state === 'loading';
  const [mini, setMini] = useState(false);
  const disc = useRef<HTMLButtonElement>(null);
  const focusDisc = useRef(false);
  const [loopOpen, setLoopOpen] = useState(false);
  const currentAyah = Number(verseKey?.split(':')[1]) || 1;
  const [fromAyah, setFromAyah] = useState(currentAyah);
  const [toAyah, setToAyah] = useState(currentAyah);
  const [loopRepeat, setLoopRepeat] = useState<LoopRepeat>(3);

  function toggleLoopPanel() {
    setLoopOpen((open) => {
      if (!open) {
        setFromAyah(props.loop?.startAyah ?? currentAyah);
        setToAyah(props.loop?.endAyah ?? currentAyah);
        setLoopRepeat(props.loop?.repeat ?? 3);
      }
      return !open;
    });
  }

  function openFull() {
    focusDisc.current = true;
    setMini(false);
  }

  // The arrow leaves the page with the mini player, so focus moves on to the bar it opened.
  useEffect(() => {
    if (mini || !focusDisc.current) return;
    focusDisc.current = false;
    disc.current?.focus({ preventScroll: true });
  }, [mini]);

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
      // biome-ignore lint/a11y/useSemanticElements: two buttons, not a form's fieldset.
      <div role="group" className={styles.mini} aria-label={t.playerAria}>
        <button
          type="button"
          className={styles.miniToggle}
          onClick={props.onToggle}
          aria-label={fill(playing ? t.playerMiniPauseAria : t.playerMiniPlayAria, { key: verseKey })}
          aria-busy={state === 'loading' || undefined}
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
        <button
          type="button"
          className={styles.miniOpen}
          onClick={openFull}
          aria-label={t.playerMiniOpenAria}
        >
          <Icon name="up" size={16} />
        </button>
      </div>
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
            ref={disc}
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
            {props.loop
              ? formatLoopStatus(props.loop, props.surahNumber, {
                  finite: t.playerLoopStatus,
                  infinite: t.playerLoopStatusInf,
                })
              : fill(t.playerNow, { surah: props.surahName, key: verseKey })}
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
            className={`${styles.tool} ${styles.text}`}
            data-on={Boolean(props.loop) || undefined}
            aria-expanded={loopOpen}
            aria-label={t.playerLoopAria}
            onClick={toggleLoopPanel}
          >
            <Icon name="repeat" size={15} />
            <span className={styles.loopLabel}>{t.playerLoopLabel}</span>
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
      {loopOpen ? (
        <div className={styles.loopPanel} role="dialog" aria-label={t.playerLoopTitle}>
          <div className={styles.loopRow}>
            <label className={styles.loopField}>
              <span>{t.playerLoopFrom}</span>
              <input
                type="number"
                min={1}
                max={props.versesCount}
                value={fromAyah}
                onChange={(e) => {
                  const n = Math.max(1, Math.min(props.versesCount, Number(e.target.value) || 1));
                  setFromAyah(n);
                  if (n > toAyah) setToAyah(n);
                }}
              />
            </label>
            <label className={styles.loopField}>
              <span>{t.playerLoopTo}</span>
              <input
                type="number"
                min={fromAyah}
                max={props.versesCount}
                value={toAyah}
                onChange={(e) => {
                  const n = Math.max(
                    fromAyah,
                    Math.min(props.versesCount, Number(e.target.value) || fromAyah),
                  );
                  setToAyah(n);
                }}
              />
            </label>
          </div>
          <fieldset className={styles.loopRepeats} aria-label={t.playerLoopRepeat}>
            {LOOP_REPEATS.map((rep) => (
              <button
                key={String(rep)}
                type="button"
                className={styles.loopChip}
                aria-pressed={loopRepeat === rep}
                onClick={() => setLoopRepeat(rep)}
              >
                {rep === 'infinite' ? '∞' : `${rep}×`}
              </button>
            ))}
          </fieldset>
          <div className={styles.loopActions}>
            {props.loop ? (
              <button
                type="button"
                className={styles.loopClearBtn}
                onClick={() => {
                  props.onClearLoop();
                  setLoopOpen(false);
                }}
              >
                {t.playerLoopClear}
              </button>
            ) : null}
            <button
              type="button"
              className={styles.loopStartBtn}
              onClick={() => {
                props.onStartLoop(fromAyah, toAyah, loopRepeat);
                setLoopOpen(false);
              }}
            >
              {t.playerLoopStart}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
