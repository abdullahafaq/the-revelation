'use client';

import { useEffect, useRef } from 'react';
import { useToast } from '@/components/ui/Toast';
import { useAccount } from '@/lib/account/AccountProvider';
import { useSync } from '@/lib/account/SyncProvider';
import type { AccountCopy } from '@/lib/account/sync-text';

/**
 * Tells the reader how sign-in went, and when a session ran out, once each. Held while the sync
 * sheet may open or is open: a toast sits under an open sheet, where nobody would see it.
 */
export function AccountToasts({ copy }: { copy: AccountCopy }) {
  const { status, flash, expired, clearFlash, clearExpired } = useAccount();
  const { busy } = useSync();
  const toast = useToast();
  // Strict Mode runs the effect twice before the clear lands; the ref keeps it to one toast.
  const told = useRef({ flash: false, expired: false });

  useEffect(() => {
    if (status === 'loading' || busy) return;
    if (flash && !told.current.flash) {
      told.current.flash = true;
      toast({ message: flash === 'signed-in' ? copy.toastSignedIn : copy.toastSignInFailed });
      clearFlash();
    } else if (expired && !told.current.expired) {
      told.current.expired = true;
      toast({ message: copy.toastExpired });
      clearExpired();
    }
  }, [status, busy, flash, expired, toast, clearFlash, clearExpired, copy]);

  return null;
}
