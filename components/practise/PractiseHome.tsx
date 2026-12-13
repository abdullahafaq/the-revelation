'use client';

import { useState } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';
import { warmListenerCode } from '@/lib/recite/listener';
import { ayahsOf, countAyahs, type Passage } from '@/lib/recite/passage';
import { passageLabel } from '@/lib/recite/passage-label';
import type { VerseToGoOver } from '@/lib/recite/practice-log';
import { type LastPractice, type PractiseDays, practiseWeek } from '@/lib/recite/practise-store';
import type { PractiseData } from '@/lib/recite/practise-types';
import type { PractiseTab } from '@/lib/recite/range';
import { reasonShort } from '@/lib/recite/summary';
import { fill } from '@/lib/text/template';
import blocks from './blocks.module.css';
import styles from './PractiseHome.module.css';
import type { StoryOpener } from './StoryCard';

/** How many verses to go over show before "See all". */
const SHOWN = 3;

interface PractiseHomeProps {
  data: PractiseData;
  nameOf(surah: number): string | undefined;
  last: LastPractice | null;
  toGoOver: readonly VerseToGoOver[];
  days: PractiseDays;
  story: StoryOpener;
  onContinue(): void;
  onStartAgain(): void;
  onPractise(key: string): void;
  onTab(tab: PractiseTab): void;
  onBegin(passage: Passage): void;
}

const WAYS: { tab: PractiseTab; icon: IconName; key: 'Learn' | 'Recite' | 'Test' }[] = [
  { tab: 'learn', icon: 'sound', key: 'Learn' },
  { tab: 'recite', icon: 'mic', key: 'Recite' },
  { tab: 'test', icon: 'question', key: 'Test' },
];

