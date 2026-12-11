'use client';

import Link from 'next/link';
import { Fragment, useLayoutEffect, useRef } from 'react';
import { lineStarts } from '@/lib/ui/lines';
import styles from './Footer.module.css';

interface FooterLink {
  id: string;
  href: string;
  label: string;
  external: boolean;
}

interface FooterLinksProps {
  links: FooterLink[];
  /** On phones the board wraps the list after this many links. */
  phoneRowBreak: number;
}

/** The footer's link list. Wrapping depends on the width, so the dots are placed after measuring. */
export function FooterLinks({ links, phoneRowBreak }: FooterLinksProps) {
  const listRef = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const mark = () => {
      const items = [...list.querySelectorAll<HTMLElement>('[data-link]')];
      const starts = lineStarts(items.map((item) => item.offsetTop));
      items.forEach((item, i) => {
        item.toggleAttribute('data-line-start', starts[i] ?? false);
      });
    };
    mark();
    const observer = new ResizeObserver(mark);
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  return (
    <ul ref={listRef} className={styles.links}>
      {links.map((link, index) => (
        <Fragment key={link.id}>
          {index === phoneRowBreak ? <li aria-hidden="true" className={styles.rowBreak} /> : null}
          {/* Before hydration only the first link is known to start a line. */}
          <li className={styles.item} data-link="" data-line-start={index === 0 ? '' : undefined}>
            {link.external || link.href.startsWith('mailto:') ? (
              <a
                href={link.href}
                className={styles.link}
                rel={link.external ? 'noopener noreferrer' : undefined}
              >
                {link.label}
              </a>
            ) : (
              <Link href={link.href} className={styles.link}>
                {link.label}
              </Link>
            )}
          </li>
        </Fragment>
      ))}
    </ul>
  );
}
