import { preload } from 'react-dom';
import { copy } from '@/lib/content/copy';
import { getImage } from '@/lib/content/images';
import { getLanding } from '@/lib/content/landing';
import { getMedia } from '@/lib/content/media';
import { makeStars } from '@/lib/ui/stars';
import { HeroStage } from './HeroStage';

/** The board's seed for the hero sky; the footer uses its own. */
const STAR_SEED = 11;
const STAR_COUNT = 80;

/** The hero's data, and the LCP preload: the still is the largest paint, the videos come later. */
export function Hero({ nextId }: { nextId: string }) {
  const { hero } = getLanding();
  const still = getImage(hero.still);
  const word = getImage(hero.word);
  const bismillah = getImage(hero.bismillah);
  const intro = getMedia(hero.intro);
  const loop = getMedia(hero.loop);

  if (still.portrait) {
    preload(still.src, { as: 'image', fetchPriority: 'high', media: '(min-width: 744px)' });
    preload(still.portrait, { as: 'image', fetchPriority: 'high', media: '(max-width: 743px)' });
  } else {
    preload(still.src, { as: 'image', fetchPriority: 'high' });
  }

  return (
    <HeroStage
      still={{ src: still.src, portrait: still.portrait, width: still.width, height: still.height }}
      word={{ src: word.src, width: word.width, height: word.height, alt: word.alt }}
      bismillah={{ src: bismillah.src, width: bismillah.width, height: bismillah.height, alt: bismillah.alt }}
      intro={{ src: intro.src, type: intro.type }}
      loop={{ src: loop.src, type: loop.type }}
      title={copy('landing.heroTitle')}
      stars={makeStars(STAR_COUNT, STAR_SEED)}
      labels={{
        scrollCue: copy('landing.scrollCueAria'),
        pause: copy('landing.pauseMotion'),
        play: copy('landing.playMotion'),
      }}
      nextId={nextId}
    />
  );
}
