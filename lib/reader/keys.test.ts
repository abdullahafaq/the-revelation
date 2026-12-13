import { describe, expect, it } from 'vitest';
import { ambientKeyAction, readerKeyAction } from './keys.ts';

const press = (
  key: string,
  target: { tagName: string; isContentEditable?: boolean } | null = { tagName: 'BODY' },
  mods = {},
) =>
  readerKeyAction({
    key,
    target: target ? { tagName: target.tagName, isContentEditable: target.isContentEditable ?? false } : null,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    ...mods,
  });

describe('readerKeyAction', () => {
  it('maps the reader shortcuts', () => {
    expect(press(' ')).toBe('toggle');
    expect(press('ArrowRight')).toBe('next');
    expect(press('ArrowLeft')).toBe('prev');
    expect(press('j')).toBe('next');
    expect(press('J')).toBe('next');
    expect(press('k')).toBe('prev');
    expect(press('K')).toBe('prev');
    expect(press('b')).toBe('bookmark');
    expect(press('B')).toBe('bookmark');
    expect(press('t')).toBe('tafsir');
    expect(press('T')).toBe('tafsir');
    expect(press('r')).toBe('recite');
    expect(press('R')).toBe('recite');
    expect(press('?')).toBe('help');
    expect(press('Escape')).toBe('escape');
    expect(press('x')).toBeNull();
    expect(press(' ', null)).toBe('toggle');
  });

  it('leaves keys alone while typing or choosing in a form control', () => {
    for (const tagName of ['TEXTAREA', 'INPUT', 'SELECT']) {
      expect(press(' ', { tagName })).toBeNull();
      expect(press('b', { tagName })).toBeNull();
      expect(press('j', { tagName })).toBeNull();
      expect(press('t', { tagName })).toBeNull();
      expect(press('r', { tagName })).toBeNull();
      expect(press('?', { tagName })).toBeNull();
      expect(press('ArrowRight', { tagName })).toBeNull();
    }
    expect(press('b', { tagName: 'DIV', isContentEditable: true })).toBeNull();
  });

  it('lets space press a focused button or link instead of toggling playback', () => {
    expect(press(' ', { tagName: 'BUTTON' })).toBeNull();
    expect(press(' ', { tagName: 'A' })).toBeNull();
    expect(press('b', { tagName: 'BUTTON' })).toBe('bookmark');
  });

  it('ignores shortcuts with a modifier, so browser and system keys keep working', () => {
    expect(press('b', undefined, { metaKey: true })).toBeNull();
    expect(press('r', undefined, { metaKey: true })).toBeNull();
    expect(press('t', undefined, { ctrlKey: true })).toBeNull();
    expect(press('ArrowLeft', undefined, { altKey: true })).toBeNull();
    expect(press(' ', undefined, { ctrlKey: true })).toBeNull();
  });
});

describe('ambientKeyAction', () => {
  const press = (key: string, tagName: string | null = null) =>
    ambientKeyAction({
      key,
      target: tagName ? { tagName, isContentEditable: false } : null,
      metaKey: false,
      ctrlKey: false,
      altKey: false,
    });

  it('maps its keys in either case', () => {
    expect(['t', 'T', 'b', 'l', 'f', 'i', '?', ' ', 'ArrowRight', 'ArrowLeft'].map((k) => press(k))).toEqual([
      'translation',
      'translation',
      'bookmark',
      'loop',
      'fullscreen',
      'info',
      'help',
      'toggle',
      'next',
      'prev',
    ]);
  });

  it('leaves a focused control its own keys', () => {
    expect(press(' ', 'BUTTON')).toBeNull();
    expect(press('ArrowRight', 'INPUT')).toBeNull();
    expect(press('b', 'SELECT')).toBeNull();
  });
});
