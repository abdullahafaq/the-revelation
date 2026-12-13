'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import { DownloadNotice } from '@/components/recite/ListenerOrb';
import { Icon } from '@/components/ui/Icon';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { warmListenerCode } from '@/lib/recite/listener';
import { MUSHAF_PAGES } from '@/lib/recite/mushaf-lines';
import { mushafHref, type Passage } from '@/lib/recite/passage';
import type { PassageChoice } from '@/lib/recite/passage-choice';
import { passageLabel } from '@/lib/recite/passage-label';
import type { PracticeLog } from '@/lib/recite/practice-log';
import type { PractiseMethod, PractisePrefs } from '@/lib/recite/practise-store';
import type { PractiseData } from '@/lib/recite/practise-types';
import { fill } from '@/lib/text/template';
import blocks from './blocks.module.css';
import { NumberField } from './NumberField';
import { PassageChooser } from './PassageChooser';
import styles from './PassagePanel.module.css';
import { StoryCard, type StoryOpener } from './StoryCard';

interface PassagePanelProps {
  method: PractiseMethod;
  data: PractiseData;
  nameOf(surah: number): string | undefined;
  log: PracticeLog;
  toGoOver: ReadonlySet<string>;
  choice: PassageChoice;
  onChoose(choice: PassageChoice): void;
  /** What the choice comes to; empty while its pages are looked up. */
  passage: Passage;
  /** Set while the chosen pages load or after they failed. */
  pages: { status: 'loading' | 'ready' | 'error'; retry(): void } | null;
  prefs: PractisePrefs;
  onPrefs(patch: Partial<PractisePrefs>): void;
  story: StoryOpener;
  onStart(): void;
}

