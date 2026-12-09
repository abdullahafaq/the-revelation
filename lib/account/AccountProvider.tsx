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
import { fetchMe, logout } from './api.ts';
import { takeFlash } from './flash.ts';
import { rememberSeen } from './seen.ts';

interface AccountState {
  /** `loading` until `/api/auth/me` answers; treat it as signed out. */
  status: 'loading' | 'signed-out' | 'signed-in';
  firstName: string | null;
  /** An opaque key for this account, only for per-account keys on this device. */
  account: string | null;
  /** The sign-in result `/callback` left, read once on the first load after it. */
  flash: 'signed-in' | 'failed' | null;
  /** True once the session couldn't be refreshed and the reader was signed out for it, until told. */
  expired: boolean;
}

interface Account extends AccountState {
  signOut(): Promise<void>;
  /** Signs out for a session that couldn't be refreshed; does nothing unless signed in. */
  expire(): void;
  /** Marks the flash as shown. */
  clearFlash(): void;
  /** Marks the expiry as told, so a remounted toast host doesn't tell it again. */
  clearExpired(): void;
}

const AccountContext = createContext<Account | null>(null);

export function useAccount(): Account {
  const account = useContext(AccountContext);
  if (!account) throw new Error('useAccount must be used inside <AccountProvider>');
  return account;
}

const INITIAL: AccountState = {
  status: 'loading',
  firstName: null,
  account: null,
  flash: null,
  expired: false,
};

/** Tells the next load's account skeleton which row to stand in for. */
function seen(status: 'in' | 'out'): void {
  let storage: Storage | null = null;
  try {
    storage = window.localStorage;
  } catch {
    // Storage is blocked; the attribute is still set for this page.
  }
  rememberSeen(status, storage, document.documentElement);
}

function signedOut(state: AccountState, expired: boolean): AccountState {
  return { ...state, status: 'signed-out', firstName: null, account: null, expired };
}

/**
 * Renders its children at once in `loading`, so the server HTML and hydration never depend on who
 * is signed in; who that is arrives from `/api/auth/me` after mount.
 */
export function AccountProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AccountState>(INITIAL);
  // One `/me` for the page's life: a second one in flight (Strict Mode's remount) could refresh with
  // a refresh token the first had already rotated, and QF would refuse it (D-038).
  const started = useRef(false);
  // Whether a session is live, read synchronously: a store's late 401 after a chosen sign-out (or a
  // second expiry) must not sign out again or report the session as expired.
  const live = useRef(false);
  // A store that found the session gone while a sign-out was in flight: its expiry was ignored, so
  // a failed sign-out must not hand the reader back a "signed in" page over a store that is dead.
  const signingOut = useRef(false);
  const lostWhileSigningOut = useRef(false);

  const expire = useCallback(() => {
    if (!live.current) {
      if (signingOut.current) lostWhileSigningOut.current = true;
      return;
    }
    live.current = false;
    logout().catch(() => undefined);
    seen('out');
    setState((current) => signedOut(current, true));
  }, []);

  const signOut = useCallback(async () => {
    // Closed before the request, so a store request answered after the cookie is cleared is ignored.
    live.current = false;
    signingOut.current = true;
    lostWhileSigningOut.current = false;
    try {
      await logout();
    } catch (error) {
      if (!lostWhileSigningOut.current) {
        live.current = true;
        throw error;
      }
      // The session is gone either way: finish the sign-out the reader asked for.
      logout().catch(() => undefined);
    } finally {
      signingOut.current = false;
    }
    seen('out');
    setState((current) => signedOut(current, false));
  }, []);

  const clearFlash = useCallback(() => {
    setState((current) => (current.flash === null ? current : { ...current, flash: null }));
  }, []);

  const clearExpired = useCallback(() => {
    setState((current) => (current.expired ? { ...current, expired: false } : current));
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const flash = takeFlash(document);
    void fetchMe().then((me) => {
      seen(me.status === 'signed-in' ? 'in' : 'out');
      if (me.status === 'signed-in') {
        live.current = true;
        setState({ ...me, flash, expired: false });
        return;
      }
      const expired = me.status === 'expired';
      if (expired) logout().catch(() => undefined);
      setState((current) => ({ ...signedOut(current, expired), flash }));
    });
  }, []);

  const value = useMemo<Account>(
    () => ({ ...state, signOut, expire, clearFlash, clearExpired }),
    [state, signOut, expire, clearFlash, clearExpired],
  );
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
