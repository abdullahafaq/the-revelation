import { PaintedHero } from '@/components/layout/PaintedHero';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { HIDDEN_PAGES } from '@/lib/routes/hidden-pages';
import { fill } from '@/lib/text/template';
import styles from './FeelingHero.module.css';
import { FeelingProgress } from './FeelingProgress';

interface FeelingHeroProps {
  imageKey: string;
  label: string;
  arabic: string;
  copy: { back: string; heading: string };
}

/** One feeling's painted top (Comfort board): the way back, how far along, the Arabic word and its heading. */
export function FeelingHero({ imageKey, label, arabic, copy }: FeelingHeroProps) {
  return (
    <PaintedHero imageKey={imageKey} size="feeling" pad="tight" priority>
      <div className={styles.inner}>
        <div className={styles.row}>
          <Button
            href={HIDDEN_PAGES.feelings}
            variant="glass"
            tone="art"
            size="sm"
            icon={<Icon name="left" size={16} />}
          >
            {copy.back}
          </Button>
          <FeelingProgress />
        </div>
        <div className={styles.title}>
          <span lang="ar" dir="rtl" aria-hidden="true" className={styles.word}>
            {arabic}
          </span>
          <h1 className={styles.heading}>{fill(copy.heading, { feeling: label.toLowerCase() })}</h1>
        </div>
      </div>
    </PaintedHero>
  );
}
