import type { Metadata, Viewport } from 'next';
import type { CSSProperties } from 'react';
import { preload } from 'react-dom';
import { Logo } from '@/components/layout/Logo';
import { WelcomeBackdrop } from '@/components/welcome/WelcomeBackdrop';
import { WelcomeScreen, type WelcomeStart } from '@/components/welcome/WelcomeScreen';
import { copy } from '@/lib/content/copy';
import { getImage } from '@/lib/content/images';
import { getLanding } from '@/lib/content/landing';
import { getRevelationOrder } from '@/lib/content/revelation-order';
import { getSite } from '@/lib/content/site';
import { loadStartNames } from '@/lib/onboarding/load-start-names';
import { readerHref } from '@/lib/quran/route-params';
import { HIDDEN_PAGES } from '@/lib/routes/hidden-pages';
import { pageMetadata } from '@/lib/seo/metadata';

// Hourly, like the landing page: the two surah names come from QF, and a QF outage heals within the hour (D-104).
export const revalidate = 3600;

const BACKDROP = 'scene.hero-dawn';
const MUSHAF_FIRST = 1;

export const metadata: Metadata = pageMetadata({
  title: copy('onboarding.metaTitle'),
  description: copy('onboarding.metaDescription'),
  path: '/welcome',
  robots: { index: false, follow: true },
});

export const viewport: Viewport = {
  // The phone's browser chrome takes the painting's night sky; cover lets the page reach under the notch.
  themeColor: getImage(BACKDROP).base ?? null,
  viewportFit: 'cover',
};

function thumb(key: string): WelcomeStart['thumb'] {
  const image = getImage(key);
  return {
    src: image.src,
    width: image.width,
    height: image.height,
    base: image.base ?? null,
    focal: image.focal ?? null,
  };
}

export default async function WelcomePage() {
  const site = getSite();
  const landing = getLanding();
  const backdrop = getImage(BACKDROP);
  // White is the kit's style for dark or busy surfaces, which the painting is.
  const quranIdButton = getImage('brand.quran-id-button-white');
  const firstRevealed = getRevelationOrder()[0] ?? 1;
  const names = await loadStartNames([firstRevealed, MUSHAF_FIRST]);
  const name = (n: number) => names.get(n)?.name ?? null;
  const arabic = (n: number) => names.get(n)?.arabic ?? null;

  if (backdrop.portrait) {
    preload(backdrop.src, { as: 'image', fetchPriority: 'high', media: '(min-width: 744px)' });
    preload(backdrop.portrait, { as: 'image', fetchPriority: 'high', media: '(max-width: 743px)' });
  } else {
    preload(backdrop.src, { as: 'image', fetchPriority: 'high' });
  }

  const storyName = name(firstRevealed);
  const mushafName = name(MUSHAF_FIRST);
  const starts: WelcomeStart[] = [
    {
      id: 'story',
      href: readerHref(firstRevealed),
      title: copy('onboarding.storyTitle'),
      sub: copy('onboarding.storySub'),
      starts: storyName
        ? copy('onboarding.storyStarts', { name: storyName, n: firstRevealed })
        : copy('onboarding.storyStartsNoName', { n: firstRevealed }),
      arabic: arabic(firstRevealed),
      recommended: true,
      order: 'rev',
      surah: firstRevealed,
      thumb: thumb('scene.hira-night'),
    },
    {
      id: 'mushaf',
      href: readerHref(MUSHAF_FIRST),
      title: copy('onboarding.mushafTitle'),
      sub: copy('onboarding.mushafSub'),
      starts: mushafName
        ? copy('onboarding.mushafStarts', { name: mushafName, n: MUSHAF_FIRST })
        : copy('onboarding.mushafStartsNoName', { n: MUSHAF_FIRST }),
      arabic: arabic(MUSHAF_FIRST),
      recommended: false,
      order: 'juz',
      surah: MUSHAF_FIRST,
      thumb: thumb('scene.page-quran'),
    },
    {
      id: 'explore',
      href: HIDDEN_PAGES.explore,
      title: copy('onboarding.exploreTitle'),
      sub: copy('onboarding.exploreSub'),
      starts: copy('onboarding.exploreStarts'),
      arabic: null,
      recommended: false,
      order: null,
      surah: null,
      thumb: thumb('scene.page-feelings'),
    },
  ];

  return (
    <div style={backdrop.base ? ({ '--welcome-base': backdrop.base } as CSSProperties) : undefined}>
      <WelcomeBackdrop
        src={backdrop.src}
        portrait={backdrop.portrait ?? null}
        width={backdrop.width}
        height={backdrop.height}
      />
      <WelcomeScreen
        logo={<Logo name={site.name} tone="light" size={32} />}
        heading={copy('onboarding.welcomeHeading')}
        emphasis={copy('onboarding.welcomeHeadingEmphasis')}
        lead={copy('onboarding.welcomeText')}
        leadRamadan={copy('onboarding.welcomeTextRamadan')}
        question={copy('onboarding.question')}
        startsAria={copy('onboarding.startsAria')}
        recommended={copy('onboarding.recommended')}
        starts={starts}
        signIn={
          site.signIn
            ? {
                label: copy('onboarding.signInButton'),
                href: `${landing.links.signIn}?next=${landing.links.openApp}`,
                note: copy('onboarding.signInNote'),
                button: {
                  src: quranIdButton.src,
                  width: quranIdButton.width,
                  height: quranIdButton.height,
                },
              }
            : null
        }
        privacy={{ label: copy('onboarding.privacyLink'), href: '/privacy' }}
        skip={{ label: copy('onboarding.skipButton'), href: landing.links.openApp }}
        footnote={copy('onboarding.footnote')}
      />
    </div>
  );
}
