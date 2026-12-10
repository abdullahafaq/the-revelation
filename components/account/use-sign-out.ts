'use client';

import { useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { useAccount } from '@/lib/account/AccountProvider';
import type { AccountCopy } from '@/lib/account/sync-text';

/** Signs the reader out and says how it went; shared by every Sign out button. */
export function useSignOut(copy: Pick<AccountCopy, 'toastSignedOut' | 'signOutFailed'>) {
  const { signOut } = useAccount();
  const toast = useToast();
  const [leaving, setLeaving] = useState(false);

  const leave = async () => {
    setLeaving(true);
    try {
      await signOut();
      toast({ message: copy.toastSignedOut });
    } catch {
      toast({ message: copy.signOutFailed });
    } finally {
      setLeaving(false);
    }
  };

  return { leave, leaving };
}
