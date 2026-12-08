import { PaintedHero } from '@/components/layout/PaintedHero';
import { copy } from '@/lib/content/copy';
import { getSite } from '@/lib/content/site';
import styles from './page.module.css';

// A placeholder home in the app shell until M2 replaces it with the landing page.
export default function HomePage() {
  const site = getSite();
  return (
    <PaintedHero imageKey="scene.hira-night" size="tall" priority>
      <p className={styles.eyebrow}>{site.tagline}</p>
      <h1 className={styles.title}>{site.name}</h1>
      <p className={styles.lead}>{copy('home.lead')}</p>
    </PaintedHero>
  );
}
