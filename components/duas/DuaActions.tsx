'use client';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { nextDuaId } from '@/lib/duas/build-duas';
import { openDua } from '@/lib/duas/hash-nav';
import { readerHref } from '@/lib/quran/route-params';
import { fill } from '@/lib/text/template';
import styles from './DuaActions.module.css';
import { useDuasSession } from './DuasSession';

/**
 * Read it in the surah, save it, and on to the next dua (Duas board). Inline on a desktop; pinned
 * above the tab bar on a phone.
 */
export function DuaActions({ id }: { id: string }) {
  const { data, t, view, saved } = useDuasSession();
  const dua = data.duas[id];
  if (!dua) return null;
  const nextId = nextDuaId(data.orders, view, id);
  const next = nextId ? data.duas[nextId] : undefined;
  const isSaved = saved.has(dua.firstKey);
  return (
    <div className={styles.actions}>
      <Button href={readerHref(dua.surah, dua.firstAyah)} iconEnd={<Icon name="arrow" size={16} />}>
        {t.duas.readInSurahButton}
      </Button>
      <Button
        variant="glass"
        aria-pressed={isSaved}
        disabled={!saved.loaded}
        onClick={() => saved.set(dua.firstKey, !isSaved)}
      >
        {isSaved ? t.duas.savedButton : t.duas.saveButton}
      </Button>
      {next && nextId ? (
        <Button
          variant="link"
          aria-label={fill(t.duas.nextDuaAria, { title: next.title })}
          onClick={() => openDua(nextId)}
        >
          {t.duas.nextDuaButton}
        </Button>
      ) : null}
    </div>
  );
}
