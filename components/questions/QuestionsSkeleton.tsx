import styles from './QuestionsDeck.module.css';

export function QuestionsSkeleton({ label }: { label: string }) {
  return (
    <section className={styles.wrap} aria-busy="true" aria-label={label}>
      <div className={styles.skel} />
    </section>
  );
}
