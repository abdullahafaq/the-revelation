'use client';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { closeDua } from '@/lib/duas/hash-nav';
import styles from './DuaHeader.module.css';
import { useDuasSession } from './DuasSession';

/** One dua's painted top (Duas board): the way back, the Arabic name, who said it and the title. */
export function DuaHeader() {
  const { data, t, openId } = useDuasSession();
  const dua = openId === null ? undefined : data.duas[openId];
  if (!dua) return null;
  return (
    <div className={styles.inner}>
      <div className={styles.row}>
        <Button onClick={closeDua} variant="glass" tone="art" size="sm" icon={<Icon name="left" size={16} />}>
          {t.duas.allDuasLink}
        </Button>
      </div>
      <div className={styles.title}>
        <span lang="ar" dir="rtl" aria-hidden="true" className={styles.name}>
          {dua.arabicName}
          {dua.salutation ? <span className={styles.salutation}>ﷺ</span> : null}
        </span>
        <span className={styles.who}>{dua.who}</span>
        <h1 className={styles.heading}>{dua.title}</h1>
      </div>
    </div>
  );
}
