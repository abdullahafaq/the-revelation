import styles from './FeelingsNote.module.css';

interface FeelingsNoteProps {
  text: string;
  reportLabel: string;
  reportHref: string;
}

/** The line under the grid and under each feeling: what these ayahs are, and where to report a mistake. */
export function FeelingsNote({ text, reportLabel, reportHref }: FeelingsNoteProps) {
  return (
    <p className={styles.note}>
      {text}{' '}
      <a href={reportHref} target="_blank" rel="noopener noreferrer" className={styles.report}>
        {reportLabel}
      </a>
    </p>
  );
}
