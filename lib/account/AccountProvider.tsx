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

interface AccountState {
  /** `loading` until `/api/auth/me` answers; treat it as signed out. */
  status: 'loading' | 'signed-out' | 'signed-in';
  firstName: string | null;
  /** An opaque key for this account, only for per-account keys on this device. */
  account: string | null;
  /** The sign-in result `/callback` left, read once on the first load after it. */
  flash: 'signed-in' | 'failed' | null;
  /** True once the session couldn't be refreshed and the reader was signed out for it. */
  expired: boolean;
}

interface Account extends AccountState {
  signOut(): Promise<void>;
  /** Signs out for a session that couldn't be refreshed; does nothing unless signed in. */
  expire(): void;
  /** Marks the flash as shown. */
  clearFlash(): void;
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

  const expire = useCallback(() => {
    if (!live.current) return;
    live.current = false;
    logout().catch(() => undefined);
    setState((current) => signedOut(current, true));
  }, []);

  const signOut = useCallback(async () => {
    // Closed before the request, so a store request answered after the cookie is cleared is ignored.
    live.current = false;
    try {
      await logout();
    } catch (error) {
      live.current = true;
      throw error;
    }
    setState((current) => signedOut(current, false));
  }, []);

  const clearFlash = useCallback(() => {
    setState((current) => (current.flash === null ? current : { ...current, flash: null }));
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const flash = takeFlash(document);
    void fetchMe().then((me) => {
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
    () => ({ ...state, signOut, expire, clearFlash }),
    [state, signOut, expire, clearFlash],
  );
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
