import { Icon } from '@/components/ui/Icon';
import type { Reciter } from '@/lib/qf/types';
import type { ReaderCopy } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import styles from './AmbientSelect.module.css';

export interface AmbientReciterProps {
  t: ReaderCopy['surah'];
  reciters: readonly Reciter[];
  calmIds: readonly number[];
  value: number;
  onChange(id: number): void;
}

/** The reciter, in the bar on wide screens and in Customise on phones. */
export function AmbientReciter({ t, reciters, calmIds, value, onChange }: AmbientReciterProps) {
  return (
    <label className={styles.wrap}>
      <select
        className={styles.select}
        aria-label={t.playerReciterAria}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {reciters.map((r) => (
          <option key={r.id} value={r.id}>
            {calmIds.includes(r.id) ? fill(t.ambientCalmReciter, { name: r.name }) : r.name}
          </option>
        ))}
      </select>
      <Icon name="down" size={12} className={styles.chevron} />
    </label>
  );
}
