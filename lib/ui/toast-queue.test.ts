import { describe, expect, it } from 'vitest';
import { initialToastState, remainingAfterPause, toastReducer } from './toast-queue.ts';

describe('toastReducer', () => {
  it('shows a toast with the default duration', () => {
    const state = toastReducer(initialToastState, { type: 'show', input: { message: 'a' } });
    expect(state.current?.durationMs).toBe(4000);
  });

  it('keeps a toast with an action up longer than a plain one', () => {
    const plain = toastReducer(initialToastState, { type: 'show', input: { message: 'a' } });
    const withUndo = toastReducer(initialToastState, {
      type: 'show',
      input: { message: 'a', action: { label: 'Undo', onAction: () => {} } },
    });
    expect(withUndo.current?.durationMs).toBeGreaterThan(plain.current?.durationMs ?? 0);
  });

  it('replaces the current toast with a new one', () => {
    const first = toastReducer(initialToastState, { type: 'show', input: { message: 'a' } });
    const second = toastReducer(first, { type: 'show', input: { message: 'b', durationMs: 1000 } });
    expect(second.current?.message).toBe('b');
    expect(second.current?.durationMs).toBe(1000);
    expect(second.current?.id).not.toBe(first.current?.id);
  });

  it('dismisses the current toast', () => {
    const shown = toastReducer(initialToastState, { type: 'show', input: { message: 'a' } });
    const id = shown.current?.id ?? -1;
    expect(toastReducer(shown, { type: 'dismiss', id }).current).toBeNull();
  });

  it("ignores a dismiss from a replaced toast's timer", () => {
    const first = toastReducer(initialToastState, { type: 'show', input: { message: 'a' } });
    const staleId = first.current?.id ?? -1;
    const second = toastReducer(first, { type: 'show', input: { message: 'b' } });
    expect(toastReducer(second, { type: 'dismiss', id: staleId }).current?.message).toBe('b');
  });
});

describe('remainingAfterPause', () => {
  it('subtracts the time already run', () => {
    expect(remainingAfterPause(4000, 1000, 2500)).toBe(2500);
  });

  it('never goes below zero', () => {
    expect(remainingAfterPause(4000, 0, 9000)).toBe(0);
  });
});
