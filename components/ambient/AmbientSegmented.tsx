import styles from './AmbientSegmented.module.css';

interface AmbientSegmentedProps<T extends string | number> {
  label: string;
  /** What a screen reader calls the group; the visible label when left out. */
  ariaLabel?: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange(value: T): void;
}

/** One row of Customise: a label and the choices beside it. */
export function AmbientSegmented<T extends string | number>({
  label,
  ariaLabel = label,
  options,
  value,
  onChange,
}: AmbientSegmentedProps<T>) {
  return (
    <div className={styles.row}>
      <span className={styles.label}>{label}</span>
      <fieldset className={styles.seg} aria-label={ariaLabel}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={styles.choice}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </fieldset>
    </div>
  );
}
