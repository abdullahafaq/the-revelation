import type { Metadata } from 'next';
import { AccountRow } from '@/components/account/AccountRow';
import { copy, copyGroup, pageCopy } from '@/lib/content/copy';
import { getLanding } from '@/lib/content/landing';
import { getSite } from '@/lib/content/site';
import styles from './page.module.css';

// One static page for everyone: who is signed in is filled in on the client (`/api/auth/me`).
export const dynamic = 'force-static';

// Kept out of search until the full Profile page lands (M5 PR 4).
export const metadata: Metadata = {
  title: pageCopy('nav', 'profile'),
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  const site = getSite();
  const here = site.nav.find((item) => item.id === 'profile')?.href ?? '/';
  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>{copy('profile.settingsHeading')}</h1>
      <AccountRow
        copy={copyGroup('account')}
        loadingLabel={copy('common.loading')}
        signInHref={`${getLanding().links.signIn}?next=${encodeURIComponent(here)}`}
        credit={{ label: copy('account.dataCredit'), href: site.quranFoundationUrl }}
      />
    </div>
  );
}
