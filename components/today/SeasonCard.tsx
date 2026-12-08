import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import type { TodayImage } from '@/lib/today/types';
import type { SeasonView } from '@/lib/today/view';
import { Kicker } from './Kicker';
import styles from './SeasonCard.module.css';

/** The season card (board §3): Ramadan's night, Friday's Al-Kahf, or the countdown to Ramadan. */
export function SeasonCard({ view, image }: { view: SeasonView; image: TodayImage }) {
  return (
    <section aria-labelledby="se-h" className={styles.card}>
      <img
        src={image.src}
        alt=""
        aria-hidden="true"
        className={styles.image}
        loading="lazy"
        decoding="async"
      />
      <span aria-hidden="true" className={styles.shade} />
      <Kicker tone="art">{view.kicker}</Kicker>
      <h2 id="se-h" className={styles.title}>
        {view.title}
      </h2>
      <p className={styles.text}>{view.text}</p>
      <div className={styles.actions}>
        {view.action.main ? (
          <Button href={view.action.href} tone="art" iconEnd={<Icon name="arrow" size={16} />}>
            {view.action.label}
          </Button>
        ) : (
          <Button href={view.action.href} variant="glass" tone="art">
            {view.action.label}
          </Button>
        )}
        {view.link ? (
          <Button variant="link" tone="art" href={view.link.href} iconEnd={<Icon name="arrow" size={16} />}>
            {view.link.label}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
