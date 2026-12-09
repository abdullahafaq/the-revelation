'use client';

import { useAccount } from '@/lib/account/AccountProvider';

interface SignInNoteProps {
  /** Null until sign-in exists (site.json → signIn): the note is then plain text. */
  signInHref: string | null;
  signInNote: string;
  signedInNote: string;
  linkClassName: string | undefined;
}

/** The Quran ID note under the bento: an invitation, or, once signed in, a quiet confirmation. */
export function SignInNote({ signInHref, signInNote, signedInNote, linkClassName }: SignInNoteProps) {
  const { status } = useAccount();
  if (status === 'signed-in') return signedInNote;
  if (!signInHref) return signInNote;
  return (
    // Sign-in is an API route that redirects to Quran ID, so a plain link, not client navigation.
    <a href={signInHref} className={linkClassName}>
      {signInNote} <span aria-hidden="true">→</span>
    </a>
  );
}
