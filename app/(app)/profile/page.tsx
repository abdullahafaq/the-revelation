import type { Metadata } from 'next';
import { AccountRow } from '@/components/account/AccountRow';
import { PaintedHero } from '@/components/layout/PaintedHero';
import { ProfileHero } from '@/components/profile/ProfileHero';
import { ProfilePage } from '@/components/profile/ProfilePage';
import { copy, copyGroup, pageCopy } from '@/lib/content/copy';
import { getLanding } from '@/lib/content/landing';
import { getSite } from '@/lib/content/site';
import { loadChapterSurahs } from '@/lib/profile/load-chapters';

// One static page for everyone: who is signed in is filled in on the client (`/api/auth/me`).
export const dynamic = 'force-static';

// A per-reader page, so it stays out of search.
export const metadata: Metadata = {
  title: pageCopy('nav', 'profile'),
  robots: { index: false, follow: false },
};

export default async function Page() {
  const site = getSite();
  const profile = copyGroup('profile');
  const account = copyGroup('account');
  const here = site.nav.find((item) => item.id === 'profile')?.href ?? '/';
  const signInHref = `${getLanding().links.signIn}?next=${encodeURIComponent(here)}`;
  const chapters = await loadChapterSurahs();

  return (
    <ProfilePage
      copy={{
        pageAria: profile.pageAria,
        tabOverview: profile.tabOverview,
        tabJournal: profile.tabJournal,
        tabBookmarks: profile.tabBookmarks,
        tabSettings: profile.tabSettings,
      }}
      hero={
        <PaintedHero imageKey={site.heroes.profile} size="short" priority>
          <ProfileHero
            copy={{
              guestName: profile.guestName,
              badgeAria: profile.badgeAria,
              bannerKickerInChapter: profile.bannerKickerInChapter,
              bannerKickerComplete: profile.bannerKickerComplete,
              signedInLine: profile.signedInLine,
              signedOutLine: profile.signedOutLine,
              signInButton: profile.signInButton,
              signOutButton: profile.signOutButton,
            }}
            signOutCopy={{ toastSignedOut: account.toastSignedOut, signOutFailed: account.signOutFailed }}
            signInHref={signInHref}
            chapters={chapters}
          />
        </PaintedHero>
      }
      panels={{
        overview: null,
        journal: null,
        bookmarks: null,
        // The account row moves into the Settings panel proper with the rest of Settings.
        settings: (
          <AccountRow
            copy={account}
            loadingLabel={copy('common.loading')}
            signInHref={signInHref}
            credit={{ label: copy('account.dataCredit'), href: site.quranFoundationUrl }}
          />
        ),
      }}
    />
  );
}
