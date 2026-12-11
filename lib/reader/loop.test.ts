import { describe, expect, it } from 'vitest';
import { createLoop, evaluateLoopBoundary, formatLoopStatus } from './loop.ts';

describe('reader loop controller', () => {
  it('clamps and orders start/end ayahs', () => {
    expect(createLoop(10, 4, 3, 7)).toEqual({
      startAyah: 4,
      endAyah: 7,
      repeat: 3,
      currentPass: 1,
    });
    expect(createLoop(0, 2, 'infinite', 10)).toEqual({
      startAyah: 1,
      endAyah: 2,
      repeat: 'infinite',
      currentPass: 1,
    });
  });

  it('seeks back to start until the final finite pass finishes', () => {
    let loop = createLoop(1, 4, 3, 110);
    expect(evaluateLoopBoundary(loop, 5000, 9000)).toEqual({ action: 'none' });

    const pass2 = evaluateLoopBoundary(loop, 9000, 9000);
    expect(pass2).toEqual({ action: 'seek-start', nextLoop: { ...loop, currentPass: 2 } });
    if (pass2.action === 'seek-start') loop = pass2.nextLoop;

    const pass3 = evaluateLoopBoundary(loop, 9100, 9000);
    expect(pass3).toEqual({ action: 'seek-start', nextLoop: { ...loop, currentPass: 3 } });
    if (pass3.action === 'seek-start') loop = pass3.nextLoop;

    expect(evaluateLoopBoundary(loop, 9000, 9000)).toEqual({ action: 'finish' });
  });

  it('never finishes when repeat is infinite', () => {
    const loop = createLoop(1, 1, 'infinite', 7);
    const next = evaluateLoopBoundary(loop, 4000, 4000);
    expect(next).toEqual({ action: 'seek-start', nextLoop: { ...loop, currentPass: 2 } });
  });

  it('formats finite and infinite loop status labels', () => {
    const templates = { finite: 'Loop {pass} of {total} · {range}', infinite: 'Loop ∞ · {range}' };
    expect(formatLoopStatus({ startAyah: 1, endAyah: 4, repeat: 5, currentPass: 2 }, 18, templates)).toBe(
      'Loop 2 of 5 · 18:1–18:4',
    );
    expect(
      formatLoopStatus({ startAyah: 10, endAyah: 10, repeat: 'infinite', currentPass: 1 }, 18, templates),
    ).toBe('Loop ∞ · 18:10');
  });
});
