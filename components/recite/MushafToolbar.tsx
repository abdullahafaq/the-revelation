'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import { warmListenerCode } from '@/lib/recite/listener';
import type { RecitationPhase } from '@/lib/recite/recitation';
import styles from './MushafToolbar.module.css';

interface MushafToolbarProps {
  copy: Record<string, string>;
  phase: RecitationPhase;
  page: number;
  /** "Pages 3–4 · Juz 1": the page button on a wide bar. */
  pageLabel: string;
  jumpOpen: boolean;
  canGoNext: boolean;
  canGoPrev: boolean;
  zoom: boolean;
  sceneOpen: boolean;
  hideWords: boolean;
  practiseHref: string;
  onNext(): void;
  onPrev(): void;
  onJump(): void;
  onZoom(): void;
  onScene(): void;
  onHideWords(): void;
  onStart(): void;
  onPause(): void;
  onContinue(): void;
  onStop(): void;
  /** Notices floated above the bar, so they never push it. */
  children: ReactNode;
}

/** A tool's name: in full on a wide bar, one short word under its picture on a phone. */
function Name({ long, short }: { long: string | undefined; short: string | undefined }) {
  return (
    <>
      <span className={styles.long}>{long}</span>
      <span className={styles.short} aria-hidden="true">
        {short}
      </span>
    </>
  );
}

/** The bar under the mushaf: Back and the page on one side, the tools on the other, the microphone between. */
export function MushafToolbar({
  copy,
  phase,
  page,
  pageLabel,
  jumpOpen,
  canGoNext,
  canGoPrev,
  zoom,
  sceneOpen,
  hideWords,
  practiseHref,
  onNext,
  onPrev,
  onJump,
  onZoom,
  onScene,
  onHideWords,
  onStart,
  onPause,
  onContinue,
  onStop,
  children,
}: MushafToolbarProps) {
  const paused = phase === 'paused';
  const live = phase === 'listening' || paused;

  return (
    <div className={styles.capsuleWrap}>
      <div className={styles.stripDock}>{children}</div>
      <div
        className={styles.capsule}
        data-live={live || undefined}
        role="toolbar"
        aria-label={copy.mushafMetaTitle}
      >
        {/* Two equal sides around the mic, so the mic sits under the book's spine. */}
        <div className={styles.capSide} data-side="start">
          <Link href="/recite" className={styles.capBtn} aria-label={copy.mushafBackToReciteAria}>
            <Icon name="left" size={18} />
            <Name long={copy.mushafBackToRecite} short={copy.mushafBackToRecite} />
          </Link>
          <span className={styles.capDivider} aria-hidden="true" />
          <button
            type="button"
            className={styles.iconBtn}
            aria-label={copy.mushafNextPageAria}
            disabled={!canGoNext}
            onClick={onNext}
          >
            <Icon name="left" size={18} />
          </button>
          <button type="button" className={styles.metaBtn} aria-expanded={jumpOpen} onClick={onJump}>
            <span className={styles.metaFull}>{pageLabel}</span>
            {/* Phones: just the page, so the bar fits. */}
            <span className={styles.metaShort}>
              {/* Read as "Page 604", drawn with the number on top. */}
              <span>{copy.mushafShortPage}</span> <span className={styles.metaNumber}>{page}</span>
            </span>
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label={copy.mushafPrevPageAria}
            disabled={!canGoPrev}
            onClick={onPrev}
          >
            <Icon name="right" size={18} />
          </button>
        </div>

        {live ? (
          <div className={styles.liveControls}>
            {/* One button that changes its job, so keyboard focus stays on it. */}
            <button
              type="button"
              className={styles.micCapBtn}
              data-live={paused ? undefined : true}
              aria-label={paused ? copy.continueAria : copy.capsulePause}
              onClick={paused ? onContinue : onPause}
            >
              <Icon name={paused ? 'play' : 'pause'} size={24} />
            </button>
            <button
              type="button"
              className={styles.stopCapBtn}
              aria-label={copy.mushafMicStopAria}
              onClick={onStop}
            >
              <Icon name="stop" size={20} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={styles.micCapBtn}
            aria-label={copy.mushafMicStartAria}
            disabled={phase === 'loading'}
            onPointerEnter={warmListenerCode}
            onFocus={warmListenerCode}
            onClick={onStart}
          >
            <Icon name="mic" size={24} />
          </button>
        )}

        <div className={styles.capSide} data-side="end">
          <button
            type="button"
            className={styles.capBtn}
            aria-pressed={zoom}
            aria-label={copy.mushafZoomAria}
            onClick={onZoom}
          >
            <Icon name="search" size={18} />
            <Name long={zoom ? copy.mushafZoomOn : copy.mushafZoomOff} short={copy.mushafZoomOn} />
          </button>
          <button
            type="button"
            className={`${styles.capBtn} ${styles.sceneBtn}`}
            aria-expanded={sceneOpen}
            aria-label={copy.mushafBackdropAria}
            onClick={onScene}
          >
            <Icon name="sliders" size={18} />
            <Name long={copy.mushafBackdrop} short={copy.mushafShortScene} />
          </button>
          <button
            type="button"
            className={styles.capBtn}
            aria-pressed={hideWords}
            aria-label={hideWords ? copy.mushafShowWords : copy.mushafHideWords}
            onClick={onHideWords}
          >
            <Icon name={hideWords ? 'eye' : 'eyeOff'} size={18} />
            <Name
              long={hideWords ? copy.mushafShowWords : copy.mushafHideWords}
              short={hideWords ? copy.mushafShortShow : copy.mushafShortHide}
            />
          </button>
          <Link
            href={practiseHref}
            className={`${styles.capBtn} ${styles.wideOnly}`}
            aria-label={copy.mushafPractisePage}
          >
            {copy.mushafPractise}
          </Link>
        </div>
      </div>
    </div>
  );
}
