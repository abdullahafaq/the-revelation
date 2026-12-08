const DEFAULT_DURATION_MS = 4000;
/** A toast with an action (Undo) stays longer so there's time to reach it (WCAG 2.2.1). */
const ACTION_DURATION_MS = 8000;

export interface ToastInput {
  message: string;
  action?: { label: string; onAction(): void };
  durationMs?: number;
}

interface ToastItem extends ToastInput {
  id: number;
  durationMs: number;
}

export interface ToastState {
  current: ToastItem | null;
  nextId: number;
}

export type ToastAction = { type: 'show'; input: ToastInput } | { type: 'dismiss'; id: number };

export const initialToastState: ToastState = { current: null, nextId: 1 };

/** One toast at a time: a new one replaces the current one, and a stale dismiss (an old timer) is ignored. */
export function toastReducer(state: ToastState, action: ToastAction): ToastState {
  if (action.type === 'show') {
    const item: ToastItem = {
      ...action.input,
      id: state.nextId,
      durationMs: action.input.durationMs ?? (action.input.action ? ACTION_DURATION_MS : DEFAULT_DURATION_MS),
    };
    return { current: item, nextId: state.nextId + 1 };
  }
  if (state.current?.id !== action.id) return state;
  return { ...state, current: null };
}

/** Time left on a toast's timer after it was paused (hover or focus). */
export function remainingAfterPause(remainingMs: number, startedAt: number, now: number): number {
  return Math.max(0, remainingMs - (now - startedAt));
}
