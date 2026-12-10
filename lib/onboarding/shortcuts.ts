export type WelcomeShortcut = { kind: 'start'; index: number } | { kind: 'skip' };

interface KeyLike {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
  target: EventTarget | null;
}

const TYPING_ROLES = new Set(['textbox', 'searchbox', 'combobox']);

// Duck-typed rather than `instanceof Element`, so the rule runs in unit tests without a DOM.
function isTyping(target: EventTarget | null): boolean {
  if (!target || !('tagName' in target)) return false;
  const element: Partial<Pick<HTMLElement, 'isContentEditable' | 'getAttribute'>> & { tagName: unknown } =
    target;
  const tag = String(element.tagName).toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (element.isContentEditable) return true;
  return TYPING_ROLES.has(element.getAttribute?.('role') ?? '');
}

/**
 * /welcome's keys: 1, 2, 3 … pick the starts and S skips. Never while typing, with a modifier held
 * (⌘1 switches tabs), or on a held key's repeats.
 */
export function welcomeShortcut(event: KeyLike, starts: number): WelcomeShortcut | null {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat) return null;
  if (isTyping(event.target)) return null;
  if (event.key === 's' || event.key === 'S') return { kind: 'skip' };
  const n = Number(event.key);
  if (Number.isInteger(n) && n >= 1 && n <= starts) return { kind: 'start', index: n - 1 };
  return null;
}
