'use client';

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useSyncStores } from '@/lib/progress/ProgressProvider';
import { applySync, checkSync, type SyncPlan, type SyncResult } from '@/lib/progress/sync';
import { useAccount } from './AccountProvider.tsx';
import {
  afterSync,
  checkedFingerprint,
  markChecked,
  markOffered,
  nextCheck,
  type RetryHint,
  retryHint,
  rowPlan,
  wasOffered,
} from './sync-offer.ts';

interface SyncOutcome {
  result: SyncResult;
  /** Where to try again, from the check made right after: the profile only if its row will show. */
  retry: RetryHint;
}

interface Sync {
  /** What this device would bring across; null while unknown, signed out or nothing to bring. */
  plan: SyncPlan | null;
  /** The plan as it was when the sheet opened, so its text holds still while it works. */
  sheetPlan: SyncPlan | null;
  sheetOpen: boolean;
  /** The first check after sign-in is running, or the sheet is up: hold toasts until it's over. */
  busy: boolean;
  /** The profile's row asks for the plan even once the sheet has been offered. */
  wantPlan(): void;
  openSheet(): void;
  /** Closing it by any route counts as offered: it isn't offered again on this device. */
  closeSheet(): void;
  /** `onProgress` hears how many writes have been tried, out of the whole plan, after each one. */
  bringAcross(onProgress?: (tried: number, total: number) => void): Promise<SyncOutcome | null>;
}

const SyncContext = createContext<Sync | null>(null);

export function useSync(): Sync {
  const sync = useContext(SyncContext);
  if (!sync) throw new Error('useSync must be used inside <SyncProvider>');
  return sync;
}

function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Compares this device's progress with the account after sign-in and offers the difference once
 * per account. Page loads stay cheap: once the sheet has been offered, only the profile's row asks
 * for a check, and the row always reads the account, even after a load's check that skipped it.
 * Before that, this device's side is read first, and Quran ID is asked only when
 * there is something here to bring and it has changed since a check last found nothing to bring
 * (a plan that is empty never opens the sheet, so it would otherwise be checked on every load).
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const { status, account } = useAccount();
  const { local, quranId } = useSyncStores();
  const [plan, setPlan] = useState<SyncPlan | null>(null);
  const [sheetPlan, setSheetPlan] = useState<SyncPlan | null>(null);
  // The account whose first check has finished; until it matches, toasts wait for the sheet.
  const [checkedFor, setCheckedFor] = useState<string | null>(null);
  const [wanted, setWanted] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // The check last started: a later run of the effect under the same key (Strict Mode, the row
  // asking again) leaves one in flight alone rather than cancel it and read everything again.
  const started = useRef<string | null>(null);
  // The last check couldn't reach Quran ID: the row asks again when it next appears.
  const unreachable = useRef(false);
  // Only the newest check may land; a sign-out makes any in flight stale.
  const latest = useRef(0);

  useEffect(() => {
    if (status !== 'signed-in' || account === null || quranId === null) {
      started.current = null;
      latest.current += 1;
      setPlan(null);
      setSheetPlan(null);
      return;
    }
    const storage = browserStorage();
    const offered = wasOffered(storage, account);
    const step = nextCheck({ account, attempt, wanted, offered, started: started.current });
    if (step.kind === 'running') return;
    if (step.kind === 'none') {
      setCheckedFor(account);
      return;
    }
    started.current = step.key;
    latest.current += 1;
    const id = latest.current;
    const current = () => latest.current === id;
    const known = step.trustFingerprint ? checkedFingerprint(storage, account) : null;
    void checkSync(local, quranId, known)
      .then(
        ({ plan: next, fingerprint }) => {
          if (!current()) return;
          unreachable.current = false;
          const bring = rowPlan(next);
          markChecked(storage, account, bring ? null : fingerprint);
          setPlan(bring);
          if (bring && !offered) setSheetPlan((open) => open ?? bring);
        },
        () => {
          // Quran ID unreachable: no offer and no row this time; the next page load, or the row
          // appearing again, asks again.
          if (!current()) return;
          unreachable.current = true;
          setPlan(null);
        },
      )
      .finally(() => {
        if (current()) setCheckedFor(account);
      });
  }, [status, account, local, quranId, wanted, attempt]);

  const openSheet = useCallback(() => setSheetPlan(plan), [plan]);

  const closeSheet = useCallback(() => {
    if (account !== null) markOffered(browserStorage(), account);
    setSheetPlan(null);
  }, [account]);

  const bringAcross = useCallback(
    async (onProgress?: (tried: number, total: number) => void) => {
      if (!sheetPlan || !quranId || account === null) return null;
      const result = await applySync(sheetPlan, quranId, onProgress);
      latest.current += 1;
      const id = latest.current;
      const next = afterSync(result);
      if (next !== 'recheck') {
        // A dead Quran ID costs the one failed write: the row reads the account when it next appears.
        if (next === 'unreachable') unreachable.current = true;
        setPlan(null);
        return { result, retry: 'later' as const };
      }
      // Checked again here rather than left to the effect, so the sheet knows whether the profile's
      // row will be there before it points the reader at it.
      const storage = browserStorage();
      const row = await checkSync(local, quranId, null).then(
        ({ plan: next, fingerprint }) => {
          unreachable.current = false;
          const bring = rowPlan(next);
          markChecked(storage, account, bring ? null : fingerprint);
          return bring;
        },
        () => {
          unreachable.current = true;
          return null;
        },
      );
      if (latest.current === id) setPlan(row);
      return { result, retry: retryHint(row) };
    },
    [sheetPlan, quranId, local, account],
  );

  const wantPlan = useCallback(() => {
    setWanted(true);
    if (unreachable.current) {
      unreachable.current = false;
      setAttempt((n) => n + 1);
    }
  }, []);

  const sheetOpen = sheetPlan !== null && status === 'signed-in';
  const busy = sheetOpen || (status === 'signed-in' && account !== checkedFor);

  const value = useMemo<Sync>(
    () => ({ plan, sheetPlan, sheetOpen, busy, wantPlan, openSheet, closeSheet, bringAcross }),
    [plan, sheetPlan, sheetOpen, busy, wantPlan, openSheet, closeSheet, bringAcross],
  );
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}
