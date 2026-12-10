import { describe, expect, it, vi } from 'vitest';
import { stopMark } from './stop-mark.ts';

describe('stopMark', () => {
  it('is only there on the juz road, for an open stop', () => {
    const juz = { read: {}, toggle: vi.fn() };
    expect(stopMark('rev', 3, juz)).toBeUndefined();
    expect(stopMark('juz', null, juz)).toBeUndefined();
    expect(stopMark('juz', 3, juz)).toBeDefined();
  });

  it('is unknown until the record has loaded', () => {
    expect(stopMark('juz', 3, { read: null, toggle: vi.fn() })?.pressed).toBeNull();
  });

  it('is pressed for a juz in the record, and toggles that juz', () => {
    const toggle = vi.fn();
    const mark = stopMark('juz', 3, { read: { 3: 'x' }, toggle });
    expect(mark?.pressed).toBe(true);
    mark?.onToggle();
    expect(toggle).toHaveBeenCalledWith(3);
    expect(stopMark('juz', 4, { read: { 3: 'x' }, toggle })?.pressed).toBe(false);
  });
});
