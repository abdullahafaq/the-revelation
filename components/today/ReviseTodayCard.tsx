import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Kicker } from './Kicker';
import styles from './ReviseTodayCard.module.css';

interface ReviseTodayCardProps {
  kicker: string;
  line: string;
  actionLabel: string;
  href: string;
  dismissLabel: string;
  onDismiss: () => void;
}

export function ReviseTodayCard({
  kicker,
  line,
  actionLabel,
  href,
  dismissLabel,
  onDismiss,
}: ReviseTodayCardProps) {
  return (
    <section className={styles.card} aria-label={kicker}>
      <div className={styles.copy}>
        <Kicker tone="card">{kicker}</Kicker>
        <p className={styles.line}>{line}</p>
      </div>
      <div className={styles.actions}>
        <Button variant="link" className={styles.dismiss} onClick={onDismiss}>
          {dismissLabel}
        </Button>
        <Link href={href} className={styles.cta}>
          {actionLabel}
        </Link>
      </div>
    </section>
  );
}
