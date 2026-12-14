import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { FeelingsCard } from './FeelingsCard';
import styles from './Inside.module.css';
import { OrdersCard } from './OrdersCard';
import { ReaderCard } from './ReaderCard';
import reveal from './Reveal.module.css';
import { SectionIntro } from './SectionIntro';
import { SignInNote } from './SignInNote';
import { StoryCard } from './StoryCard';
import { WrappedCard } from './WrappedCard';

export interface InsideProps {
  id: string;
  copy: {
    eyebrow: string;
    heading: string;
    emphasis: string;
    lead: string;
    walk: string;
    signInNote: string;
    signedInNote: string;
  };
  walkHref: string;
  /** The Quran ID note links to sign-in only once sign-in exists (site.json → signIn). */
  signInHref: string | null;
  story: ComponentProps<typeof StoryCard>;
  reader: ComponentProps<typeof ReaderCard>;
  orders: ComponentProps<typeof OrdersCard>;
  feelings: ComponentProps<typeof FeelingsCard>;
  wrapped: ComponentProps<typeof WrappedCard>;
  /** The film, which shares this section's night before the dawn. */
  children: ReactNode;
}

/** "What's inside": the intro and the five-card bento (Landing board §2). */
export function Inside({
  id,
  copy,
  walkHref,
  signInHref,
  story,
  reader,
  orders,
  feelings,
  wrapped,
  children,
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
            <Button href={walkHref} variant="glass" tone="art" iconEnd={<Icon name="arrow" size={16} />}>
              {copy.walk}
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

        {children}
      </div>
      <div className={styles.dawn} aria-hidden="true" />
    </section>
  );
}
