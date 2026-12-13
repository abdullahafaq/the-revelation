import type { Ref } from 'react';
import settings from '@/components/ambient/AmbientCustomise.module.css';
import { AmbientPanel } from '@/components/ambient/AmbientPanel';
import { AmbientSegmented } from '@/components/ambient/AmbientSegmented';
import { PREF_LIMITS } from '@/lib/progress/local-store';
import type { ReaderPrefs } from '@/lib/progress/types';
import { fill } from '@/lib/text/template';
import type { DisplayCopy } from './RecitationBar';
import styles from './RecitationCustomise.module.css';

/** One yes-or-no row this screen adds (words, translation). */
export interface Switch {
  id: string;
  label: string;
  on: string;
  off: string;
  value: boolean;
  onChange(value: boolean): void;
}

interface RecitationCustomiseProps {
  id: string;
  copy: Record<string, string>;
  displayCopy: DisplayCopy;
  prefs: ReaderPrefs;
  onPrefs(patch: Partial<ReaderPrefs>): void;
  switches: readonly Switch[];
  panelRef: Ref<HTMLElement>;
  onClose(): void;
}

/** What doesn't belong in the bar, in Ambient's own sheet: what shows, the theme, and the text sizes. */
export function RecitationCustomise({
  id,
  copy,
  displayCopy,
  prefs,
  onPrefs,
  switches,
  panelRef,
  onClose,
}: RecitationCustomiseProps) {
  const t = displayCopy.surah;
  const rows: Switch[] = [
    ...switches,
    {
      id: 'word-by-word',
      label: copy.wordByWordRow ?? '',
      on: copy.rowOn ?? '',
      off: copy.rowOff ?? '',
      value: prefs.wordByWord,
      onChange: (wordByWord) => onPrefs({ wordByWord }),
    },
  ];
  const sizes = [
    { key: 'arabicSize', label: copy.arabicSizeRow ?? '' },
    { key: 'translationSize', label: copy.translationSizeRow ?? '' },
  ] as const;

  return (
    <div className={styles.layer}>
      <AmbientPanel
        id={id}
        title={copy.barCustomise ?? ''}
        closeLabel={copy.barCustomiseClose ?? ''}
        onClose={onClose}
        panelRef={panelRef}
      >
        <div className={settings.group}>
          {rows.map((row) => (
            <AmbientSegmented
              key={row.id}
              label={row.label}
              options={[
                { value: 'on', label: row.on },
                { value: 'off', label: row.off },
              ]}
              value={row.value ? 'on' : 'off'}
              onChange={(value) => row.onChange(value === 'on')}
            />
          ))}
          <AmbientSegmented
            label={copy.themeRow ?? ''}
            options={[
              { value: 'ivory', label: t.aaThemeIvory },
              { value: 'night', label: t.aaThemeNight },
            ]}
            value={prefs.theme}
            onChange={(theme) => onPrefs({ theme })}
          />
          {sizes.map(({ key, label }) => {
            const { min, max, step } = PREF_LIMITS[key];
            const size = prefs[key];
            return (
              <div key={key} className={settings.row}>
                <span className={settings.label}>{label}</span>
                <div className={settings.sizes}>
                  <button
                    type="button"
                    className={settings.size}
                    disabled={size <= min}
                    aria-label={fill(copy.sizeSmallerAria ?? '', { label })}
                    onClick={() => onPrefs({ [key]: size - step })}
                  >
                    {t.ambientSizeSmaller}
                  </button>
                  <output className={settings.zoom}>{fill(t.aaSizeValue, { n: size })}</output>
                  <button
                    type="button"
                    className={settings.size}
                    disabled={size >= max}
                    aria-label={fill(copy.sizeLargerAria ?? '', { label })}
                    onClick={() => onPrefs({ [key]: size + step })}
                  >
                    {t.ambientSizeLarger}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </AmbientPanel>
    </div>
  );
}
