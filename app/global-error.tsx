'use client';

import { ERRORS } from '@/lib/content/errors';
import { useErrorReportHref } from '@/lib/report/use-error-report-href';
import styles from './global-error.module.css';

/** Shown when the root layout itself fails, so it brings its own document and uses none of the site's. */
export default function GlobalError({ error, reset }: { error: unknown; reset: () => void }) {
  const reportHref = useErrorReportHref(error);
  const { siteName, site, report } = ERRORS;
  return (
    <html lang="en">
      <body className={styles.body}>
        <title>{`${site.title} · ${siteName}`}</title>
        <main className={styles.page}>
          <p className={styles.name}>{siteName}</p>
          <span className={styles.rule} aria-hidden="true" />
          <div className={styles.message} role="alert">
            <h1 className={styles.title}>{site.title}</h1>
            <p className={styles.text}>{site.body}</p>
          </div>
          <div className={styles.actions}>
            <button type="button" className={styles.retry} onClick={() => reset()}>
              {site.retry}
            </button>
            {/* A plain link: a full load is what clears a broken shell. */}
            <a href="/" className={styles.home}>
              {site.home}
            </a>
          </div>
          <a href={reportHref} className={styles.report}>
            {report.label}
          </a>
        </main>
      </body>
    </html>
  );
}
