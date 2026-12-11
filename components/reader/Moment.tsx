'use client';

import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { Verse } from '@/lib/qf/types';
import type { MomentData, ReaderCopy } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import styles from './Moment.module.css';
import { RevelationTimeline } from './RevelationTimeline';

interface MomentProps {
  data: MomentData;
  t: Pick<ReaderCopy, 'surah'>;
  /** The ayah the Moment asks the reader to listen for, when it is on screen. */
  highlight: Verse | null;
  onClose(): void;
}

interface Paragraph {
  text: string;
  source: string;
  verses: string | null;
}

interface Step {
  kicker: string;
  title: string;
  text?: string;
  paragraphs?: Paragraph[];
  list?: string[];
  timeline?: boolean;
  ayah?: boolean;
}

/**
 * D-Moment: on the first visit to a surah that has one, its scene of revelation, full screen over
 * the painting. Three steps, each one idea (D-120): when (with the timeline), why, and what to
 * listen for. Skipping or finishing marks it seen; the story sheet replays it.
 */
export function Moment({ data, t, highlight, onClose }: MomentProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const s = t.surah;
  const { surah } = data;
  const moment = data.story.moment;

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    return () => el?.close();
  }, []);

  if (!moment) return null;
  // The surah-wide paragraph first, then one about particular ayahs: two at most, so the step stays one idea.
  const why = [...data.story.behind]
    .sort((a, b) => Number(a.verses !== null) - Number(b.verses !== null))
    .slice(0, 2)
    .map((p) => ({ ...p, source: fill(s.momentSource, { source: p.source }) }));
  const steps: Step[] = [
    {
      kicker: fill(s.momentWhenWhereKicker, { surah: surah.name }),
      title: fill(s.momentWhenWhereTitle, { place: moment.place, year: moment.year }),
      text: moment.happening,
      timeline: true,
    },
    {
      kicker: fill(s.momentWhyKicker, { surah: surah.name }),
      title: moment.known ? s.momentWhyTitleKnown : s.momentWhyTitleUnknown,
      paragraphs: why,
    },
    {
      kicker: s.momentListenKicker,
      title: fill(s.nameMeaning, { name: surah.name, meaning: surah.meaning }),
      text: fill(s.momentAbout, {
        era: surah.place === 'madinah' ? s.eraMadani : s.eraMakkan,
        n: surah.versesCount,
      }),
      list: moment.listen,
      ayah: true,
    },
  ];
  const current = steps[step] ?? steps[0];
  if (!current) return null;
  const last = step === steps.length - 1;
  const go = (to: number) => setStep(Math.max(0, Math.min(steps.length - 1, to)));

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'ArrowRight') go(step + 1);
    else if (event.key === 'ArrowLeft') go(step - 1);
    else return;
    event.preventDefault();
  };

  return (
    <dialog
      ref={dialog}
      className={styles.moment}
      aria-label={fill(s.momentAria, { surah: surah.name })}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={onKeyDown}
    >
      <div className={styles.art} aria-hidden="true">
        <picture>
          {data.image.portrait ? <source media="(max-width: 743px)" srcSet={data.image.portrait} /> : null}
          <img src={data.image.src} alt="" className={styles.image} />
        </picture>
        <div className={styles.shade} />
        <div className={styles.veil} />
      </div>
      <div className={styles.top}>
        <div className={styles.segments} aria-hidden="true">
          {steps.map((item, i) => (
            <span key={item.kicker} className={styles.segment} data-on={i <= step || undefined} />
          ))}
        </div>
        <div className={styles.topRow}>
          <span />
          <button type="button" className={styles.skip} onClick={onClose}>
            {s.momentSkip}
          </button>
        </div>
      </div>
      <div className={styles.copy} key={step} aria-live="polite">
        <p className={styles.kicker}>{current.kicker}</p>
        <h2 className={styles.title}>{current.title}</h2>
        {current.text ? <p className={styles.text}>{current.text}</p> : null}
        {current.timeline ? (
          <RevelationTimeline
            t={s}
            year={moment.year}
            stage={moment.stage}
            place={surah.place}
            revealed={surah.revealed}
          />
        ) : null}
        {current.paragraphs?.map((p) => (
          <div key={p.text} className={styles.paragraph}>
            {p.verses ? <span className={styles.verses}>{p.verses}</span> : null}
            <p className={styles.text}>{p.text}</p>
            <p className={styles.source}>{p.source}</p>
          </div>
        ))}
        {current.list ? (
          <ul className={styles.list}>
            {current.list.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : null}
        {current.ayah && highlight ? (
          <figure className={styles.ayah}>
            <p lang="ar" dir="rtl" translate="no" className={`${styles.ayahArabic} notranslate`}>
              {highlight.text}
            </p>
            <figcaption translate="no" className={`${styles.ayahTranslation} notranslate`}>
              {highlight.translation} <span className={styles.ayahKey}>({highlight.key})</span>
            </figcaption>
          </figure>
        ) : null}
      </div>
      <div className={styles.bottom}>
        <button
          type="button"
          className={styles.round}
          onClick={() => go(step - 1)}
          aria-label={s.momentPreviousAria}
          aria-disabled={step === 0}
        >
          <Icon name="left" size={20} />
        </button>
        <span className={styles.count}>{fill(s.momentCount, { n: step + 1, total: steps.length })}</span>
        <button type="button" className={styles.next} onClick={() => (last ? onClose() : go(step + 1))}>
          {last ? s.momentStart : s.momentNext}
          <Icon name="right" size={18} />
        </button>
      </div>
    </dialog>
  );
}
