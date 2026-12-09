import { describe, expect, it } from 'vitest';
import { endSignWidth, mobileStopLabelWidth, signWidth, stopLabelWidth } from './label-width.ts';

describe('stopLabelWidth', () => {
  it('adds the label padding to the measured text', () => {
    expect(stopLabelWidth({ text: 100, book: false, current: false })).toBe(130);
  });

  it('makes room for the book icon and the current stop tag', () => {
    expect(stopLabelWidth({ text: 100, book: true, current: false })).toBe(148);
    expect(stopLabelWidth({ text: 100, book: true, current: true })).toBe(212);
  });

  it("is as wide as a juz's range line when that is wider", () => {
    expect(stopLabelWidth({ text: 100, book: false, current: false, sub: 200 })).toBe(220);
    expect(stopLabelWidth({ text: 100, book: false, current: false, sub: 50 })).toBe(130);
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

  it("keeps the juz road's last signpost at the board's narrower width", () => {
    expect(endSignWidth(30, 'juz')).toBe(70);
    expect(endSignWidth(80, 'juz')).toBe(100);
  });
});

describe('mobileStopLabelWidth', () => {
  const none = { book: false, current: false };
  it("pads the name line with the board's mobile padding", () => {
    expect(mobileStopLabelWidth({ ...none, text: 100, arabic: 40 })).toBe(122);
  });

  it('makes room for the book icon and the tag on the name line', () => {
    expect(mobileStopLabelWidth({ text: 100, arabic: 40, book: true, current: true })).toBe(204);
  });

  it('is as wide as the Arabic line when that is wider', () => {
    expect(mobileStopLabelWidth({ ...none, text: 30, arabic: 90 })).toBe(112);
  });

  it("is as wide as a juz's range line when that is wider", () => {
    expect(mobileStopLabelWidth({ ...none, text: 50, arabic: 40, sub: 150 })).toBe(170);
  });

  it("keeps the board's minimum", () => {
    expect(mobileStopLabelWidth({ ...none, text: 10, arabic: 10 })).toBe(60);
  });
});
