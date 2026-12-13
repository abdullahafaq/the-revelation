'use client';

import { type KeyboardEvent, type Ref, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { PREF_LIMITS } from '@/lib/progress/local-store';
import type { ReaderPrefs } from '@/lib/progress/types';
import { AMBIENT_RESTS, type AmbientLoop, type AmbientRest, AUTO_SCENE } from '@/lib/reader/ambient';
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

type Tab = 'playback' | 'look' | 'reading';

/** Everything that doesn't belong in the bar, in three tabs short enough never to scroll. */
export function AmbientCustomise(props: AmbientCustomiseProps) {
  const { t, ambient, prefs, onPrefs, scenes } = props;
  const [tab, setTab] = useState<Tab>('playback');
  const tabs: { id: Tab; label: string }[] = [
    { id: 'playback', label: t.ambientGroupPlayback },
    { id: 'look', label: t.ambientGroupLook },
    { id: 'reading', label: t.ambientGroupReading },
  ];
  const tabList = useRef<HTMLDivElement>(null);
  const onTabKey = (event: KeyboardEvent) => {
    const at = tabs.findIndex((other) => other.id === tab);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[event.key];
    const next = to === undefined ? undefined : tabs[(to + tabs.length) % tabs.length];
    if (!next) return;
    // The arrows move between tabs here, not between ayahs.
    event.preventDefault();
    setTab(next.id);
    tabList.current?.querySelector<HTMLElement>(`[data-tab="${next.id}"]`)?.focus();
  };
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
  const { ambientBrightness, ambientZoom } = PREF_LIMITS;
  const zoom = prefs.ambientZoom;
  const largerRef = useRef<HTMLButtonElement>(null);

  return (
    <AmbientPanel
      id={props.id}
      title={t.ambientCustomise}
      closeLabel={t.ambientCloseCustomiseAria}
      onClose={props.onClose}
      panelRef={props.panelRef}
      header={
        <div ref={tabList} role="tablist" aria-label={t.ambientTabsAria} className={styles.tabs}>
          {tabs.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`${props.id}-tab-${id}`}
              data-tab={id}
              aria-selected={id === tab}
              aria-controls={`${props.id}-pane`}
              tabIndex={id === tab ? 0 : -1}
              className={styles.tab}
              onClick={() => setTab(id)}
              onKeyDown={onTabKey}
            >
              {label}
            </button>
          ))}
        </div>
      }
    >
      <div
        role="tabpanel"
        id={`${props.id}-pane`}
        aria-labelledby={`${props.id}-tab-${tab}`}
        className={styles.group}
      >
        {tab === 'playback' ? (
          <>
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
            <AmbientSegmented<AmbientRest>
              label={t.ambientRestLabel}
              options={AMBIENT_RESTS.map((seconds) => ({
                value: seconds,
                label: seconds === 0 ? t.ambientOff : fill(t.ambientRestValue, { n: seconds }),
              }))}
              value={prefs.ambientRest}
              onChange={(ambientRest) => onPrefs({ ambientRest })}
            />
          </>
        ) : tab === 'look' ? (
          <>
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
          </>
        ) : (
          <>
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
              {zoom === 100 ? null : (
                <button
                  type="button"
                  className={styles.reset}
                  onClick={() => {
                    onPrefs({ ambientZoom: 100 });
                    // This button goes away with it.
                    largerRef.current?.focus({ preventScroll: true });
                  }}
                >
                  {t.ambientZoomReset}
                </button>
              )}
              <div className={styles.sizes}>
                <button
                  type="button"
                  className={styles.size}
                  onClick={() => onPrefs({ ambientZoom: zoom - ambientZoom.step })}
                  disabled={zoom <= ambientZoom.min}
                  aria-label={t.ambientSizeSmallerAria}
                >
                  {t.ambientSizeSmaller}
                </button>
                <output className={styles.zoom}>{fill(t.ambientZoomValue, { n: zoom })}</output>
                <button
                  ref={largerRef}
                  type="button"
                  className={styles.size}
                  onClick={() => onPrefs({ ambientZoom: zoom + ambientZoom.step })}
                  disabled={zoom >= ambientZoom.max}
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
          </>
        )}
      </div>
    </AmbientPanel>
  );
}
