'use client';

import type { Ref } from 'react';
import { Icon } from '@/components/ui/Icon';
import { PREF_LIMITS } from '@/lib/progress/local-store';
import type { ReaderPrefs } from '@/lib/progress/types';
import { type AmbientLoop, AUTO_SCENE, stepAmbientTextSize } from '@/lib/reader/ambient';
import type { AmbientScene, ReaderCopy, ReaderImage } from '@/lib/reader/types';
import type { Ambient } from '@/lib/reader/use-ambient';
import { SPEEDS, type Speed } from '@/lib/reader/use-recitation';
import { fill } from '@/lib/text/template';
import styles from './AmbientCustomise.module.css';
import { AmbientPanel } from './AmbientPanel';
import { AmbientReciter, type AmbientReciterProps } from './AmbientReciter';
import { AmbientSegmented } from './AmbientSegmented';

interface AmbientCustomiseProps {
  id: string;
  t: ReaderCopy['surah'];
  ambient: Ambient;
  prefs: ReaderPrefs;
  onPrefs(patch: Partial<ReaderPrefs>): void;
  reciter: AmbientReciterProps;
  surahImage: ReaderImage;
  /** The painting Auto stands for right now. */
  autoImage: ReaderImage;
  scenes: readonly AmbientScene[];
  /** Null where the browser has no full screen (iPhone). */
  fullscreen: { on: boolean; toggle(): void } | null;
  onShare(): void;
  onShortcuts(): void;
  onClose(): void;
  panelRef: Ref<HTMLElement>;
}

const SPEED_ORDER = [...SPEEDS].sort((a, b) => a - b);

