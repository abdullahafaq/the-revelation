import { describe, expect, it } from 'vitest';
import { endSignWidth, signWidth, stopLabelWidth } from './label-width.ts';

describe('stopLabelWidth', () => {
  it('adds the label padding to the measured text', () => {
    expect(stopLabelWidth({ text: 100, book: false, current: false })).toBe(130);
  });

  it('makes room for the book icon and the current stop tag', () => {
    expect(stopLabelWidth({ text: 100, book: true, current: false })).toBe(148);
    expect(stopLabelWidth({ text: 100, book: true, current: true })).toBe(212);
  });
});

describe('signWidth', () => {
  it('pads the name and keeps a minimum board width', () => {
    expect(signWidth(80)).toBe(100);
    expect(signWidth(10)).toBe(52);
  });
});

describe('endSignWidth', () => {
  it("keeps the road's last signpost at least as wide as the board's", () => {
    expect(endSignWidth(30)).toBe(78);
    expect(endSignWidth(80)).toBe(100);
  });
});
