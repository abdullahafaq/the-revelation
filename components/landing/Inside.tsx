import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { FeelingsCard } from './FeelingsCard';
import styles from './Inside.module.css';
import { OrdersCard } from './OrdersCard';
import { ReaderCard } from './ReaderCard';
import reveal from './Reveal.module.css';
import { SectionIntro } from './SectionIntro';
import { SignInNote } from './SignInNote';
import { StartButton } from './StartButton';
import { StoryCard } from './StoryCard';
import { WrappedCard } from './WrappedCard';

export interface InsideProps {
  id: string;
  yearsId: string;
  copy: {
    eyebrow: string;
    heading: string;
    emphasis: string;
    lead: string;
    begin: string;
    seeHow: string;
    signInNote: string;
    signedInNote: string;
  };
  beginHref: string;
  /** The Quran ID note links to sign-in only once sign-in exists (site.json → signIn). */
  signInHref: string | null;
  story: ComponentProps<typeof StoryCard>;
  reader: ComponentProps<typeof ReaderCard>;
  orders: ComponentProps<typeof OrdersCard>;
  feelings: ComponentProps<typeof FeelingsCard>;
  wrapped: ComponentProps<typeof WrappedCard>;
}

/** "What's inside": the intro and the five-card bento (Landing board §2). */
export function Inside({
  id,
  yearsId,
  copy,
  beginHref,
  signInHref,
  story,
  reader,
  orders,
  feelings,
  wrapped,
}: InsideProps) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-heading`}>
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.inner}>
        <SectionIntro
          id={`${id}-heading`}
          eyebrow={copy.eyebrow}
          heading={copy.heading}
          emphasis={copy.emphasis}
        >
          <p className={styles.lead}>{copy.lead}</p>
          <div className={styles.actions}>
            <StartButton href={beginHref} iconEnd={<Icon name="arrow" size={16} />}>
              {copy.begin}
            </StartButton>
            <Button href={`#${yearsId}`} variant="glass" tone="art">
              {copy.seeHow}
            </Button>
          </div>
        </SectionIntro>

        <div className={styles.grid}>
          <StoryCard {...story} />
          <ReaderCard {...reader} />
          <OrdersCard {...orders} />
          <FeelingsCard {...feelings} />
          <WrappedCard {...wrapped} />
        </div>

        <p className={[styles.note, reveal.reveal].join(' ')}>
          <SignInNote
            signInHref={signInHref}
            signInNote={copy.signInNote}
            signedInNote={copy.signedInNote}
            linkClassName={styles.noteLink}
          />
        </p>
      </div>
    </section>
  );
}
