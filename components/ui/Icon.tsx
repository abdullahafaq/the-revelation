import type { SVGProps } from 'react';
import styles from './Icon.module.css';

// Stroke icons from the boards' RV_ICON table (24px grid). "today" is a sun: the board's
// crescent is out, since the design has no moons.
const PATHS = {
  today:
    'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z M12 2.5v2 M12 19.5v2 M2.5 12h2 M19.5 12h2 M5.3 5.3l1.4 1.4 M17.3 17.3l1.4 1.4 M5.3 18.7l1.4-1.4 M17.3 6.7l1.4-1.4',
  quran: 'M3 5.5C5.5 4.5 8.5 4.5 12 6.5c3.5-2 6.5-2 9-1v13c-2.5-1-5.5-1-9 1-3.5-2-6.5-2-9-1z M12 6.5v13',
  journey: 'M12 3v18 M12 6h6 M6 11h6 M12 16h6',
  explore: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z',
  feelings: 'M12 20.5 4.6 13.1a4.6 4.6 0 0 1 6.5-6.5L12 7.5l.9-.9a4.6 4.6 0 0 1 6.5 6.5z',
  duas: 'M11 20.5V13c0-2.6-1.6-4.6-3.4-6.2-.9-.8-2.1-.2-2.1 1V13c0 3 1.4 5.6 3.5 7.5M13 20.5V13c0-2.6 1.6-4.6 3.4-6.2.9-.8 2.1-.2 2.1 1V13c0 3-1.4 5.6-3.5 7.5',
  profile:
    'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M7 9.5h6 M7 13h10 M7 16h4',
  search: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14z M20 20l-4-4',
  bookmark: 'M6 3.5h12v17l-6-4-6 4z',
  copy: 'M9 9h11v11H9z M5 15H4V4h11v1',
  share: 'M12 15V4 M8 8l4-4 4 4 M6 12v8h12v-8',
  tafsir: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z M9 9h7 M9 13h7 M9 17h4',
  lessons: 'M12 3a6 6 0 0 0-3.5 10.9V17h7v-3.1A6 6 0 0 0 12 3z M9.5 20.5h5',
  reflections: 'M5 5h14v10H9l-4 4z',
  words: 'M4 6h7v5H4z M13 6h7v5h-7z M4 13h7v5H4z M13 13h7v5h-7z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  folder: 'M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z',
  close: 'M6 6l12 12M18 6L6 18',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  arrow: 'M5 12h14 M13 6l6 6-6 6',
  play: 'M7 4.5v15l13-7.5z',
  pause: 'M7 5h3.5v14H7z M13.5 5H17v14h-3.5z',
  stop: 'M6.5 6.5h11v11h-11z',
  plus: 'M12 5v14 M5 12h14',
  minus: 'M5 12h14',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  // The reader (Surah board): write a note, report an error, reading settings, repeat.
  pen: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4',
  flag: 'M5 21V4 M5 4h11l-2 4 2 4H5',
  external: 'M14 4h6v6 M20 4l-9 9 M18 14v6H4V6h6',
  aa: 'M3 19l5-13 5 13 M4.8 14.5h6.4 M15 19v-6.5a3 3 0 0 1 6 0V19 M21 15.5h-5',
  repeat: 'M17 2l3 3-3 3 M4 11V9a4 4 0 0 1 4-4h12 M7 22l-3-3 3-3 M20 13v2a4 4 0 0 1-4 4H4',
  story: 'M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6z',
  context: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  // The landing page (Landing board): the hero's scroll cue, the menu, and the four promises.
  scroll: 'M12 5v14M6 13l6 6 6-6',
  menu: 'M4 8h16M4 16h16',
  sliders: 'M4 7h9 M17 7h3 M15 5v4 M4 17h3 M11 17h9 M9 15v4',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  verbatim: 'M4 5.5C6.5 4.5 9 4.5 12 6.5c3-2 5.5-2 8-1v13c-2.5-1-5-1-8 1-3-2-5.5-2-8-1z M12 6.5v13',
  cited: 'M6 4h9l4 4v12H6z M15 4v4h4 M9 12h7 M9 16h5',
  reviewed: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z M9 12l2 2 4-4',
  calm: 'M12 21c-4.5-3-8-6.5-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 3.5c0 4-3.5 7.5-8 10.5z',
  queue: 'M4 6h12 M4 11h12 M4 16h7 M15 14v6l5-3z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v5 M12 8h.01',
  ambient: 'M4 9V5h4 M16 5h4v4 M20 15v4h-4 M8 19H4v-4 M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  // Discover's menu: open hands, a question put to you, people asking and being answered, the road
  // between two ends, and story's star drawn to fill the grid like its neighbours.
  hands:
    'M11 20.5V16c0-1.3-.5-2.5-1.4-3.4L7 10V5.2a1.5 1.5 0 0 0-3 0V13c0 1.1.4 2.1 1.2 2.9L8 18.7v1.8 M13 20.5V16c0-1.3.5-2.5 1.4-3.4L17 10V5.2a1.5 1.5 0 0 1 3 0V13c0 1.1-.4 2.1-1.2 2.9L16 18.7v1.8',
  question:
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.5 9.6a2.5 2.5 0 1 1 3.7 2.2c-.8.5-1.2 1-1.2 1.9 M12 16.7h.01',
  dialogue:
    'M14.5 10a1.5 1.5 0 0 1-1.5 1.5H7L3.5 15V5A1.5 1.5 0 0 1 5 3.5h8A1.5 1.5 0 0 1 14.5 5z M17.5 9H19a1.5 1.5 0 0 1 1.5 1.5v10L17 17h-5.5a1.5 1.5 0 0 1-1.5-1.5V15',
  route:
    'M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M18.5 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M8 18.5h1.5A2.5 2.5 0 0 0 12 16V8a2.5 2.5 0 0 1 2.5-2.5H16',
  star: 'M12 2.8l2.3 6.9 6.9 2.3-6.9 2.3-2.3 6.9-2.3-6.9L2.8 12l6.9-2.3z',
  sound: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z M15.5 9a4 4 0 0 1 0 6 M18 6.5a7.6 7.6 0 0 1 0 11',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z M19 10v2a7 7 0 0 1-14 0v-2 M12 19v3 M8.5 22h7',
  eye: 'M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff:
    'M3 3l18 18 M10.6 10.6a3 3 0 0 0 4.2 4.2 M9.9 5.2A10.7 10.7 0 0 1 12 5.5c6.2 0 10 6.5 10 6.5a17.6 17.6 0 0 1-3.3 4 M6.6 6.6C3.8 8.4 2 12 2 12s3.8 6.5 10 6.5c1.5 0 2.9-.3 4.2-.9',
} as const;

export type IconName = keyof typeof PATHS;

/** For icon names that come from content (site.json), which can't be typed. */
export function isIconName(name: string): name is IconName {
  return Object.hasOwn(PATHS, name);
}

const FILLED: ReadonlySet<IconName> = new Set(['play', 'pause']);

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  size?: number;
  /** Fills the shape with the current colour (the bookmark when saved). */
  filled?: boolean;
}

/** Decorative by default; give the control around it the accessible name. */
export function Icon({ name, size = 20, filled, className, ...rest }: IconProps) {
  const solid = filled ?? FILLED.has(name);
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={[styles.icon, solid ? styles.filled : '', className ?? ''].filter(Boolean).join(' ')}
      {...rest}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
