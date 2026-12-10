'use client';

import { useEffect, useRef, useState } from 'react';
import { activeNeed } from '@/lib/duas/need-spy';
import { fill } from '@/lib/text/template';
import { DuaCard } from './DuaCard';
import { DuasCount } from './DuasCount';
import { useDuasSession } from './DuasSession';
import styles from './NeedsView.module.css';

/** How far below the chips a need's heading counts as the one being read (the board's 90 px). */
const READING_LINE = 90;
/** A jump's smooth scroll passes other needs on the way; the chips ignore them for this long. */
const JUMP_MS = 700;

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The by-need view (Duas board): chips that stay under the nav and follow the scroll, then a section for each need. */
export function NeedsView() {
  const { data, t } = useDuasSession();
  const [active, setActive] = useState(0);
  const [stuck, setStuck] = useState(false);
  const sections = useRef<Array<HTMLElement | null>>([]);
  const bar = useRef<HTMLDivElement>(null);
  const lockedUntil = useRef(0);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = bar.current;
      if (!el) return;
      // The chips' sticky offset is the line they stop at; it differs on a phone.
      const stopsAt = Number.parseFloat(getComputedStyle(el).top) || 0;
      setStuck(el.getBoundingClientRect().top <= stopsAt + 1);
      if (performance.now() < lockedUntil.current) return;
      const tops = sections.current.map(
        (section) => section?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY,
      );
      setActive(activeNeed(tops, stopsAt + READING_LINE));
    };
    const onScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const jump = (index: number) => {
    const section = sections.current[index];
    if (!section) return;
    const reduced = prefersReducedMotion();
    lockedUntil.current = performance.now() + (reduced ? 0 : JUMP_MS);
    setActive(index);
    section.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <>
      <div className={styles.bar} ref={bar}>
        <div className={styles.band} data-on={stuck || undefined} aria-hidden="true" />
        <nav className={styles.chips} aria-label={t.duas.needJumpAria}>
          {data.needs.map((need, i) => (
            <button
              key={need.id}
              type="button"
              className={styles.chip}
              aria-current={i === active ? 'true' : undefined}
              onClick={() => jump(i)}
            >
              {need.chip}
            </button>
          ))}
        </nav>
      </div>
      <div className={styles.needs}>
        {data.needs.map((need, i) => {
          const headingId = `need-${need.id}`;
          return (
            <section
              key={need.id}
              ref={(el) => {
                sections.current[i] = el;
              }}
              className={styles.need}
              aria-labelledby={headingId}
            >
              <header className={styles.header}>
                <div className={styles.titleRow}>
                  <h2 id={headingId} className={styles.title}>
                    {need.label}
                  </h2>
                  <DuasCount className={styles.count} n={need.duaIds.length} />
                </div>
                <p className={styles.line}>{need.line}</p>
              </header>
              <ul className={styles.list}>
                {need.duaIds.map((id, j) => {
                  const dua = data.duas[id];
                  if (!dua) return null;
                  const lastOdd = need.duaIds.length % 2 === 1 && j === need.duaIds.length - 1;
                  return (
                    <li key={id} className={lastOdd ? styles.span : undefined}>
                      <DuaCard
                        dua={dua}
                        variant="need"
                        top={dua.eyebrow}
                        label={fill(t.duas.needCardAria, {
                          eyebrow: dua.eyebrow.toLowerCase(),
                          need: need.label.toLowerCase(),
                          ref: dua.ref,
                        })}
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
