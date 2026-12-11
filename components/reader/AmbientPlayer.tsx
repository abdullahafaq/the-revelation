'use client';

import {
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Icon } from '@/components/ui/Icon';
import { PREF_LIMITS } from '@/lib/progress/local-store';
import type { AmbientBackdrop, AmbientBackground } from '@/lib/progress/types';
import type { Reciter, Verse } from '@/lib/qf/types';
import {
  AMBIENT_IDLE_MS,
  ambientFontFit,
  formatSleepRemaining,
  NEXT_SURAH_DELAY_MS,
  SLEEP_FADE_MS,
  SLEEP_OPTIONS,
  type SleepOption,
  sleepTimerVolume,
} from '@/lib/reader/ambient';
import type { ReaderCopy, ReaderData, ReaderImage, SurahLink } from '@/lib/reader/types';
import { useMediaSession } from '@/lib/reader/use-media-session';
import { useWakeLock } from '@/lib/reader/use-wake-lock';
import { fill } from '@/lib/text/template';
import styles from './AmbientPlayer.module.css';

interface AmbientPlayerProps {
  t: ReaderCopy['surah'];
  surah: ReaderData['surah'];
  image: ReaderImage;
  /** Paintings to choose from instead of the surah's own (D-153). */
  scenes: readonly { id: string; label: string; image: ReaderImage }[];
  /** 'surah' or a scene id. */
  scene: string;
  verses: Verse[];
  ayahNumber: number;
  playing: boolean;
  loading: boolean;
  reciters: Reciter[];
  calmReciterIds: number[];
  reciterId: number;
  background: AmbientBackground;
  backdrop: AmbientBackdrop;
  showTranslation: boolean;
  arabicSize: number;
  translationSize: number;
  nextSurah: SurahLink | null;
  surahEnded: boolean;
  onTogglePlay(): void;
  onPause(): void;
  onStep(dir: 1 | -1): void;
  onReciter(id: number): void;
  onBackground(bg: AmbientBackground): void;
  onBackdrop(backdrop: AmbientBackdrop): void;
  onScene(scene: string): void;
  onShowTranslation(show: boolean): void;
  onTextSize(dir: 1 | -1): void;
  onSetVolume(level: number): void;
  onContinueNext(surah: SurahLink): void;
  onClearEnded(): void;
  onExit(): void;
}

const FOCUSABLE = 'button:not(:disabled), select:not(:disabled), [tabindex="0"]';

