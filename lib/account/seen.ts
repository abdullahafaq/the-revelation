/**
 * `rv:v1:account:seen` = `'in'` or `'out'`: whether `/api/auth/me` last found this device signed in.
 * Only a hint for the account card's skeleton, copied onto `<html data-account>` before the first
 * paint (lib/account/prepaint-script.ts); nothing else is ever kept under it, and nothing trusts it.
 */
export const ACCOUNT_SEEN_KEY = 'rv:v1:account:seen';

export const ACCOUNT_SEEN_ATTRIBUTE = 'data-account';

type AccountSeen = 'in' | 'out';

/** Kept for the next load and set on the page now, so a later client navigation's skeleton fits too. */
export function rememberSeen(seen: AccountSeen, storage: Storage | null, root: Element | null): void {
  root?.setAttribute(ACCOUNT_SEEN_ATTRIBUTE, seen);
  try {
    storage?.setItem(ACCOUNT_SEEN_KEY, seen);
  } catch {
    // Not kept: the next load's skeleton takes the signed-out shape, which costs a shift, nothing more.
  }
}
