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
  expire(): void;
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

  const expire = useCallback(() => {
    logout().catch(() => undefined);
    setState((current) => signedOut(current, true));
  }, []);

  const signOut = useCallback(async () => {
    await logout();
    setState((current) => signedOut(current, false));
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const flash = takeFlash(document);
    void fetchMe().then((me) => {
      if (me.status === 'signed-in') return setState({ ...me, flash, expired: false });
      if (me.status === 'expired') expire();
      else setState((current) => signedOut(current, false));
      setState((current) => ({ ...current, flash }));
    });
  }, [expire]);

  const value = useMemo<Account>(() => ({ ...state, signOut, expire }), [state, signOut, expire]);
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
