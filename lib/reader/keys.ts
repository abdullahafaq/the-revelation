export type ReaderKey = 'toggle' | 'next' | 'prev' | 'bookmark' | 'tafsir' | 'recite' | 'help' | 'escape';

interface KeyEventLike {
  key: string;
  target: { tagName: string; isContentEditable: boolean } | null;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
}

const FORM_CONTROLS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
/** Space already presses these; taking it would break keyboard use of every control. */
const SPACE_ACTIVATES = new Set(['BUTTON', 'A', 'SUMMARY']);

const KEYS: Record<string, ReaderKey> = {
  ' ': 'toggle',
  ArrowRight: 'next',
  ArrowLeft: 'prev',
  j: 'next',
  J: 'next',
  k: 'prev',
  K: 'prev',
  b: 'bookmark',
  B: 'bookmark',
  t: 'tafsir',
  T: 'tafsir',
  r: 'recite',
  R: 'recite',
  '?': 'help',
  Escape: 'escape',
};

/** The reader's shortcuts (space, J/K, ←/→, B, T, R, ?, Esc), or null when the key belongs to something else. */
export function readerKeyAction(event: KeyEventLike): ReaderKey | null {
  if (event.metaKey || event.ctrlKey || event.altKey) return null;
  const { target } = event;
  if (target && (FORM_CONTROLS.has(target.tagName) || target.isContentEditable)) return null;
  if (event.key === ' ' && target && SPACE_ACTIVATES.has(target.tagName)) return null;
  return KEYS[event.key] ?? null;
}

export type AmbientKey =
  | 'toggle'
  | 'next'
  | 'prev'
  | 'translation'
  | 'bookmark'
  | 'loop'
  | 'fullscreen'
  | 'info'
  | 'help';

const AMBIENT_KEYS: Record<string, AmbientKey> = {
  ' ': 'toggle',
  ArrowRight: 'next',
  ArrowLeft: 'prev',
  t: 'translation',
  b: 'bookmark',
  l: 'loop',
  f: 'fullscreen',
  i: 'info',
  '?': 'help',
};

/** Ambient's shortcuts; Escape is handled apart, since it closes one thing at a time. */
export function ambientKeyAction(event: KeyEventLike): AmbientKey | null {
  if (event.metaKey || event.ctrlKey || event.altKey) return null;
  const { target } = event;
  if (target && (FORM_CONTROLS.has(target.tagName) || target.isContentEditable)) return null;
  if (event.key === ' ' && target && SPACE_ACTIVATES.has(target.tagName)) return null;
  return AMBIENT_KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key] ?? null;
}
