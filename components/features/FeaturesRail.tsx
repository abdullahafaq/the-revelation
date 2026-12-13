'use client';

import { useEffect, useState } from 'react';
import styles from './FeaturesRail.module.css';

interface FeaturesRailProps {
  label: string;
  groups: readonly { id: string; title: string }[];
}

/** The categories, with the one being read marked. On phones they are a plain list above the page. */
export function FeaturesRail({ label, groups }: FeaturesRailProps) {
  const [current, setCurrent] = useState(groups[0]?.id);

  useEffect(() => {
    const sections = groups.flatMap(({ id }) => document.getElementById(id) ?? []);
    const mark = () => {
      const line = window.innerHeight / 3;
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const passed = sections.filter((section) => section.getBoundingClientRect().top <= line);
      setCurrent((atEnd ? sections : passed).at(-1)?.id ?? sections[0]?.id);
    };
    mark();
    window.addEventListener('scroll', mark, { passive: true });
    window.addEventListener('resize', mark);
    return () => {
      window.removeEventListener('scroll', mark);
      window.removeEventListener('resize', mark);
    };
  }, [groups]);

  return (
    <nav aria-label={label} className={styles.rail}>
      <ul className={styles.list}>
        {groups.map(({ id, title }) => (
          <li key={id}>
            <a href={`#${id}`} className={styles.link} aria-current={id === current ? 'location' : undefined}>
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
