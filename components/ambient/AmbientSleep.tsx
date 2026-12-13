import { Icon } from '@/components/ui/Icon';
import { SLEEP_OPTIONS, type SleepOption } from '@/lib/reader/ambient';
import type { ReaderCopy } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import styles from './AmbientSelect.module.css';

interface AmbientSleepProps {
  t: ReaderCopy['surah'];
  value: SleepOption;
  onChange(option: SleepOption): void;
}

function label(t: ReaderCopy['surah'], option: SleepOption): string {
  if (option === 'surah') return t.ambientSleepSurah;
  return option === 0 ? t.ambientSleepOff : fill(t.ambientSleepMinutes, { n: option });
}

/** The sleep timer: a moon and its choice, gold while it runs; on phones the moon alone. */
export function AmbientSleep({ t, value, onChange }: AmbientSleepProps) {
  return (
    <label className={`${styles.wrap} ${styles.sleep}`} data-on={value !== 0 || undefined}>
      <Icon name="moon" size={16} className={styles.leading} />
      <select
        className={`${styles.select} ${styles.withLeading}`}
        aria-label={t.ambientSleepAria}
        value={value}
        onChange={(event) =>
          onChange(SLEEP_OPTIONS.find((option) => String(option) === event.target.value) ?? 0)
        }
      >
        {SLEEP_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {label(t, option)}
          </option>
        ))}
      </select>
    </label>
  );
}
