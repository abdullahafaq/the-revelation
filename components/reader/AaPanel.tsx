'use client';

import { useEffect, useRef } from 'react';
import { Icon } from '@/components/ui/Icon';
import { PREF_LIMITS } from '@/lib/progress/local-store';
import type { ReaderPrefs } from '@/lib/progress/types';
import type { Reciter } from '@/lib/qf/types';
import type { ReaderCopy } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import styles from './AaPanel.module.css';
import { ReaderSegmented } from './ReaderSegmented';

interface AaPanelProps {
  t: ReaderCopy['surah'];
  prefs: ReaderPrefs;
  /** A word from the surah's first ayah, to preview the Arabic size. */
  previewWord: string;
  /** The translations the reader offers (D-086) and the one in use; the picker is left out without them. */
  translations?: { id: number; name: string }[] | undefined;
  translationId?: number | undefined;
  /** The reciter picker is left out without them (Recite's Practise view has no recitation). */
  reciters?: Reciter[] | undefined;
  reciterId?: number | undefined;
  /** Recite's Practise view has no reading mode, so it leaves the phone-only mode switch out. */
  hideMode?: boolean | undefined;
  /** Extra class on the panel, for a host that places it somewhere else (beside its own toolbar). */
  className?: string | undefined;
  closeLabel: string;
  onChange(patch: Partial<ReaderPrefs>): void;
  onClose(): void;
  /** Opens the host's keyboard shortcuts; the link is left out where the host has none. */
  onShortcuts?: (() => void) | undefined;
}

/** Board §7, with the settings readers look for first at the top (D-166). */
export function AaPanel({
  t,
  prefs,
  previewWord,
  translations,
  translationId,
  reciters,
  reciterId,
  hideMode = false,
  className,
  closeLabel,
  onChange,
  onClose,
  onShortcuts,
}: AaPanelProps) {
  const panel = useRef<HTMLElement>(null);

  const close = useRef(onClose);
  close.current = onClose;

  // Once per opening: focus moves to the first setting (not Close) and returns to the Aa button.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first = [
      ...(panel.current?.querySelectorAll<HTMLElement>(
        'input, select, [role="switch"], [role="radio"][aria-checked="true"]',
      ) ?? []),
    ].find((el) => el.getClientRects().length > 0);
    first?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus();
    };
  }, []);

  return (
    <>
      {/* The scrim only catches clicks outside; Escape and the close button are the keyboard ways out. */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: pointer-only dismiss, see above. */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: pointer-only dismiss, see above. */}
      <div className={styles.scrim} onClick={onClose} />
      <section
        ref={panel}
        role="dialog"
        aria-label={t.aaTitle}
        className={className ? `${styles.panel} ${className}` : styles.panel}
      >
        <div className={styles.head}>
          <h2 className={styles.title}>{t.aaTitle}</h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label={closeLabel}>
            <Icon name="close" size={13} />
          </button>
        </div>
        {hideMode ? null : (
          <div className={`${styles.field} ${styles.narrow}`}>
            <span className={styles.label}>{t.aaMode}</span>
            <ReaderSegmented
              stretch
              label={t.readingModeAria}
              value={prefs.mode}
              onChange={(mode) => onChange({ mode })}
              options={[
                { value: 'verse', label: t.modeVerseByVerse },
                { value: 'reading', label: t.modeReading },
              ]}
            />
          </div>
        )}
        <button
          type="button"
          role="switch"
          aria-checked={prefs.wordByWord}
          className={styles.switch}
          onClick={() => onChange({ wordByWord: !prefs.wordByWord })}
        >
          <span className={styles.switchText}>
            {t.aaWordByWord}
            <span className={styles.note}>{t.aaWordByWordNote}</span>
          </span>
          <span className={styles.track} aria-hidden="true">
            <span className={styles.knob} />
          </span>
        </button>
        <div className={styles.field}>
          <span className={styles.label}>{t.aaTheme}</span>
          <ReaderSegmented
            stretch
            label={t.aaTheme}
            value={prefs.theme}
            onChange={(theme) => onChange({ theme })}
            options={[
              { value: 'ivory', label: t.aaThemeIvory },
              { value: 'night', label: t.aaThemeNight },
            ]}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="aa-ar" className={styles.label}>
            {t.aaArabicSize}
            <span className={styles.value}>{fill(t.aaSizeValue, { n: prefs.arabicSize })}</span>
          </label>
          <p lang="ar" dir="rtl" aria-hidden="true" className={styles.preview}>
            {previewWord}
          </p>
          <input
            id="aa-ar"
            type="range"
            min={PREF_LIMITS.arabicSize.min}
            max={PREF_LIMITS.arabicSize.max}
            step={PREF_LIMITS.arabicSize.step}
            value={prefs.arabicSize}
            onChange={(e) => onChange({ arabicSize: Number(e.target.value) })}
            className={styles.range}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="aa-tr" className={styles.label}>
            {t.aaTranslationSize}
            <span className={styles.value}>{fill(t.aaSizeValue, { n: prefs.translationSize })}</span>
          </label>
          <input
            id="aa-tr"
            type="range"
            min={PREF_LIMITS.translationSize.min}
            max={PREF_LIMITS.translationSize.max}
            step={PREF_LIMITS.translationSize.step}
            value={prefs.translationSize}
            onChange={(e) => onChange({ translationSize: Number(e.target.value) })}
            className={styles.range}
          />
        </div>
        {translations ? (
          <label className={styles.field}>
            <span className={styles.label}>{t.aaTranslation}</span>
            <select
              className={styles.select}
              value={translationId}
              onChange={(e) => onChange({ translationId: Number(e.target.value) })}
            >
              {translations.map((translation) => (
                <option key={translation.id} value={translation.id}>
                  {translation.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {reciters ? (
          <label className={styles.field}>
            <span className={styles.label}>{t.aaReciter}</span>
            <select
              className={styles.select}
              value={reciterId}
              onChange={(e) => onChange({ reciterId: Number(e.target.value) })}
            >
              {reciters.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {onShortcuts ? (
          <button type="button" className={styles.shortcuts} onClick={onShortcuts}>
            {t.aaShortcuts}
          </button>
        ) : null}
      </section>
    </>
  );
}
