import type { MouseEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { DraftLabel } from '@/components/ui/DraftLabel';
import { Icon } from '@/components/ui/Icon';
import type { StoryCopy, StoryPartView } from '@/lib/story/types';
import { fill } from '@/lib/text/template';
import styles from './StoryTopBar.module.css';

interface StoryTopBarProps {
  part: StoryPartView;
  total: number;
  t: StoryCopy;
  /** Where Close goes when there is no page of ours to go back to. */
  closeHref: string;
  onClose: (event: MouseEvent<HTMLAnchorElement>) => void;
}

/** The part's kicker and title (the page's heading on every screen), its draft label, its sources and Close. */
export function StoryTopBar({ part, total, t, closeHref, onClose }: StoryTopBarProps) {
  return (
    <header className={styles.bar}>
      <h1 className={styles.kicker}>
        <span className={styles.part}>
          {fill(t.story.kickerPart, { n: part.part, parts: total })}
          <span className={styles.dot}>{' · '}</span>
        </span>
        <span className={styles.title}>{part.title}</span>
      </h1>
      <div className={styles.actions}>
        {part.draft ? (
          <DraftLabel tone="art">
            <span className={styles.long}>{t.common.draftLabel}</span>
            <span className={styles.short}>{t.story.draftBadgeShort}</span>
          </DraftLabel>
        ) : null}
        {part.link ? (
          <a className={styles.sources} href={part.link} target="_blank" rel="noopener noreferrer">
            {t.story.sourcesLink}
          </a>
        ) : null}
        <Button
          href={closeHref}
          variant="glass"
          tone="art"
          size="sm"
          className={styles.close}
          icon={<Icon name="close" size={14} className={styles.icon} />}
          onClick={onClose}
        >
          {t.common.close}
        </Button>
      </div>
    </header>
  );
}