/** Everything that doesn't belong in the bar, under three short headings. */
export function AmbientCustomise(props: AmbientCustomiseProps) {
  const { t, ambient, prefs, onPrefs, scenes } = props;
  const onOff = [
    { value: 'on', label: t.ambientOn },
    { value: 'off', label: t.ambientOff },
  ] as const;
  const loops: { value: AmbientLoop; label: string }[] = [
    { value: 'off', label: t.ambientLoopOff },
    { value: 'ayah', label: t.ambientLoopAyah },
    { value: 'surah', label: t.ambientLoopSurah },
  ];
  const sceneOptions = [
    { id: 'surah', label: t.ambientSceneSurah, image: props.surahImage },
    { id: AUTO_SCENE, label: t.ambientSceneAuto, image: props.autoImage },
    ...scenes,
  ];
  // A saved choice that is no longer offered shows the surah's own painting.
  const scene = sceneOptions.find((s) => s.id === prefs.ambientScene) ?? sceneOptions[0];
  const { arabicSize, translationSize, ambientBrightness } = PREF_LIMITS;
  const smallest = prefs.arabicSize <= arabicSize.min && prefs.translationSize <= translationSize.min;
  const largest = prefs.arabicSize >= arabicSize.max && prefs.translationSize >= translationSize.max;

  return (
    <AmbientPanel
      id={props.id}
      title={t.ambientCustomise}
      closeLabel={t.ambientCloseCustomiseAria}
      onClose={props.onClose}
      panelRef={props.panelRef}
    >
      <section className={styles.group}>
        <h3 className={styles.heading}>{t.ambientGroupPlayback}</h3>
        <div className={styles.phoneRow}>
          <span className={styles.label}>{t.ambientReciterLabel}</span>
          <AmbientReciter {...props.reciter} />
        </div>
        <AmbientSegmented
          label={t.ambientLoopLabel}
          ariaLabel={t.ambientLoopAria}
          options={loops}
          value={ambient.loop}
          onChange={ambient.setLoop}
        />
        <AmbientSegmented<Speed>
          label={t.ambientSpeedLabel}
          options={SPEED_ORDER.map((speed) => ({
            value: speed,
            label: fill(t.playerSpeedLabel, { speed }),
          }))}
          value={ambient.speed}
          onChange={ambient.setSpeed}
        />
      </section>

      <section className={styles.group}>
        <h3 className={styles.heading}>{t.ambientGroupLook}</h3>
        <AmbientSegmented
          label={t.ambientBackgroundLabel}
          options={[
            { value: 'painting', label: t.ambientBgPainting },
            { value: 'plain', label: t.ambientBgPlain },
          ]}
          value={prefs.ambientBackground}
          onChange={(ambientBackground) => onPrefs({ ambientBackground })}
        />
        {prefs.ambientBackground === 'painting' ? (
          <>
            <div className={styles.scene}>
              <span className={styles.label}>
                {t.ambientSceneLabel} · <span className={styles.value}>{scene?.label}</span>
              </span>
              <fieldset className={styles.swatches} aria-label={t.ambientSceneAria}>
                {sceneOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={styles.swatch}
                    aria-pressed={option === scene}
                    aria-label={option.label}
                    title={option.label}
                    style={{ backgroundImage: `url(${option.image.src})` }}
                    onClick={() => onPrefs({ ambientScene: option.id })}
                  >
                    {option.id === AUTO_SCENE ? <Icon name="today" size={18} /> : null}
                  </button>
                ))}
              </fieldset>
            </div>
            <AmbientSegmented
              label={t.ambientBackdropLabel}
              ariaLabel={t.ambientBackdropAria}
              options={[
                { value: 'veil', label: t.ambientBackdropVeil },
                { value: 'blur', label: t.ambientBackdropBlur },
                { value: 'clear', label: t.ambientBackdropClear },
              ]}
              value={prefs.ambientBackdrop}
              onChange={(ambientBackdrop) => onPrefs({ ambientBackdrop })}
            />
          </>
        ) : null}
        <label className={styles.slide}>
          <span className={styles.label}>{t.ambientBrightnessLabel}</span>
          <input
            type="range"
            className={styles.range}
            min={ambientBrightness.min}
            max={ambientBrightness.max}
            step={ambientBrightness.step}
            value={prefs.ambientBrightness}
            aria-valuetext={fill(t.ambientBrightnessValue, { n: prefs.ambientBrightness })}
            onChange={(event) => onPrefs({ ambientBrightness: Number(event.target.value) })}
          />
        </label>
        <AmbientSegmented
          label={t.ambientClockLabel}
          options={onOff}
          value={prefs.ambientClock ? 'on' : 'off'}
          onChange={(value) => onPrefs({ ambientClock: value === 'on' })}
        />
        {props.fullscreen ? (
          <AmbientSegmented
            label={t.ambientFullscreenLabel}
            options={onOff}
            value={props.fullscreen.on ? 'on' : 'off'}
            onChange={props.fullscreen.toggle}
          />
        ) : null}
      </section>

      <section className={styles.group}>
        <h3 className={styles.heading}>{t.ambientGroupReading}</h3>
        <AmbientSegmented
          label={t.ambientTranslationLabel}
          ariaLabel={t.ambientTranslationAria}
          options={[
            { value: 'show', label: t.ambientShow },
            { value: 'hide', label: t.ambientHide },
          ]}
          value={prefs.ambientTranslation ? 'show' : 'hide'}
          onChange={(value) => onPrefs({ ambientTranslation: value === 'show' })}
        />
        <AmbientSegmented
          label={t.ambientAroundLabel}
          options={onOff}
          value={prefs.ambientAround ? 'on' : 'off'}
          onChange={(value) => onPrefs({ ambientAround: value === 'on' })}
        />
        <div className={styles.row}>
          <span className={styles.label}>{t.ambientTextSizeLabel}</span>
          <div className={styles.sizes}>
            <button
              type="button"
              className={styles.size}
              onClick={() => onPrefs(stepAmbientTextSize(prefs, -1))}
              disabled={smallest}
              aria-label={t.ambientSizeSmallerAria}
            >
              {t.ambientSizeSmaller}
            </button>
            <button
              type="button"
              className={styles.size}
              onClick={() => onPrefs(stepAmbientTextSize(prefs, 1))}
              disabled={largest}
              aria-label={t.ambientSizeLargerAria}
            >
              {t.ambientSizeLarger}
            </button>
          </div>
        </div>
        <button type="button" className={styles.action} onClick={props.onShare}>
          <Icon name="share" size={16} />
          {t.ambientShareLabel}
        </button>
        <button type="button" className={`${styles.action} ${styles.keys}`} onClick={props.onShortcuts}>
          <Icon name="words" size={16} />
          {t.ambientShortcutsLabel}
        </button>
      </section>
    </AmbientPanel>
  );
}
