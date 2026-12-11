import styles from './AcrossClient.module.css';

export function AcrossSkeleton({ label }: { label: string }) {
  return (
    <section className={styles.wrap} aria-busy="true" aria-label={label}>
      <div className={styles.bar}>
        <div className={styles.skel} style={{ width: 260, height: 48 }} />
      </div>
      <div className={styles.timelineCard}>
        <div className={styles.rows}>
          <div className={styles.skelTall} />
          <div className={styles.skelTall} />
          <div className={styles.skelTall} />
        </div>
      </div>
    </section>
  );
}
