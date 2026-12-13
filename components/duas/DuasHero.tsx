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
    <PaintedHero imageKey={imageKey} size="tall" pad="snug" fit="words" priority>
      <div className={styles.head}>
        <span
          aria-hidden="true"
          className={styles.call}
          style={{
            maskImage: `url(${calligraphy.src})`,
            WebkitMaskImage: `url(${calligraphy.src})`,
            aspectRatio: `${calligraphy.width} / ${calligraphy.height}`,
          }}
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