/** Learn, Recite and Test: what to practise on the left; the passage, its options and Start on the right. */
export function PassagePanel(props: PassagePanelProps) {
  const { method, data, nameOf, log, toGoOver, choice, onChoose, passage, pages, story, onStart } = props;
  const { copy, surahs } = data;
  const [changing, setChanging] = useState(false);
  const titleId = useId();

  const surah = surahs.find((s) => s.number === (choice.by === 'surah' ? choice.surah : passage[0]?.surah));
  const title =
    choice.by === 'surah'
      ? (nameOf(choice.surah) ?? '')
      : choice.by === 'set'
        ? (data.quickSets.find((set) => set.id === choice.id)?.title ?? '')
        : choice.from === choice.to
          ? fill((choice.by === 'juz' ? copy.juzName : copy.pageName) ?? '', { n: choice.from })
          : fill((choice.by === 'juz' ? copy.juzRange : copy.pageRange) ?? '', choice);
  const limits =
    choice.by === 'surah'
      ? { max: surah?.versesCount ?? 1, from: copy.pickerFromLabel, to: copy.pickerToLabel }
      : choice.by === 'juz'
        ? { max: data.juzs.length, from: copy.fromJuz, to: copy.toJuz }
        : choice.by === 'page'
          ? { max: MUSHAF_PAGES, from: copy.pageFrom, to: copy.pageTo }
          : null;
  const words = {
    memory: { kicker: copy.panelRecite, start: copy.startRecite },
    learn: { kicker: copy.panelLearn, start: copy.startLearn },
    test: { kicker: copy.panelTest, start: copy.startTest },
  }[method];
  const [first] = passage;

  const chooser = (titled: boolean) => (
    <PassageChooser
      data={data}
      log={log}
      toGoOver={toGoOver}
      choice={choice}
      titled={titled}
      onChoose={(next) => {
        onChoose(next);
        setChanging(false);
      }}
    />
  );

  return (
    <section className={`${blocks.card} ${styles.panel}`} aria-labelledby={titleId}>
      <div className={styles.left}>{chooser(true)}</div>

      <div className={styles.right}>
        <div className={styles.kickerRow}>
          <p className={blocks.kicker}>{words.kicker}</p>
          <button
            type="button"
            className={styles.change}
            aria-label={`${copy.chooseChange}. ${copy.chooseTitle}`}
            onClick={() => setChanging(true)}
          >
            {copy.chooseChange}
          </button>
        </div>
        <div className={styles.titleRow}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {choice.by === 'surah' && surah ? (
            <span lang="ar" dir="rtl" className={`${blocks.arabic} ${styles.arabic}`}>
              {surah.nameArabic}
            </span>
          ) : null}
        </div>
        {choice.by === 'surah' ? null : (
          <p className={`${blocks.muted} ${styles.what}`} role="status">
            {pages?.status === 'loading'
              ? copy.pageLoading
              : pages?.status === 'error'
                ? copy.pageError
                : passageLabel(passage, nameOf, copy)}
            {pages?.status === 'error' ? (
              <button type="button" className={styles.retry} onClick={pages.retry}>
                {copy.errorRetry}
              </button>
            ) : null}
          </p>
        )}

        {limits && choice.by !== 'set' ? (
          <div className={styles.range}>
            <NumberField
              label={limits.from ?? ''}
              value={choice.from}
              min={1}
              max={limits.max}
              onChange={(from) => onChoose({ ...choice, from, to: Math.max(from, choice.to) })}
            />
            <NumberField
              label={limits.to ?? ''}
              value={choice.to}
              min={choice.from}
              max={limits.max}
              onChange={(to) => onChoose({ ...choice, to })}
            />
          </div>
        ) : null}

        <MethodOptions {...props} />

        <button
          type="button"
          className={`${blocks.gold} ${styles.start}`}
          disabled={passage.length === 0}
          onPointerEnter={warmListenerCode}
          onFocus={warmListenerCode}
          onClick={onStart}
        >
          <Icon name="mic" size={19} />
          {words.start}
        </button>
        <DownloadNotice copy={copy} className={styles.notice ?? ''} otherwise={copy.privacyLine} />

        <div className={styles.more}>
          <StoryCard copy={copy} surah={surah} story={story} />
          {first ? (
            <Link
              href={mushafHref({ surah: first.surah, ayah: first.fromAyah })}
              className={styles.mushaf}
              prefetch={false}
            >
              {copy.openInMushaf}
              <Icon name="arrow" size={16} />
            </Link>
          ) : null}
        </div>
      </div>

      <Sheet
        open={changing}
        onClose={() => setChanging(false)}
        title={copy.chooseTitle ?? ''}
        closeLabel={copy.chooseClose ?? ''}
      >
        {changing ? chooser(false) : null}
      </Sheet>
    </section>
  );
}

/** Only what this way of practising has to ask. */
function MethodOptions({ method, data, prefs, onPrefs }: PassagePanelProps) {
  const { copy } = data;
  if (method === 'test') {
    return (
      <p className={`${blocks.muted} ${styles.options}`}>
        {fill(copy.testLine ?? '', { words: data.testWordsShown, n: data.testAyahs })}
      </p>
    );
  }
  const learn = method === 'learn';
  const label = (learn ? copy.repeatsLabel : copy.wordsLabel) ?? '';
  return (
    <div className={styles.options}>
      <p className={blocks.muted}>{label}</p>
      <div className={styles.segments}>
        {learn ? (
          <SegmentedControl
            label={label}
            fill
            value={String(prefs.repeats)}
            onChange={(value) => onPrefs({ repeats: Number(value) as PractisePrefs['repeats'] })}
            options={[
              { value: '1', label: copy.repeatOnce ?? '' },
              { value: '3', label: fill(copy.repeatTimes ?? '', { n: 3 }) },
              { value: '5', label: fill(copy.repeatTimes ?? '', { n: 5 }) },
            ]}
          />
        ) : (
          <SegmentedControl
            label={label}
            fill
            value={prefs.visibility}
            onChange={(value) => onPrefs({ visibility: value as PractisePrefs['visibility'] })}
            options={[
              { value: 'hide', label: copy.visHidden ?? '' },
              { value: 'first', label: copy.visFirstWord ?? '' },
              { value: 'show', label: copy.visShown ?? '' },
            ]}
          />
        )}
      </div>
    </div>
  );
}
