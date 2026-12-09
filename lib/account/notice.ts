interface NoticeInput {
  status: 'loading' | 'signed-out' | 'signed-in';
  /** The sync check is running or its sheet is open: a toast would sit under it. */
  busy: boolean;
  flash: 'signed-in' | 'failed' | null;
  expired: boolean;
}

/**
 * What the account has to tell the reader now, if anything. A "signed in" still held for the sync
 * check is dropped once the reader is signed out: it would land on top of "Signed out".
 */
export function accountNotice({
  status,
  busy,
  flash,
  expired,
}: NoticeInput): 'signed-in' | 'failed' | 'expired' | 'drop' | null {
  if (flash === 'signed-in' && status === 'signed-out') return 'drop';
  if (status === 'loading' || busy) return null;
  if (flash) return flash;
  return expired ? 'expired' : null;
}
