'use client';

import { useLayoutEffect, useRef } from 'react';
import styles from './NavBar.module.css';

/**
 * The one soft pill behind the desktop links. It sits beside them in the nav and takes the place of the
 * link whose data-tab is `target`. Until it first measures, the current link wears the pill itself.
 */
export function NavPill({ target }: { target: string | null }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const pill = ref.current;
    const tab = target && pill?.parentElement?.querySelector<HTMLElement>(`[data-tab="${target}"]`);
    if (!pill) return;
    const first = !pill.dataset.motion;
    if (!tab) {
      pill.dataset.motion = first ? 'none' : 'fade';
      delete pill.dataset.on;
      return;
    }

    const place = (motion: 'none' | 'fade' | 'slide') => {
      const bar = pill.offsetParent?.getBoundingClientRect();
      const box = tab.getBoundingClientRect();
      if (!bar) return;
      const x = `${box.left - bar.left}px`;
      const width = `${box.width}px`;
      const placed = pill.style.getPropertyValue('--x') === x && pill.style.width === width;
      if (placed && pill.dataset.on !== undefined) return;
      pill.dataset.motion = motion;
      pill.dataset.on = '';
      pill.style.setProperty('--x', x);
      pill.style.width = width;
    };
    // From nothing it fades in where it's needed; only a pill you can already see slides.
    place(first ? 'none' : pill.dataset.on === undefined ? 'fade' : 'slide');

    // A resized window or a late font moves the links; the pill follows at once.
    const resized = new ResizeObserver(() => place('none'));
    resized.observe(tab);
    if (pill.parentElement) resized.observe(pill.parentElement);
    return () => resized.disconnect();
  }, [target]);

  return <span ref={ref} className={styles.pill} aria-hidden="true" />;
}
