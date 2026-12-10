import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import reflection from './LatestReflection.module.css';
import styles from './OverviewCard.module.css';

interface LatestReflectionProps {
  eyebrow: string;
  /** The reader's own newest note; null shows the invitation instead. */
  note: { text: string; meta: string; href: string } | null;
  allLink: { label: string; href: string };
  empty: { text: string; label: string; href: string };
}

/** The latest reflection (board §6): the note's own words, where it was written, and where to read the rest. */
export function LatestReflection({ eyebrow, note, allLink, empty }: LatestReflectionProps) {
  return (
    <article className={reflection.card} aria-labelledby="pf-ref">
      <span id="pf-ref" className={styles.eyebrow}>
        {eyebrow}
      </span>
      {note ? (
        <>
          <p className={reflection.quote}>
            <Link href={note.href} className={reflection.quoteLink}>
              {`“${note.text}”`}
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
