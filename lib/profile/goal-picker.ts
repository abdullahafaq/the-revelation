import type { SharedGoal } from '@/lib/goals/qf-goal';
import { GoalConflict, type QuranIdStore } from '@/lib/progress/quran-id-store';
import type { Goal, ProgressStore } from '@/lib/progress/types';
import {
  clampMonths,
  GOAL_MONTHS_DEFAULT,
  type GoalRowState,
  goalConfirm,
  showsQuranIdGoal,
} from './goal-flow.ts';

/** Long enough for a reader to finish stepping, so Quran ID gets one write, not one per press. */
const ACCOUNT_DELAY_MS = 800;

type Choice = SharedGoal | { kind: 'own' };
type Confirm = 'replace' | 'remove';
type AccountWrite = { kind: 'save'; goal: SharedGoal } | { kind: 'remove' } | { kind: 'skip' };

/** The last save's outcome; null before any, and while one is on its way. */
type GoalStatus = 'saved-account' | 'saved-device' | 'failed' | 'conflict' | null;

export interface GoalPickerView {
  /** This device's choice has been read. */
  loaded: boolean;
  checked: Goal['kind'] | null;
  months: number;
  /** The months stepper shows under the row. */
  stepper: boolean;
  /** "A goal from Quran ID": a goal there this device has no choice for. */
  fromQuranId: boolean;
  confirm: Confirm | null;
  status: GoalStatus;
  /** The last save didn't reach Quran ID and can be sent again. */
  canRetry: boolean;
}

export interface GoalPicker {
  /** The same object until something changes, for `useSyncExternalStore`. */
  view(): GoalPickerView;
  subscribe(listener: () => void): () => void;
  pick(kind: Goal['kind']): void;
  /** On this device at once; to Quran ID once the reader stops stepping, not on every press. */
  setMonths(months: number): void;
  confirm(): void;
  keep(): void;
  /** Sends the latest choice to Quran ID again after a failed save. */
  retry(): void;
  /** Sends a Quran ID write still waiting out the pause at once; the row is going away. */
  dispose(): void;
}

interface Options {
  store: Pick<ProgressStore, 'getGoal' | 'setGoal'>;
  /** Null when signed out: then Quran ID is never asked or written. */
  account: Pick<QuranIdStore, 'hasAccountGoal' | 'saveAccountGoal' | 'removeAccountGoal'> | null;
}

interface Write {
  seq: number;
  account: AccountWrite;
}

/**
 * The reading goal row's flow: each choice is the reader's, so it lands on this device at once and
 * stays there whatever Quran ID says; Quran ID then gets the newest choice, one write at a time.
 */
