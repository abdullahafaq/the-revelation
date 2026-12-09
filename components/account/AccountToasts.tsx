'use client';

import { useEffect, useRef } from 'react';
import { useToast } from '@/components/ui/Toast';
import { useAccount } from '@/lib/account/AccountProvider';
import { accountNotice } from '@/lib/account/notice';
import { useSync } from '@/lib/account/SyncProvider';
import type { AccountCopy } from '@/lib/account/sync-text';

/**
 * Tells the reader how sign-in went, and when a session ran out, once each. Held while the sync
 * sheet may open or is open: a toast sits under an open sheet, where nobody would see it. A held
 * "signed in" is dropped if the reader signs out first, so only "Signed out" shows.
 */
export function AccountToasts({ copy }: { copy: AccountCopy }) {
  const { status, flash, expired, clearFlash, clearExpired } = useAccount();
  const { busy } = useSync();
  const toast = useToast();
  // Strict Mode runs the effect twice before the clear lands; the ref keeps it to one toast.
  const told = useRef({ flash: false, expired: false });

  useEffect(() => {
    const notice = accountNotice({ status, busy, flash, expired });
    if (notice === 'drop') {
      told.current.flash = true;
      clearFlash();
    } else if ((notice === 'signed-in' || notice === 'failed') && !told.current.flash) {
      told.current.flash = true;
      toast({ message: notice === 'signed-in' ? copy.toastSignedIn : copy.toastSignInFailed });
      clearFlash();
    } else if (notice === 'expired' && !told.current.expired) {
      told.current.expired = true;
      toast({ message: copy.toastExpired });
      clearExpired();
    }
  }, [status, busy, flash, expired, toast, clearFlash, clearExpired, copy]);

  return null;
}
