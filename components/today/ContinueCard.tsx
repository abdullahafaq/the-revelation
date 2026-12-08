import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import { fill } from '@/lib/text/template';
import type { SnippetState } from '@/lib/today/use-continue-snippet';
import type { ContinueView } from '@/lib/today/view';
import styles from './ContinueCard.module.css';
import { Kicker } from './Kicker';
import { TodayCard } from './TodayCard';

interface ContinueCardProps {
  view: ContinueView;
  snippet: SnippetState;
  heading: string;
  button: string;
  quote: string;
}

/** Continue reading (board §2). Rendered only when there is a last session. */
export function ContinueCard({ view, snippet, heading, button, quote }: ContinueCardProps) {
  return (
    <TodayCard labelledBy="cr-h" index={1} className={styles.card}>
      <Kicker id="cr-h" heading>
        {heading}
      </Kicker>
      <div className={styles.names}>
        <p className={styles.name}>{view.name}</p>
        <p lang="ar" dir="rtl" aria-hidden="true" className={styles.arabic}>
          {view.arabic}
        </p>
      </div>
      <div className={styles.progress}>
        <span aria-hidden="true" className={styles.track}>
          <span className={styles.fill} style={{ width: `${view.percent}%` }} />
        </span>
        <span className={styles.position}>{view.position}</span>
      </div>
      {snippet.status === 'ready' ? (
        <p className={styles.snippet}>{fill(quote, { text: snippet.text })}</p>
      ) : snippet.status === 'loading' ? (
        <Skeleton width="85%" height={48} className={styles.snippetSkeleton} />
      ) : null}
      <Button variant="link" href={view.href} className={styles.go} iconEnd={<Icon name="arrow" size={16} />}>
        {button}
      </Button>
    </TodayCard>
  );
}

/** Continue's shape while progress loads. */
export function ContinueSkeleton() {
  return (
    <TodayCard index={1} className={styles.card}>
      <Skeleton width="35%" height={13} shape="text" />
      <Skeleton width="70%" height={24} />
      <Skeleton height={2} />
      <Skeleton width="85%" height={48} />
      <Skeleton width={110} height={20} shape="text" />
    </TodayCard>
  );
}
