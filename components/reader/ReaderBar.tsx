'use client';

import Link from 'next/link';
import { type RefObject, useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { ReaderCopy } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import styles from './ReaderBar.module.css';
import { ReaderSegmented } from './ReaderSegmented';

type Mode = 'verse' | 'reading';

interface ReaderBarProps {
  t: ReaderCopy['surah'];
  backHref: string;
  backLabel: string;
  name: string;
  pageLine: string | null;
  mode: Mode;
  onMode(mode: Mode): void;
  aaOpen: boolean;
  onAa(): void;
  ambientOpen: boolean;
  onAmbient(): void;
  ambientRef: RefObject<HTMLButtonElement | null>;
  /** Keep the bar out even at the top while Aa is open (board: barOn while aa). */
  pinned: boolean;
}

/** The intro's height less the nav and a little air (board: y > introH - navH - 40). */
const SHOW_AFTER = { desktop: 660 - 64 - 40, mobile: 610 - 54 - 40 };
const AWAY = 'data-reader-away';

/**
 * Board §1: one sticky bar that slides in once the intro scrolls away, tucked under the site nav.
 * Scrolling down sends the nav (and the phone tab bar) away so the bar sits alone at the top;
 * scrolling up brings them back. The nav reads `data-reader-away` on <html>.
 */
export function ReaderBar(props: ReaderBarProps) {
  const { t } = props;
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const narrow = window.matchMedia('(max-width: 743px)');
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const on = y > (narrow.matches ? SHOW_AFTER.mobile : SHOW_AFTER.desktop);
      setShown(on);
      const dy = y - last;
      last = y;
      if (!on) root.removeAttribute(AWAY);
      else if (dy > 3) root.setAttribute(AWAY, '');
      else if (dy < -3) root.removeAttribute(AWAY);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      root.removeAttribute(AWAY);
    };
  }, []);

  const visible = shown || props.pinned;
  return (
    <div className={styles.bar} data-shown={visible || undefined} inert={!visible}>
      <div className={styles.band} aria-hidden="true" />
      <div role="toolbar" aria-label={t.readerBarAria} className={styles.row}>
        <div className={styles.start}>
          <Link
            href={props.backHref}
            className={styles.icon}
            aria-label={fill(t.backAria, { page: props.backLabel })}
          >
            <Icon name="left" size={18} />
          </Link>
          <span className={styles.name}>{props.name}</span>
        </div>
        {props.pageLine ? (
          <span className={styles.page} aria-live="polite">
            {props.pageLine}
          </span>
        ) : null}
        <div className={styles.end}>
          <div className={styles.mode}>
            <ReaderSegmented
              label={t.readingModeAria}
              value={props.mode}
              onChange={props.onMode}
              options={[
                { value: 'verse', label: t.modeVerseByVerse },
                { value: 'reading', label: t.modeReading },
              ]}
            />
          </div>
          <button
            ref={props.ambientRef}
            type="button"
            className={styles.ambient}
            data-on={props.ambientOpen || undefined}
            onClick={props.onAmbient}
            aria-label={t.ambientButtonAria}
          >
            <Icon name="ambient" size={18} />
            <span className={styles.ambientLabel}>{t.ambientButton}</span>
          </button>
          <button
            type="button"
            className={styles.settings}
            data-on={props.aaOpen || undefined}
            onClick={props.onAa}
            aria-label={t.readingSettingsAria}
            aria-expanded={props.aaOpen}
          >
            <Icon name="aa" size={18} />
            <span className={styles.settingsLabel}>{t.aaButton}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
