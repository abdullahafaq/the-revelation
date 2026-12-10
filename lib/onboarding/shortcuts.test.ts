import { describe, expect, it } from 'vitest';
import { welcomeShortcut } from './shortcuts.ts';

function key(k: string, extra: Partial<Parameters<typeof welcomeShortcut>[0]> = {}) {
  return {
    key: k,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    repeat: false,
    target: null,
    ...extra,
  };
}

function element(tagName: string, role: string | null = null, editable = false): EventTarget {
  return { tagName, isContentEditable: editable, getAttribute: () => role } as unknown as EventTarget;
}

describe('welcomeShortcut', () => {
  it('maps 1 to 3 to the starts and S to skip', () => {
    expect(welcomeShortcut(key('1'), 3)).toEqual({ kind: 'start', index: 0 });
    expect(welcomeShortcut(key('3'), 3)).toEqual({ kind: 'start', index: 2 });
    expect(welcomeShortcut(key('s'), 3)).toEqual({ kind: 'skip' });
  });

  it('ignores numbers past the starts and other keys', () => {
    expect(welcomeShortcut(key('4'), 3)).toBeNull();
    expect(welcomeShortcut(key('0'), 3)).toBeNull();
    expect(welcomeShortcut(key('Enter'), 3)).toBeNull();
  });

  it('never fires with a modifier held or on a repeat', () => {
    for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey', 'repeat'] as const) {
      expect(welcomeShortcut(key('1', { [mod]: true }), 3)).toBeNull();
    }
  });

  it('never fires while typing', () => {
    expect(welcomeShortcut(key('1', { target: element('INPUT') }), 3)).toBeNull();
    expect(welcomeShortcut(key('s', { target: element('textarea') }), 3)).toBeNull();
    expect(welcomeShortcut(key('2', { target: element('DIV', null, true) }), 3)).toBeNull();
    expect(welcomeShortcut(key('2', { target: element('DIV', 'combobox') }), 3)).toBeNull();
    expect(welcomeShortcut(key('2', { target: element('A') }), 3)).toEqual({ kind: 'start', index: 1 });
  });
});
