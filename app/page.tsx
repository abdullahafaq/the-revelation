import { getSite } from '@/lib/content/site';
import styles from './page.module.css';

export default function HomePage() {
  const site = getSite();
  return (
    <main className={styles.main}>
      <h1 className={styles.title}>{site.name}</h1>
      <p className={styles.tagline}>{site.tagline}</p>
    </main>
  );
}
