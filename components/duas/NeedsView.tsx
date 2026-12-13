'use client';

import { useEffect, useRef, useState } from 'react';
import { activeNeed } from '@/lib/duas/need-spy';
import { useScrollMore } from '@/lib/ui/use-overflows';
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
  const chips = useRef<HTMLElement>(null);
  const more = useScrollMore(chips, 1, 'x');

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

  // The row follows the page: the chip of the need being read comes into view, clear of the fade.
  useEffect(() => {
    const row = chips.current;
    const chip = row?.children[active];
    if (!row || !chip || row.scrollWidth <= row.clientWidth) return;
    const box = row.getBoundingClientRect();
    const at = chip.getBoundingClientRect();
    row.scrollTo({
      left: row.scrollLeft + at.left - box.left - (box.width - at.width) / 2,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [active]);

  const jump = (index: number) => {
    const section = sections.current[index];
    if (!section) return;
    const reduced = prefersReducedMotion();
    lockedUntil.current = performance.now() + (reduced ? 0 : JUMP_MS);
    setActive(index);
    section.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    // The jump is also for keyboard users: the next Tab continues from the need they chose.
    section.focus({ preventScroll: true });
  };

  return (
    <>
      <div className={styles.bar} ref={bar}>
        <div className={styles.band} data-on={stuck || undefined} aria-hidden="true" />
        <nav
          ref={chips}
          className={styles.chips}
          data-more={more || undefined}
          aria-label={t.duas.needJumpAria}
        >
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
              tabIndex={-1}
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
                      <DuaCard dua={dua} variant="need" top={dua.eyebrow} />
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