/** Home: the next thing to do, first. Everything on it comes from this device. */
export function PractiseHome(props: PractiseHomeProps) {
  const { last, toGoOver, days } = props;
  const isNew = !last && toGoOver.length === 0 && Object.keys(days).length === 0;
  if (isNew) return <FirstVisit {...props} />;

  return (
    <div className={styles.home}>
      <div className={styles.column}>
        {last ? <Resume {...props} last={last} /> : null}
        {toGoOver.length > 0 ? <GoOver {...props} /> : null}
      </div>
      <div className={styles.column}>
        <Week copy={props.data.copy} days={days} />
        <section className={`${blocks.card} ${styles.new}`} aria-labelledby="practise-new">
          <h2 id="practise-new" className={blocks.heading}>
            {props.data.copy.newTitle}
          </h2>
          <ul className={styles.rows}>
            {WAYS.map(({ tab, icon, key }) => (
              <li key={tab}>
                <button type="button" className={styles.way} onClick={() => props.onTab(tab)}>
                  <span className={styles.round}>
                    <Icon name={icon} size={20} />
                  </span>
                  <span className={styles.words}>
                    <span className={styles.name}>{props.data.copy[`new${key}`]}</span>
                    <span className={styles.line}>{props.data.copy[`new${key}Line`]}</span>
                  </span>
                  <Icon name="arrow" size={18} className={styles.arrow} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Resume({
  data,
  nameOf,
  last,
  story,
  onContinue,
  onStartAgain,
}: PractiseHomeProps & { last: LastPractice }) {
  const { copy, surahs } = data;
  const { passage, method, reached, done } = last;
  const total = countAyahs(passage);
  const surah = surahs.find((s) => s.number === passage[0]?.surah);
  const mode = { memory: copy.methodMemory, learn: copy.tabLearn, test: copy.tabTest }[method] ?? '';
  const begun = !done && reached > 1 && method !== 'test';
  const at = ayahsOf(passage)[reached - 1];
  const oneSurah = passage.every((part) => part.surah === passage[0]?.surah);
  const line = begun
    ? oneSurah
      ? fill(copy.resumeReached ?? '', { mode, n: at?.ayah ?? 1 })
      : fill(copy.resumeReachedAcross ?? '', {
          mode,
          verse: fill(copy.passageOne ?? '', { surah: nameOf(at?.surah ?? 1) ?? '', ayah: at?.ayah ?? 1 }),
        })
    : done
      ? fill(copy.resumeDone ?? '', { mode })
      : mode;
  const finished = done || method === 'test';

  return (
    <section className={`${blocks.card} ${styles.resume}`} aria-labelledby="practise-resume">
      <div className={styles.resumeHead}>
        <div>
          <p className={blocks.kicker}>{finished ? copy.resumeKickerDone : copy.resumeKicker}</p>
          <h2 id="practise-resume" className={styles.passage}>
            {passageLabel(passage, nameOf, copy)}
          </h2>
          <p className={blocks.muted}>{line}</p>
        </div>
        {surah && oneSurah ? (
          <span lang="ar" dir="rtl" className={`${blocks.arabic} ${styles.arabic}`}>
            {surah.nameArabic}
          </span>
        ) : null}
      </div>
      {method === 'test' ? null : (
        <span
          className={`${blocks.meter} ${styles.meter}`}
          role="img"
          aria-label={fill(copy.resumeProgressAria ?? '', { n: done ? total : reached - 1, total })}
        >
          <span style={{ width: `${done ? 100 : (100 * (begun ? reached : 0)) / total}%` }} />
        </span>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className={blocks.gold}
          onPointerEnter={warmListenerCode}
          onFocus={warmListenerCode}
          onClick={onContinue}
        >
          <Icon name="mic" size={18} />
          {finished ? (method === 'test' ? copy.testAgain : copy.practiseAgain) : copy.resumeContinue}
        </button>
        {begun ? (
          <button type="button" className={`${blocks.quiet} ${styles.again}`} onClick={onStartAgain}>
            {copy.resumeAgain}
          </button>
        ) : null}
        {surah?.story ? (
          <button
            type="button"
            className={`${blocks.plain} ${styles.story}`}
            aria-busy={story.loading === surah.number || undefined}
            onClick={(event) => story.open(surah.number, event.currentTarget)}
          >
            <Icon name="story" size={18} />
            {copy.storyWatch}
          </button>
        ) : null}
      </div>
    </section>
  );
}

function GoOver({ data, nameOf, toGoOver, onPractise }: PractiseHomeProps) {
  const { copy } = data;
  const [all, setAll] = useState(false);
  const count = toGoOver.length;
  return (
    <section className={`${blocks.card} ${styles.over}`} aria-labelledby="practise-over">
      <div className={styles.overHead}>
        <h2 id="practise-over" className={blocks.heading}>
          {copy.overTitle}
        </h2>
        <p className={`${blocks.muted} ${styles.overCount}`}>
          {count === 1 ? copy.overCountOne : fill(copy.overCount ?? '', { n: count })}
        </p>
      </div>
      <ul className={styles.rows}>
        {(all ? toGoOver : toGoOver.slice(0, SHOWN)).map((verse) => {
          const name = nameOf(verse.surah) ?? '';
          return (
            <li key={verse.key}>
              <button
                type="button"
                className={styles.verse}
                aria-label={`${fill(copy.overAria ?? '', { verse: `${name} ${verse.key}` })}. ${reasonShort(verse, copy)}. ${copy.overPractise}`}
                onPointerEnter={warmListenerCode}
                onFocus={warmListenerCode}
                onClick={() => onPractise(verse.key)}
              >
                <span className={styles.key}>{verse.key}</span>
                <span className={styles.words}>
                  <span className={styles.name}>{name}</span>
                  <span className={blocks.muted}>{reasonShort(verse, copy)}</span>
                </span>
                <span className={styles.practise}>{copy.overPractise}</span>
                <Icon name="arrow" size={18} className={styles.goArrow} />
              </button>
            </li>
          );
        })}
      </ul>
      {count > SHOWN ? (
        <button
          type="button"
          className={styles.all}
          aria-expanded={all}
          onClick={() => setAll((was) => !was)}
        >
          {all ? copy.overFewer : fill(copy.overAll ?? '', { n: count })}
        </button>
      ) : null}
    </section>
  );
}

const weekday = (index: number, style: 'narrow' | 'long') =>
  // 1 January 2024 was a Monday.
  new Intl.DateTimeFormat('en-GB', { weekday: style }).format(new Date(2024, 0, 1 + index));

function Week({ copy, days }: { copy: Record<string, string>; days: PractiseDays }) {
  const { practised, verses } = practiseWeek(days);
  const count = practised.filter(Boolean).length;
  return (
    <section className={`${blocks.card} ${styles.week}`} aria-labelledby="practise-week">
      <h2 id="practise-week" className={blocks.heading}>
        {copy.weekTitle}
      </h2>
      <ul className={styles.days}>
        {practised.map((done, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the days never change order.
          <li key={i}>
            <span className={styles.dot} data-done={done || undefined} aria-hidden="true">
              {done ? <Icon name="check" size={16} /> : null}
            </span>
            <span aria-hidden="true">{weekday(i, 'narrow')}</span>
            <span className="visually-hidden">
              {fill((done ? copy.weekDayDone : copy.weekDayNone) ?? '', { day: weekday(i, 'long') })}
            </span>
          </li>
        ))}
      </ul>
      <p className={blocks.muted}>
        {count === 0
          ? copy.weekNone
          : fill((count === 1 ? copy.weekTotalOneDay : copy.weekTotal) ?? '', { days: count, verses })}
      </p>
    </section>
  );
}

/** Nothing saved yet: the three ways to practise, and three passages to begin with. No empty boxes. */
function FirstVisit({ data, onTab, onBegin }: PractiseHomeProps) {
  const { copy } = data;
  return (
    <div className={styles.first}>
      <ul className={styles.ways}>
        {WAYS.map(({ tab, icon, key }, i) => (
          <li key={tab} className={`${blocks.card} ${styles.wayCard}`}>
            <span className={styles.round}>
              <Icon name={icon} size={20} />
            </span>
            <div>
              <h2 className={blocks.heading}>{copy[`first${key}`]}</h2>
              <p className={styles.wayLine}>{copy[`first${key}Line`]}</p>
            </div>
            <button type="button" className={i === 0 ? blocks.gold : blocks.quiet} onClick={() => onTab(tab)}>
              {copy[`first${key}Action`]}
            </button>
          </li>
        ))}
      </ul>
      <section className={`${blocks.card} ${styles.begin}`} aria-labelledby="practise-begin">
        <h2 id="practise-begin" className={blocks.heading}>
          {copy.beginTitle}
        </h2>
        <div className={styles.sets}>
          {data.quickSets.map((set) => (
            <button
              key={set.id}
              type="button"
              className={`${blocks.quiet} ${blocks.small}`}
              onClick={() => onBegin(set.passage)}
            >
              {set.title}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
