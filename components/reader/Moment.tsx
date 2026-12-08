'use client';

import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { Verse } from '@/lib/qf/types';
import type { ReaderCopy, ReaderData } from '@/lib/reader/types';
import { ordinal } from '@/lib/text/ordinal';
import { fill } from '@/lib/text/template';
import styles from './Moment.module.css';

interface MomentProps {
  data: ReaderData;
  t: ReaderCopy;
  /** The ayah the Moment asks the reader to listen for, when it is on screen. */
  highlight: Verse | null;
  onClose(): void;
}

interface Step {
  kicker: string;
  title: string;
  text?: string;
  list?: string[];
  source?: string;
  map?: boolean;
  ayah?: boolean;
}

/**
 * D-Moment: on the first visit to a surah that has one, its scene of revelation in five steps,
 * full screen over the painting. Skipping or finishing marks it seen; the story sheet replays it.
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
  const place = surah.place === 'madinah' ? s.placeMadinah : s.placeMakkah;
  const why = data.story.behind.find((p) => p.verses === null) ?? data.story.behind[0];
  const steps: Step[] = [
    {
      kicker: fill(s.momentWhenWhereKicker, { surah: surah.name }),
      title: fill(s.momentWhenWhereTitle, { place: moment.place, year: moment.year }),
      text: fill(s.momentStage, { stage: moment.stage }),
      map: true,
    },
    {
      kicker: fill(s.momentHappeningKicker, { surah: surah.name }),
      title: s.momentHappeningTitle,
      text: moment.happening,
    },
    {
      kicker: fill(s.momentWhyKicker, { surah: surah.name }),
      title: moment.known ? s.momentWhyTitleKnown : s.momentWhyTitleUnknown,
      ...(why ? { text: why.text, source: fill(s.momentSource, { source: why.source }) } : {}),
    },
    {
      kicker: fill(s.momentListenKicker, { surah: surah.name }),
      title: s.momentListenTitle,
      list: moment.listen,
      ayah: true,
    },
    {
      kicker: fill(s.momentAboutKicker, { surah: surah.name }),
      title: fill(s.nameMeaning, { name: surah.name, meaning: surah.meaning }),
      text: fill(s.momentAboutText, {
        hook: data.story.line ?? '',
        era: surah.place === 'madinah' ? s.eraMadani : s.eraMakkan,
        n: surah.versesCount,
        ordinal: ordinal(surah.revealed),
      }).trim(),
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
      </div>
      <div className={styles.top}>
        <div className={styles.segments} aria-hidden="true">
          {steps.map((item, i) => (
            <span key={item.kicker} className={styles.segment} data-on={i <= step || undefined} />
          ))}
        </div>
        <div className={styles.topRow}>
          {data.story.draft ? <span className={styles.badge}>{t.common.draftLabel}</span> : <span />}
          <button type="button" className={styles.skip} onClick={onClose}>
            {s.momentSkip}
          </button>
        </div>
      </div>
      <div className={styles.copy} key={step} aria-live="polite">
        <p className={styles.kicker}>{current.kicker}</p>
        <h2 className={styles.title}>{current.title}</h2>
        {current.text ? <p className={styles.text}>{current.text}</p> : null}
        {current.list ? (
          <ul className={styles.list}>
            {current.list.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : null}
        {current.source ? <p className={styles.source}>{current.source}</p> : null}
      </div>
      {current.ayah && highlight ? (
        <div className={styles.ayah}>
          <p lang="ar" dir="rtl" className={styles.ayahArabic}>
            {highlight.text}
          </p>
          <p className={styles.ayahTranslation}>
            {highlight.translation} <span className={styles.ayahKey}>({highlight.key})</span>
          </p>
        </div>
      ) : null}
      {current.map ? <MomentMap t={s} place={place} /> : null}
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

/** Board step 1: western Arabia with the surah's city lit; the sea is navy, never blue (DESIGN §1). */
function MomentMap({ t, place }: { t: ReaderCopy['surah']; place: string }) {
  const madinah = place === t.placeMadinah;
  return (
    <svg
      role="img"
      aria-label={fill(t.momentMapLabel, { place })}
      viewBox="0 0 300 360"
      className={styles.map}
    >
      <defs>
        <radialGradient id="moment-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--gold-400)" stopOpacity="0.9" />
          <stop offset="100%" stopColor="var(--gold-400)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path
        d="M0 0 L120 0 C126 60 132 110 140 160 C150 220 158 280 168 360 L0 360 Z"
        className={styles.sea}
      />
      <path d="M120 0 C126 60 132 110 140 160 C150 220 158 280 168 360" className={styles.coast} />
      <text x="40" y="200" className={styles.mapNote}>
        {t.momentMapSea}
      </text>
      <circle cx={madinah ? 200 : 212} cy={madinah ? 70 : 290} r="46" fill="url(#moment-glow)" />
      <circle cx="212" cy="290" r="6" className={styles.city} />
      <circle cx="200" cy="70" r="6" className={styles.city} />
      <text x="224" y="295" className={styles.cityName}>
        {t.placeMakkah}
      </text>
      <text x="212" y="75" className={styles.cityName}>
        {t.placeMadinah}
      </text>
      <text x="150" y="340" className={styles.mapNote}>
        {t.momentMapRegion}
      </text>
    </svg>
  );
}
