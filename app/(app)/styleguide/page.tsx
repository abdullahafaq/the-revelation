import type { Metadata } from 'next';
import { PageSkeleton } from '@/components/layout/PageSkeleton';
import { PaintedHero } from '@/components/layout/PaintedHero';
import { ControlsDemo } from '@/components/styleguide/ControlsDemo';
import { OverlaysDemo } from '@/components/styleguide/OverlaysDemo';
import { Section } from '@/components/styleguide/Section';
import { TokenValue } from '@/components/styleguide/TokenValue';
import {
  COLOUR_GROUPS,
  HEAT,
  MOTION,
  RADII,
  SHADOWS,
  SPACES,
  TEXT_SIZES,
} from '@/components/styleguide/tokenGroups';
import { Button } from '@/components/ui/Button';
import { CalligraphyTitle } from '@/components/ui/CalligraphyTitle';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Divider } from '@/components/ui/Divider';
import { DraftLabel } from '@/components/ui/DraftLabel';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { Skeleton } from '@/components/ui/Skeleton';
import { VerseKey } from '@/components/ui/VerseKey';
import { copy } from '@/lib/content/copy';
import { getImage } from '@/lib/content/images';
import { getChapters } from '@/lib/content/journey';
import { getSite } from '@/lib/content/site';
import { getContentSummary } from '@/lib/content/summary';
import { getSurahStory } from '@/lib/content/surahs';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: copy('styleguide.title'),
  robots: { index: false, follow: false },
};

const SAMPLE_SURAH = 96;

