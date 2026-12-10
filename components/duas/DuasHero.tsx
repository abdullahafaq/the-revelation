import { PaintedHero } from '@/components/layout/PaintedHero';
import styles from './DuasHero.module.css';
import { DuasViewSwitch } from './DuasViewSwitch';

interface DuasHeroProps {
  imageKey: string;
  calligraphy: { src: string; width: number; height: number };
  title: string;
  lead: string;
}

/** The grid's painted top (Duas board): the calligraphy, the title and line, and the prophets / by need switch. */
export function DuasHero({ imageKey, calligraphy, title, lead }: DuasHeroProps) {
  return (
    <PaintedHero imageKey={imageKey} size="tall" pad="snug" priority>
      <div className={styles.head}>
        {/* biome-ignore lint/performance/noImgElement: images are served unoptimised by design (next.config). */}
        <img
          src={calligraphy.src}
          width={calligraphy.width}
          height={calligraphy.height}
          alt=""
          aria-hidden="true"
          className={styles.call}
          fetchPriority="high"
          decoding="async"
        />
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.lead}>{lead}</p>
        <div className={styles.switch}>
          <DuasViewSwitch />
        </div>
      </div>
    </PaintedHero>
  );
}
