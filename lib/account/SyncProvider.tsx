'use client';

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSyncStores } from '@/lib/progress/ProgressProvider';
import {
  applySync,
  isEmptyPlan,
  planSync,
  readSyncSide,
  type SyncPlan,
  type SyncResult,
} from '@/lib/progress/sync';
import { useAccount } from './AccountProvider.tsx';
import { markOffered, wasOffered } from './sync-offer.ts';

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
  bringAcross(): Promise<SyncResult | null>;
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
 * per account. Signed in and already offered, it only checks when the profile's row asks, so an
 * ordinary page load costs no extra Quran ID calls.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const { status, account } = useAccount();
  const { local, quranId } = useSyncStores();
  const [plan, setPlan] = useState<SyncPlan | null>(null);
  const [sheetPlan, setSheetPlan] = useState<SyncPlan | null>(null);
  // The account whose first check has finished; until it matches, toasts wait for the sheet.
  const [checkedFor, setCheckedFor] = useState<string | null>(null);
  const [wanted, setWanted] = useState(false);
  const [round, setRound] = useState(0);

  // `round` re-runs the check after a sync, when the account has more than it had.
  // biome-ignore lint/correctness/useExhaustiveDependencies: round is the trigger, not a value read here.
  useEffect(() => {
    if (status !== 'signed-in' || account === null || quranId === null) {
      setPlan(null);
      setSheetPlan(null);
      return;
    }
    const offered = wasOffered(browserStorage(), account);
    if (offered && !wanted) {
      setCheckedFor(account);
      return;
    }
    let live = true;
    void Promise.all([readSyncSide(local), readSyncSide(quranId)])
      .then(([mine, theirs]) => planSync(mine, theirs))
      .then(
        (next) => {
          if (!live) return;
          const bring = isEmptyPlan(next) ? null : next;
          setPlan(bring);
          // Only the first check opens the sheet; a re-check after a sync leaves it as it is.
          if (bring && !offered) setSheetPlan((open) => open ?? bring);
        },
        () => {
          // Quran ID unreachable: no offer and no row this time; the next page load asks again.
          if (live) setPlan(null);
        },
      )
      .finally(() => {
        if (live) setCheckedFor(account);
      });
    return () => {
      live = false;
    };
  }, [status, account, local, quranId, wanted, round]);

  const openSheet = useCallback(() => setSheetPlan(plan), [plan]);

  const closeSheet = useCallback(() => {
    if (account !== null) markOffered(browserStorage(), account);
    setSheetPlan(null);
  }, [account]);

  const bringAcross = useCallback(async () => {
    if (!sheetPlan || !quranId) return null;
    const result = await applySync(sheetPlan, quranId);
    setRound((n) => n + 1);
    return result;
  }, [sheetPlan, quranId]);

  const wantPlan = useCallback(() => setWanted(true), []);

  const sheetOpen = sheetPlan !== null && status === 'signed-in';
  const busy = sheetOpen || (status === 'signed-in' && account !== checkedFor);

  const value = useMemo<Sync>(
    () => ({ plan, sheetPlan, sheetOpen, busy, wantPlan, openSheet, closeSheet, bringAcross }),
    [plan, sheetPlan, sheetOpen, busy, wantPlan, openSheet, closeSheet, bringAcross],
  );
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}