export default async function StyleguidePage() {
  const site = getSite();
  const [summary, sample] = await Promise.all([getContentSummary(), getSurahStory(SAMPLE_SURAH)]);
  const chapter = getChapters()[0];
  const glassBackdrop = getImage('scene.madinah-golden');

  return (
    <>
      <PaintedHero imageKey="scene.desert-night" size="short" priority>
        <h1 className={styles.heroTitle}>{copy('styleguide.title')}</h1>
        <p className={styles.heroLead}>{copy('styleguide.intro')}</p>
      </PaintedHero>

      <div className={styles.page}>
        <Section id="colour" title={copy('styleguide.colours')}>
          {COLOUR_GROUPS.map((group) => (
            <ul key={group[0]} className={styles.swatches}>
              {group.map((name) => (
                <li key={name} className={styles.swatch}>
                  <span className={styles.chip} style={{ background: `var(${name})` }} />
                  <span className={styles.name}>{name}</span>
                  <TokenValue name={name} />
                </li>
              ))}
            </ul>
          ))}
          <h3 className={styles.subhead}>{copy('styleguide.heat')}</h3>
          <ul className={styles.swatches}>
            {HEAT.map((name) => (
              <li key={name} className={styles.swatch}>
                <span className={styles.chip} style={{ background: `var(${name})` }} />
                <span className={styles.name}>{name}</span>
              </li>
            ))}
          </ul>
          <div className={styles.sunset} />
        </Section>

        <Section id="type" title={copy('styleguide.type')}>
          <p className={styles.display}>{site.tagline}</p>
          <p className={styles.serif}>{site.description}</p>
          <p className={styles.sans}>{site.description}</p>
          {chapter ? (
            <p className={styles.arabicRow}>
              <span lang="ar" dir="rtl" className={styles.arabic}>
                {chapter.arabic}
              </span>
              <span lang="ar" dir="rtl" className={styles.surahName}>
                {chapter.arabic}
              </span>
            </p>
          ) : null}
          <ul className={styles.sizes}>
            {TEXT_SIZES.map((name) => (
              <li key={name} className={styles.size}>
                <span className={styles.name}>{name}</span>
                <span style={{ fontSize: `var(${name})` }}>{site.tagline}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="space" title={copy('styleguide.space')}>
          <ul className={styles.spaces}>
            {SPACES.map((name) => (
              <li key={name} className={styles.spaceRow}>
                <span className={styles.name}>{name}</span>
                <span className={styles.bar} style={{ width: `var(${name})` }} />
                <TokenValue name={name} />
              </li>
            ))}
          </ul>
        </Section>

        <Section id="shape" title={copy('styleguide.shape')}>
          <ul className={styles.boxes}>
            {RADII.map((name) => (
              <li key={name} className={styles.box} style={{ borderRadius: `var(${name})` }}>
                <span className={styles.name}>{name}</span>
              </li>
            ))}
          </ul>
          <ul className={styles.boxes}>
            {SHADOWS.map((name) => (
              <li key={name} className={styles.box} style={{ boxShadow: `var(${name})` }}>
                <span className={styles.name}>{name}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="glass" title={copy('styleguide.glass')}>
          <div className={styles.art}>
            {/* biome-ignore lint/performance/noImgElement: images are pre-sized WebP with no optimiser on Workers (ARCHITECTURE.md). */}
            <img src={glassBackdrop.src} alt="" className={styles.artImage} loading="lazy" decoding="async" />
            <GlassPanel tone="navy" className={styles.panel}>
              <p>{site.tagline}</p>
              <Button variant="glass" tone="art" size="sm">
                {copy('styleguide.sampleSecondary')}
              </Button>
              <Button variant="link" tone="art">
                {copy('styleguide.sampleLink')}
              </Button>
            </GlassPanel>
            <GlassPanel tone="ivory" className={styles.panel}>
              <p>{site.tagline}</p>
              <Button size="sm">{copy('styleguide.sampleAction')}</Button>
            </GlassPanel>
          </div>
        </Section>

        <Section id="motion" title={copy('styleguide.motion')}>
          <ul className={styles.spaces}>
            {MOTION.map((name) => (
              <li key={name} className={styles.spaceRow}>
                <span className={styles.name}>{name}</span>
                <TokenValue name={name} />
              </li>
            ))}
          </ul>
        </Section>

        <Section id="buttons" title={copy('styleguide.buttons')}>
          <div className={styles.row}>
            <Button iconEnd={<Icon name="arrow" size={18} />}>{copy('styleguide.sampleAction')}</Button>
            <Button size="sm">{copy('styleguide.sampleAction')}</Button>
            <Button variant="glass">{copy('styleguide.sampleSecondary')}</Button>
            <Button variant="glass" size="sm">
              {copy('styleguide.sampleSecondary')}
            </Button>
            <Button variant="link">{copy('styleguide.sampleLink')}</Button>
            <Button disabled>{copy('styleguide.sampleAction')}</Button>
            <Button loading>{copy('styleguide.sampleAction')}</Button>
            <Button success icon={<Icon name="bookmark" size={18} />}>
              {copy('styleguide.sampleAction')}
            </Button>
          </div>
          <div className={`${styles.row} ${styles.onNavy}`}>
            <Button>{copy('styleguide.sampleAction')}</Button>
            <Button variant="glass" tone="art">
              {copy('styleguide.sampleSecondary')}
            </Button>
            <Button variant="link" tone="art">
              {copy('styleguide.sampleLink')}
            </Button>
            <IconButton label={copy('styleguide.play')} icon="play" variant="glass" tone="art" />
          </div>
        </Section>

        <Section id="controls" title={copy('styleguide.controls')}>
          <ControlsDemo
            text={{
              action: copy('styleguide.sampleAction'),
              bookmark: copy('styleguide.bookmark'),
              play: copy('styleguide.play'),
              chip: copy('styleguide.sampleChip'),
              orderLabel: copy('styleguide.orderLabel'),
              segments: [
                copy('styleguide.segmentA'),
                copy('styleguide.segmentB'),
                copy('styleguide.segmentC'),
              ],
            }}
          />
          <div className={styles.row}>
            <IconButton label={copy('styleguide.bookmark')} icon="bookmark" disabled />
            <Chip selected>{copy('styleguide.sampleChip')}</Chip>
          </div>
        </Section>

        <Section id="surfaces" title={copy('styleguide.surfaces')}>
          <div className={styles.cards}>
            {sample ? (
              <Card interactive>
                <div className={styles.cardHead}>
                  <VerseKey number={sample.number} label={copy('common.verse', { n: sample.number })} />
                  <DraftLabel>{copy('common.draftLabel')}</DraftLabel>
                </div>
                <p className={styles.cardLine}>{sample.line}</p>
              </Card>
            ) : null}
            <Card padding="lg">
              <p className={styles.cardLine}>{site.description}</p>
            </Card>
          </div>
          <Divider />
          {chapter ? (
            <CalligraphyTitle imageKey={chapter.calligraphy} className={styles.calligraphy} />
          ) : null}
        </Section>

        <Section id="progress" title={copy('styleguide.progress')}>
          <div className={styles.row}>
            <ProgressRing value={0.62} label={copy('styleguide.ringLabel')}>
              <span className={styles.ringText}>62%</span>
            </ProgressRing>
            <div className={styles.barWrap}>
              <ProgressBar value={0.4} label={copy('styleguide.barLabel')} />
            </div>
          </div>
        </Section>

        <Section id="overlays" title={copy('styleguide.overlays')}>
          <OverlaysDemo
            text={{
              openSheet: copy('styleguide.openSheet'),
              sheetTitle: copy('styleguide.sampleSheetTitle'),
              sheetBody: copy('styleguide.sampleSheetBody'),
              close: copy('common.close'),
              showToast: copy('styleguide.showToast'),
              toastMessage: copy('styleguide.toastMessage'),
              undo: copy('common.undo'),
              popoverTrigger: copy('styleguide.popoverTrigger'),
              popoverBody: copy('styleguide.popoverBody'),
              tooltipTrigger: copy('styleguide.tooltipTrigger'),
              tooltipText: copy('styleguide.tooltipText'),
            }}
          />
        </Section>

        <Section id="states" title={copy('styleguide.states')}>
          <div className={styles.row}>
            <Skeleton shape="circle" width={44} height={44} />
            <Skeleton shape="pill" width={120} height={40} />
            <Skeleton shape="text" width="16ch" />
          </div>
          <div className={styles.cards}>
            <EmptyState
              title={copy('styleguide.emptyTitle')}
              action={<Button href="/quran">{copy('styleguide.emptyAction')}</Button>}
            />
            <ErrorState title={copy('common.errorTitle')} body={copy('common.errorBody')} />
          </div>
          <div className={styles.skeletonFrame}>
            <PageSkeleton label={copy('common.loading')} cards={3} />
          </div>
        </Section>

        <Section id="content" title={copy('styleguide.content')}>
          <p className={styles.lead}>{copy('styleguide.contentIntro')}</p>
          <ul className={styles.counts}>
            <li>{copy('styleguide.surahsCount', { count: summary.surahs })}</li>
            <li>{copy('styleguide.behindCount', { count: summary.withBehind })}</li>
            <li>{copy('styleguide.chaptersCount', { count: summary.chapters })}</li>
            <li>{copy('styleguide.partsCount', { count: summary.storyParts })}</li>
            <li>{copy('styleguide.feelingsCount', { count: summary.feelings })}</li>
            <li>{copy('styleguide.duasCount', { count: summary.duas })}</li>
            <li>{copy('styleguide.draftCount', { count: summary.drafts })}</li>
            <li>
              {copy('styleguide.firstRevealed')} {summary.firstRevealed.join(' · ')}
            </li>
          </ul>
        </Section>
      </div>
    </>
  );
}
