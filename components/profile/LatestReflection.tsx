import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import reflection from './LatestReflection.module.css';
import styles from './OverviewCard.module.css';

interface LatestReflectionProps {
  eyebrow: string;
  /** The reader's own newest note, its text already in quotes; null shows the invitation instead. */
  note: { text: string; meta: string; href: string } | null;
  allLink: { label: string; href: string };
  empty: { text: string; label: string; href: string };
  /** The notes are still on their way (a shimmer), or their read failed (a line and a retry). */
  pending?: 'loading' | { line: string; retryLabel: string; onRetry(): void } | undefined;
}

/** The latest reflection (board §6): the note's own words, where it was written, and where to read the rest. */
export function LatestReflection({ eyebrow, note, allLink, empty, pending }: LatestReflectionProps) {
  return (
    <article
      className={reflection.card}
      aria-labelledby="pf-ref"
      aria-busy={pending === 'loading' || undefined}
    >
      <span id="pf-ref" className={styles.eyebrow}>
        {eyebrow}
      </span>
      {pending === 'loading' ? (
        <Skeleton className={reflection.pending} />
      ) : pending ? (
        <>
          <p role="alert" className={reflection.empty}>
            {pending.line}
          </p>
          <Button variant="link" onClick={pending.onRetry} className={reflection.start}>
            {pending.retryLabel}
          </Button>
        </>
      ) : note ? (
        <>
          <p className={reflection.quote} dir="auto">
            <Link href={note.href} className={reflection.quoteLink} dir="auto">
              {note.text}
            </Link>
          </p>
          <span className={reflection.foot}>
            {note.meta}
            <Button variant="link" href={allLink.href} native>
              {allLink.label}
            </Button>
          </span>
        </>
      ) : (
        <>
          <p className={reflection.empty}>{empty.text}</p>
          <Button variant="link" href={empty.href} className={reflection.start}>
            {empty.label}
          </Button>
        </>
      )}
    </article>
  );
}
