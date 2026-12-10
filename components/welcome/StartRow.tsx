'use client';

import Link from 'next/link';
import { type CSSProperties, type MouseEvent, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import styles from './StartRow.module.css';

export interface StartThumb {
  src: string;
  width: number;
  height: number;
  base: string | null;
  focal: string | null;
}

export interface StartRowProps {
  href: string;
  title: string;
  sub: string;
  /** "Starts at Al-'Alaq, the first surah revealed". */
  starts: string;
  /** QF's Arabic surah name, set in Aref Ruqaa at the row's end; null for Explore or when QF is down. */
  arabic: string | null;
  /** Plain gold text beside the title, on the start the site recommends. */
  recommended: string | null;
  thumb: StartThumb;
  /** 1-based: the row's keyboard shortcut and its place in the entrance. */
  position: number;
  chosen: boolean;
  /** Called for every click; a plain left click is the caller's to navigate (it prevents the default). */
  onChoose(event: MouseEvent<HTMLAnchorElement>): void;
}

/** One of /welcome's three starts: a real link, so it still works before (or without) JavaScript. */
export function StartRow(props: StartRowProps) {
  // Set on pointer-down, so the press shows at once on touch screens too, where :active can lag.
  const [pressed, setPressed] = useState(false);
  const { thumb } = props;
  const style = {
    '--i': props.position - 1,
    ...(thumb.base ? { '--thumb-base': thumb.base } : {}),
  } as CSSProperties;

  return (
    <li className={styles.item} style={style}>
      <Link
        href={props.href}
        className={styles.row}
        data-pressed={pressed || undefined}
        data-chosen={props.chosen || undefined}
        aria-current={props.chosen ? 'true' : undefined}
        aria-keyshortcuts={String(props.position)}
        onPointerDown={() => setPressed(true)}
        onPointerUp={() => setPressed(false)}
        onPointerLeave={() => setPressed(false)}
        onPointerCancel={() => setPressed(false)}
        onClick={props.onChoose}
      >
        <picture className={styles.thumb}>
          <img
            src={thumb.src}
            alt=""
            width={thumb.width}
            height={thumb.height}
            className={styles.image}
            style={thumb.focal ? { objectPosition: thumb.focal } : undefined}
            loading="lazy"
            decoding="async"
          />
        </picture>
        <span className={styles.text}>
          <span className={styles.titleLine}>
            <span className={styles.title}>{props.title}</span>
            {props.recommended ? <span className={styles.recommended}>{props.recommended}</span> : null}
          </span>
          <span className={styles.sub}>{props.sub}</span>
          <span className={styles.starts}>{props.starts}</span>
        </span>
        <span className={styles.end} aria-hidden="true">
          {props.arabic ? (
            <span lang="ar" dir="rtl" className={styles.arabic}>
              {props.arabic}
            </span>
          ) : null}
          <span className={styles.cue}>
            <kbd className={styles.key}>{props.position}</kbd>
            <Icon name="arrow" size={16} className={styles.arrow} />
          </span>
        </span>
      </Link>
    </li>
  );
}