export function AmbientPlayer(props: AmbientPlayerProps) {
  const {
    t,
    surah,
    image: surahImage,
    scenes,
    scene,
    verses,
    ayahNumber,
    playing,
    loading,
    reciters,
    calmReciterIds,
    reciterId,
    background,
    backdrop,
    showTranslation,
    arabicSize,
    translationSize,
    nextSurah,
    surahEnded,
    onTogglePlay,
    onPause,
    onStep,
    onReciter,
    onBackground,
    onBackdrop,
    onScene,
    onShowTranslation,
    onTextSize,
    onSetVolume,
    onContinueNext,
    onClearEnded,
    onExit,
  } = props;
  // The chosen painting, or the surah's own (also when a saved choice no longer exists).
  const image = (scene !== 'surah' && scenes.find((s) => s.id === scene)?.image) || surahImage;
  const sceneLabel =
    scene === 'surah'
      ? t.ambientSceneSurah
      : (scenes.find((s) => s.id === scene)?.label ?? t.ambientSceneSurah);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const idleTimer = useRef(0);
  const enteredFullscreen = useRef(false);
  const exitingRef = useRef(false);

  const [controlsHidden, setControlsHidden] = useState(false);
  const [controlsFocused, setControlsFocused] = useState(false);
  const [sleepMinutes, setSleepMinutes] = useState<SleepOption>(0);
  const [sleepEndAt, setSleepEndAt] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [displayOpen, setDisplayOpen] = useState(false);
  const displayRef = useRef<HTMLDivElement>(null);

  const calmSet = useMemo(() => new Set(calmReciterIds), [calmReciterIds]);
  const verse = useMemo(() => verses.find((v) => v.number === ayahNumber) ?? null, [verses, ayahNumber]);
  const verseKey = verse?.key ?? `${surah.number}:${ayahNumber}`;
  const reciterName = reciters.find((r) => r.id === reciterId)?.name ?? '';

  const arabicText = verse
    ? verse.words.length > 0
      ? verse.words.map((w) => w.text).join(' ')
      : verse.text
    : '';
  const translationText = showTranslation ? (verse?.translation ?? '') : '';
  const fit = ambientFontFit(arabicText.length, translationText.length, arabicSize, translationSize);

  const handleExit = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    onSetVolume(1);
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => undefined);
    }
    onExit();
  }, [onExit, onSetVolume]);

  // Native showModal() puts ambient in the top layer and makes the reader & site nav behind it inert.
  useEffect(() => {
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (dialog && !dialog.open) dialog.showModal();
    dialog?.focus();

    if (document.fullscreenEnabled && !document.fullscreenElement) {
      void document.documentElement
        .requestFullscreen?.()
        .then(() => {
          enteredFullscreen.current = true;
        })
        .catch(() => {
          // iPhone Safari or non-gesture contexts: fixed full-viewport fallback stays active.
        });
    } else if (document.fullscreenElement) {
      enteredFullscreen.current = true;
    }

    const onFullscreenChange = () => {
      if (enteredFullscreen.current && !document.fullscreenElement && !exitingRef.current) {
        exitingRef.current = true;
        onSetVolume(1);
        onExit();
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);

    return () => {
      if (dialog?.open) dialog.close();
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      onSetVolume(1);
    };
  }, [onExit, onSetVolume]);

  // Reset long-ayah scroll container back to top whenever the ayah changes.
  useEffect(() => {
    if (verseKey && scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [verseKey]);

  // Auto-hide controls after 3 s without input, unless focus is in controls or an end/next card is up.
  const wakeControls = useCallback(() => {
    setControlsHidden(false);
    window.clearTimeout(idleTimer.current);
    if (controlsFocused || surahEnded || displayOpen) return;
    idleTimer.current = window.setTimeout(() => {
      setControlsHidden(true);
    }, AMBIENT_IDLE_MS);
  }, [controlsFocused, surahEnded, displayOpen]);

  useEffect(() => {
    if (controlsFocused || surahEnded || displayOpen) {
      window.clearTimeout(idleTimer.current);
      setControlsHidden(false);
      return;
    }
    idleTimer.current = window.setTimeout(() => {
      setControlsHidden(true);
    }, AMBIENT_IDLE_MS);
    return () => window.clearTimeout(idleTimer.current);
  }, [controlsFocused, surahEnded, displayOpen]);

  // Sleep timer countdown and 10 s volume fade-out.
  useEffect(() => {
    if (sleepEndAt === null) {
      onSetVolume(1);
      return;
    }
    const tick = () => {
      const left = Math.max(0, sleepEndAt - Date.now());
      setRemainingMs(left);
      onSetVolume(sleepTimerVolume(left, SLEEP_FADE_MS));
      if (left <= 0) {
        onPause();
        onSetVolume(1);
        setSleepMinutes(0);
        setSleepEndAt(null);
        setAnnouncement(t.ambientSleepEnded);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [sleepEndAt, onPause, onSetVolume, t.ambientSleepEnded]);

  // Quiet 3 s "Next" card when the surah ends, or a calm end card on the final surah in order.
  useEffect(() => {
    if (!surahEnded) return;
    if (!nextSurah) {
      setAnnouncement(t.ambientEndAnnounce);
      return;
    }
    setAnnouncement(fill(t.ambientNextAnnounce, { surah: nextSurah.name }));
    const timer = window.setTimeout(() => {
      onContinueNext(nextSurah);
    }, NEXT_SURAH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [surahEnded, nextSurah, onContinueNext, t.ambientEndAnnounce, t.ambientNextAnnounce]);

  // Device behaviour: Screen Wake Lock while open & playing, plus Media Session lock-screen controls.
  useWakeLock(playing);
  useMediaSession({
    active: true,
    title: fill(t.playerNow, { surah: surah.name, key: verseKey }),
    artist: reciterName,
    artworkSrc: image.src,
    playing,
    onPlay: () => {
      if (!playing) onTogglePlay();
    },
    onPause,
    onPrevious: () => {
      if (surahEnded) onClearEnded();
      onStep(-1);
    },
    onNext: () => {
      if (surahEnded) onClearEnded();
      onStep(1);
    },
  });

  const onControlsFocus = () => setControlsFocused(true);
  const onControlsBlur = (event: FocusEvent<HTMLElement>) => {
    const next = event.relatedTarget as Node | null;
    if (!next || !event.currentTarget.contains(next)) {
      setControlsFocused(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    wakeControls();
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      // The display options close first; a second Escape leaves ambient.
      if (displayOpen) {
        setDisplayOpen(false);
        return;
      }
      handleExit();
      return;
    }

    if (event.key === 'Tab') {
      const root = dialogRef.current;
      if (!root) return;
      const nodes = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => el.offsetParent !== null,
      );
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes.at(-1);
      if (!first || !last) return;
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || active === root) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
      return;
    }

    const target = event.target instanceof HTMLElement ? event.target : null;
    const tag = target?.tagName ?? '';
    if (event.key === ' ' && tag !== 'BUTTON' && tag !== 'SELECT' && tag !== 'INPUT' && tag !== 'A') {
      event.preventDefault();
      if (surahEnded) onClearEnded();
      onTogglePlay();
      return;
    }
    if (tag !== 'SELECT' && tag !== 'INPUT') {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (surahEnded) onClearEnded();
        onStep(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        if (surahEnded) onClearEnded();
        onStep(-1);
      }
    }
  };

  const handleSleepChange = (minutes: SleepOption) => {
    setSleepMinutes(minutes);
    if (minutes === 0) {
      setSleepEndAt(null);
      setRemainingMs(0);
      onSetVolume(1);
    } else {
      const ms = minutes * 60_000;
      setSleepEndAt(Date.now() + ms);
      setRemainingMs(ms);
      onSetVolume(1);
    }
  };

  const atMinSize =
    arabicSize <= PREF_LIMITS.arabicSize.min && translationSize <= PREF_LIMITS.translationSize.min;
  const atMaxSize =
    arabicSize >= PREF_LIMITS.arabicSize.max && translationSize >= PREF_LIMITS.translationSize.max;

  const panelStyle = {
    '--ambient-ar-px': `${fit.arabicPx}px`,
    '--ambient-tr-px': `${fit.translationPx}px`,
  } as CSSProperties;

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-label={fill(t.ambientDialogAria, { surah: surah.name })}
      tabIndex={-1}
      className={styles.overlay}
      data-bg={background}
      data-idle={controlsHidden || undefined}
      data-backdrop={backdrop}
      onCancel={(event) => {
        event.preventDefault();
        if (displayOpen) {
          setDisplayOpen(false);
          return;
        }
        handleExit();
      }}
      onPointerMove={wakeControls}
      onPointerDown={(event) => {
        wakeControls();
        if (displayOpen && !displayRef.current?.contains(event.target as Node)) setDisplayOpen(false);
      }}
      onKeyDown={onKeyDown}
    >
      {background === 'painting' ? (
        <div
          className={styles.scene}
          aria-hidden="true"
          style={image.base ? { backgroundColor: image.base } : undefined}
        >
          <div className={styles.breathe}>
            <picture>
              {image.portrait ? <source media="(max-width: 743px)" srcSet={image.portrait} /> : null}
              <img
                src={image.src}
                alt=""
                width={image.width}
                height={image.height}
                className={styles.image}
                style={image.focal ? { objectPosition: image.focal } : undefined}
              />
            </picture>
          </div>
          <div className={styles.dim} />
          <div className={styles.glow} />
          {backdrop === 'clear' ? null : <div className={styles.veil} />}
        </div>
      ) : null}

      <div className={styles.topBar} data-hidden={controlsHidden || undefined}>
        {/* Exit is always the first focusable element inside the modal. */}
        <button
          type="button"
          className={styles.exitBtn}
          onClick={handleExit}
          onFocus={onControlsFocus}
          onBlur={onControlsBlur}
          aria-label={t.ambientExitAria}
        >
          <Icon name="close" size={16} />
          <span>{t.ambientExit}</span>
        </button>

        {sleepEndAt !== null ? (
          <span className={styles.sleepBadge}>
            {fill(t.ambientSleepRemaining, { time: formatSleepRemaining(remainingMs) })}
          </span>
        ) : null}
      </div>

      <div className={styles.stage}>
        {surahEnded ? (
          <div className={styles.panel} data-card="transition">
            {nextSurah ? (
              <>
                <p className={styles.kicker}>{t.ambientNextKicker}</p>
                <h2 className={styles.cardTitle}>{fill(t.ambientNextTitle, { surah: nextSurah.name })}</h2>
                <p className={styles.cardSub}>
                  {fill(t.ambientNextSub, { meaning: nextSurah.meaning, n: nextSurah.versesCount })}
                </p>
                <button type="button" className={styles.cardAction} onClick={() => onContinueNext(nextSurah)}>
                  {t.ambientNextNow}
                </button>
              </>
            ) : (
              <>
                <h2 className={styles.cardTitle}>{t.ambientEndTitle}</h2>
                <p className={styles.cardSub}>{t.ambientEndSub}</p>
                <button type="button" className={styles.cardAction} onClick={handleExit}>
                  {t.ambientExit}
                </button>
              </>
            )}
          </div>
        ) : (
          <div className={styles.panel} style={panelStyle}>
            <p className={styles.meta}>{fill(t.playerNow, { surah: surah.name, key: verseKey })}</p>
            <section
              ref={scrollRef}
              // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable region for long ayahs (e.g. 2:282) must be keyboard-reachable.
              tabIndex={0}
              aria-label={fill(t.ayahAria, { surah: surah.name, n: ayahNumber })}
              className={styles.ayahScroll}
              data-long={fit.long || undefined}
            >
              {verse ? (
                <div key={verse.key} className={styles.ayahFade}>
                  <p lang="ar" dir="rtl" translate="no" className={`${styles.arabic} notranslate`}>
                    {arabicText}
                  </p>
                  {translationText ? (
                    <p translate="no" className={`${styles.translation} notranslate`}>
                      {translationText}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className={styles.loading}>{t.ambientLoading}</p>
              )}
            </section>
          </div>
        )}
      </div>

      <div
        role="toolbar"
        aria-label={t.ambientControlsAria}
        className={styles.controlsBar}
        data-hidden={controlsHidden || undefined}
        onFocus={onControlsFocus}
        onBlur={onControlsBlur}
      >
        <div className={styles.transport}>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => {
              if (surahEnded) onClearEnded();
              onStep(-1);
            }}
            aria-label={t.playerPreviousVerseAria}
          >
            <Icon name="left" size={18} />
          </button>
          <button
            type="button"
            className={styles.playBtn}
            onClick={() => {
              if (surahEnded) onClearEnded();
              onTogglePlay();
            }}
            aria-label={playing ? t.playerPauseAria : t.playerPlayAria}
            aria-busy={loading || undefined}
          >
            <Icon name={playing ? 'pause' : 'play'} size={17} />
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => {
              if (surahEnded) onClearEnded();
              onStep(1);
            }}
            aria-label={t.playerNextVerseAria}
          >
            <Icon name="right" size={18} />
          </button>
        </div>

        <span className={styles.divider} aria-hidden="true" />

        <label className={styles.selectWrap}>
          <select
            className={styles.select}
            aria-label={t.playerReciterAria}
            value={reciterId}
            onChange={(e) => onReciter(Number(e.target.value))}
          >
            {reciters.map((r) => (
              <option key={r.id} value={r.id}>
                {calmSet.has(r.id) ? fill(t.ambientCalmReciter, { name: r.name }) : r.name}
              </option>
            ))}
          </select>
          <Icon name="down" size={12} className={styles.chevron} />
        </label>

        <label className={`${styles.selectWrap} ${styles.sleepWrap}`} data-on={sleepMinutes > 0 || undefined}>
          <Icon name="moon" size={15} className={styles.leading} />
          <select
            className={`${styles.select} ${styles.withLeading}`}
            aria-label={t.ambientSleepAria}
            value={sleepMinutes}
            onChange={(e) => handleSleepChange(Number(e.target.value) as SleepOption)}
          >
            {SLEEP_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m === 0 ? t.ambientSleepOff : fill(t.ambientSleepMinutes, { n: m })}
              </option>
            ))}
          </select>
        </label>

        <div className={styles.displayWrap} ref={displayRef}>
          <button
            type="button"
            className={styles.displayBtn}
            aria-expanded={displayOpen}
            aria-controls="ambient-display"
            aria-label={t.ambientDisplayAria}
            onClick={() => setDisplayOpen((open) => !open)}
          >
            <Icon name="sliders" size={16} />
            <span className={styles.displayLabel}>{t.ambientDisplay}</span>
          </button>
          {displayOpen ? (
            <div id="ambient-display" className={styles.display}>
              <div className={styles.option}>
                <span className={styles.optionLabel}>{t.ambientBackgroundLabel}</span>
                <fieldset className={styles.seg} aria-label={t.ambientBackgroundAria}>
                  <button
                    type="button"
                    className={styles.segBtn}
                    aria-pressed={background === 'painting'}
                    onClick={() => onBackground('painting')}
                  >
                    {t.ambientBgPainting}
                  </button>
                  <button
                    type="button"
                    className={styles.segBtn}
                    aria-pressed={background === 'plain'}
                    onClick={() => onBackground('plain')}
                  >
                    {t.ambientBgPlain}
                  </button>
                </fieldset>
              </div>

              {background === 'painting' ? (
                <div className={styles.option}>
                  <span className={styles.optionLabel}>
                    {t.ambientSceneLabel} · <span className={styles.optionValue}>{sceneLabel}</span>
                  </span>
                  <fieldset className={styles.swatches} aria-label={t.ambientSceneAria}>
                    {[{ id: 'surah', label: t.ambientSceneSurah, image: surahImage }, ...scenes].map(
                      (option) => (
                        <button
                          key={option.id}
                          type="button"
                          className={styles.swatch}
                          aria-pressed={(scenes.some((s) => s.id === scene) ? scene : 'surah') === option.id}
                          aria-label={option.label}
                          title={option.label}
                          style={{ backgroundImage: `url(${option.image.src})` }}
                          onClick={() => onScene(option.id)}
                        />
                      ),
                    )}
                  </fieldset>
                </div>
              ) : null}

              {background === 'painting' ? (
                <div className={styles.option}>
                  <span className={styles.optionLabel}>{t.ambientBackdropLabel}</span>
                  <fieldset className={styles.seg} aria-label={t.ambientBackdropAria}>
                    {(
                      [
                        ['veil', t.ambientBackdropVeil],
                        ['blur', t.ambientBackdropBlur],
                        ['clear', t.ambientBackdropClear],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        className={styles.segBtn}
                        aria-pressed={backdrop === value}
                        onClick={() => onBackdrop(value)}
                      >
                        {label}
                      </button>
                    ))}
                  </fieldset>
                </div>
              ) : null}

              <div className={styles.option}>
                <span className={styles.optionLabel}>{t.ambientTranslationLabel}</span>
                <fieldset className={styles.seg} aria-label={t.ambientTranslationAria}>
                  <button
                    type="button"
                    className={styles.segBtn}
                    aria-pressed={showTranslation}
                    onClick={() => onShowTranslation(true)}
                  >
                    {t.ambientShow}
                  </button>
                  <button
                    type="button"
                    className={styles.segBtn}
                    aria-pressed={!showTranslation}
                    onClick={() => onShowTranslation(false)}
                  >
                    {t.ambientHide}
                  </button>
                </fieldset>
              </div>

              <div className={styles.option}>
                <span className={styles.optionLabel}>{t.ambientTextSizeLabel}</span>
                <div className={styles.seg}>
                  <button
                    type="button"
                    className={styles.segBtn}
                    onClick={() => onTextSize(-1)}
                    disabled={atMinSize}
                    aria-label={t.ambientSizeSmallerAria}
                  >
                    {t.ambientSizeSmaller}
                  </button>
                  <button
                    type="button"
                    className={styles.segBtn}
                    onClick={() => onTextSize(1)}
                    disabled={atMaxSize}
                    aria-label={t.ambientSizeLargerAria}
                  >
                    {t.ambientSizeLarger}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <span className={styles.srOnly} aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </dialog>
  );
}