export function createGoalPicker({ store, account }: Options): GoalPicker {
  const signedIn = account !== null;
  const listeners = new Set<() => void>();
  let loaded = false;
  let device: Goal | null = null;
  let accountHasGoal: boolean | null = null;
  let months = GOAL_MONTHS_DEFAULT;
  // A pick waiting on the reader's confirm, or (null confirm) on Quran ID: until it says whether it
  // holds a goal, or until the write in flight lands, so a confirm is judged on what it holds then.
  let pending: { choice: Choice; confirm: Confirm | null } | null = null;
  let status: GoalStatus = null;
  let seq = 0;
  let latest: Write | null = null;
  // The stepper's Quran ID write, waiting out the pause.
  let timer: ReturnType<typeof setTimeout> | null = null;
  let due: Write | null = null;
  let accountBusy = false;
  let accountNext: Write | null = null;
  let disposed = false;
  let snapshot = build();

  function row(): GoalRowState {
    return { device, accountHasGoal, signedIn };
  }

  function build(): GoalPickerView {
    return {
      loaded,
      checked: pending?.choice.kind ?? device?.kind ?? null,
      months,
      stepper: pending === null && device?.kind === 'months',
      fromQuranId: pending === null && showsQuranIdGoal(row()),
      confirm: pending?.confirm ?? null,
      status,
      canRetry: status === 'failed' && pending === null && latest !== null && latest.account.kind !== 'skip',
    };
  }

  function emit() {
    if (disposed) return;
    snapshot = build();
    for (const listener of listeners) listener();
  }

  function settle(write: Write, outcome: Exclude<GoalStatus, null>) {
    // An older write finishing says nothing about the choice on screen.
    if (write.seq === seq) status = outcome;
    emit();
  }

  /** Decides a held pick once Quran ID has said what it holds and nothing is on its way there. */
  function release() {
    const held = pending;
    if (disposed || !held || held.confirm !== null || accountHasGoal === null || accountBusy) return;
    pending = null;
    decide(held.choice);
  }

  function sendAccount(write: Write) {
    accountNext = write;
    if (accountBusy || account === null) return;
    accountBusy = true;
    // Started a tick later, so picks made in one go send only the last.
    void Promise.resolve().then(async () => {
      // A newer choice made while one is in flight replaces any waiting behind it, so a stale
      // choice never reaches Quran ID after a newer one.
      while (accountNext) {
        const job = accountNext;
        accountNext = null;
        try {
          if (job.account.kind === 'save') await account.saveAccountGoal(job.account.goal);
          else await account.removeAccountGoal();
          accountHasGoal = job.account.kind === 'save';
          settle(job, 'saved-account');
        } catch (error) {
          settle(job, error instanceof GoalConflict ? 'conflict' : 'failed');
        }
      }
      accountBusy = false;
      release();
      emit();
    });
  }

  function clearTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    due = null;
  }

  /** Sends the stepper's waiting write now, rather than dropping it: it is the reader's choice. */
  function flushTimer() {
    const job = due;
    clearTimer();
    if (job) sendAccount(job);
  }

  function commit(choice: Choice, accountWrite: AccountWrite, debounce: boolean) {
    pending = null;
    if (choice.kind === 'months') months = choice.months;
    device = { ...choice, createdAt: new Date().toISOString() };
    // This device first, at once: a reload a moment later still finds the reader's choice.
    // Its store keeps what it can and never rejects.
    void store.setGoal(device).catch(() => undefined);
    status = null;
    seq += 1;
    const job: Write = { seq, account: accountWrite };
    latest = job;
    if (accountWrite.kind === 'skip') {
      // Nothing for Quran ID; a write already on its way there still goes, so it ends on the
      // reader's last shared choice.
      flushTimer();
      settle(job, 'saved-device');
      return;
    }
    // A newer shared choice takes the place of one still waiting out the pause.
    clearTimer();
    if (debounce) {
      due = job;
      timer = setTimeout(flushTimer, ACCOUNT_DELAY_MS);
    } else sendAccount(job);
    emit();
  }

  function saveTo(choice: Choice): AccountWrite {
    return signedIn && choice.kind !== 'own' ? { kind: 'save', goal: choice } : { kind: 'skip' };
  }

  function decide(choice: Choice) {
    const confirm = goalConfirm(row(), choice.kind);
    if (confirm) {
      pending = { choice, confirm };
      emit();
      return;
    }
    commit(choice, saveTo(choice), false);
  }

  /** Whether a pick must wait before it is judged: own pace may need the remove confirm. */
  function mustWait(choice: Choice): boolean {
    if (!signedIn) return false;
    if (accountHasGoal === null) return true;
    // A goal on its way to Quran ID would be left there unconfirmed if own pace were judged now.
    return choice.kind === 'own' && (accountBusy || timer !== null);
  }

  void store
    .getGoal()
    .catch(() => null)
    .then((goal) => {
      device = goal;
      if (goal?.kind === 'months') months = goal.months;
      loaded = true;
      emit();
    });

  if (account) {
    void account
      .hasAccountGoal()
      // Unknown counts as none: a confirm only ever holds back a save, and saving is never blocked.
      .catch(() => false)
      .then((has) => {
        if (accountHasGoal === null) accountHasGoal = has;
        release();
        emit();
      });
  }

  return {
    view: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    pick(kind) {
      if (!loaded) return;
      if (kind === (pending?.choice.kind ?? device?.kind)) return;
      // Back to what this device already holds: drop the waiting pick, nothing to save.
      if (pending && kind === device?.kind) {
        pending = null;
        emit();
        return;
      }
      const choice: Choice = kind === 'months' ? { kind, months } : { kind };
      if (mustWait(choice)) {
        // What is on its way to Quran ID still goes (the stepper's at once), so Quran ID ends on
        // what this device holds; own pace is judged once it has landed.
        pending = { choice, confirm: null };
        flushTimer();
        emit();
        return;
      }
      decide(choice);
    },
    setMonths(value) {
      if (pending !== null || device?.kind !== 'months') return;
      const next = clampMonths(value);
      if (next === device.months) return;
      const choice = { kind: 'months', months: next } as const;
      commit(choice, saveTo(choice), true);
    },
    confirm() {
      if (!pending?.confirm) return;
      const { choice, confirm } = pending;
      commit(choice, confirm === 'remove' ? { kind: 'remove' } : saveTo(choice), false);
    },
    keep() {
      if (!pending?.confirm) return;
      // Keeping the goal on Quran ID still sets own pace here; keeping it instead of a replace saves nothing.
      if (pending.confirm === 'remove') commit(pending.choice, { kind: 'skip' }, false);
      else {
        pending = null;
        emit();
      }
    },
    retry() {
      if (!snapshot.canRetry || latest === null) return;
      status = null;
      emit();
      sendAccount(latest);
    },
    dispose() {
      flushTimer();
      disposed = true;
      listeners.clear();
    },
  };
}
