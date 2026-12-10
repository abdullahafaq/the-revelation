import { Skeleton } from '@/components/ui/Skeleton';
import hero from './ProfileHero.module.css';
import styles from './ProfileHeroGhost.module.css';

/**
 * The hero's name, line and button while who is signed in is unknown. The button's width is the one
 * this device last saw (`<html data-account>`, set before the first paint), signed out with no hint.
 */
export function ProfileHeroGhost() {
  return (
    <>
      <div className={hero.text} aria-hidden="true">
        <Skeleton shape="text" width="16ch" className={styles.kicker} />
        <Skeleton shape="text" className={styles.name} />
        <Skeleton shape="text" className={styles.line} />
      </div>
      <span className={styles.signOut} aria-hidden="true">
        <Skeleton shape="pill" width="100%" height="100%" />
      </span>
      <span className={styles.signIn} aria-hidden="true">
        <Skeleton shape="pill" width="100%" height="100%" />
      </span>
    </>
  );
}
