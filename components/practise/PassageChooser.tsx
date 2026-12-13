'use client';

import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { MUSHAF_PAGES } from '@/lib/recite/mushaf-lines';
import type { ChooseBy, PassageChoice } from '@/lib/recite/passage-choice';
import { searchPickerSurahs } from '@/lib/recite/picker-search';
import { type PassageProgress, type PracticeLog, passageProgress } from '@/lib/recite/practice-log';
import type { PractiseData } from '@/lib/recite/practise-types';
import { fill } from '@/lib/text/template';
import blocks from './blocks.module.css';
import styles from './PassageChooser.module.css';

interface Row {
  id: number;
  /** The quiet number at the start of the row. */
  n: number;
  title: string;
  line: string;
  arabic?: string;
  progress?: PassageProgress;
}

interface PassageChooserProps {
  data: PractiseData;
  log: PracticeLog;
  toGoOver: ReadonlySet<string>;
  choice: PassageChoice;
  onChoose(choice: PassageChoice): void;
  /** In the phone's sheet the sheet itself carries the title. */
  titled?: boolean;
}

/** Find a surah, a juz or a mushaf page in one list, by name or number. */
export function PassageChooser({
  data,
  log,
  toGoOver,
  choice,
  onChoose,
  titled = false,
}: PassageChooserProps) {
  const { copy, surahs, juzs, surahAliases } = data;
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const chosenBy: ChooseBy = choice.by === 'set' ? 'surah' : choice.by;
  const [by, setBy] = useState<ChooseBy>(chosenBy);
  const [query, setQuery] = useState('');
  const [highlighted, setHighlighted] = useState(0);
  useEffect(() => setBy(chosenBy), [chosenBy]);

  const pages = useMemo(
    (): Row[] =>
      Array.from({ length: MUSHAF_PAGES }, (_, i) => {
        const on = surahs.filter((s) => s.pages[0] <= i + 1 && s.pages[1] >= i + 1);
        return {
          id: i + 1,
          n: i + 1,
          title: fill(copy.pageName ?? '', { n: i + 1 }),
          line: on.map((s) => s.name).join(' · '),
        };
      }),
    [copy, surahs],
  );
  const rows = useMemo((): Row[] => {
    const asked = query.trim().toLowerCase();
    if (by === 'surah') {
      return searchPickerSurahs(surahs, query, surahAliases).map((s) => ({
        id: s.number,
        n: s.number,
        title: s.name,
        line: `${s.meaning} · ${fill(copy.verseCount ?? '', { n: s.versesCount })}`,
        arabic: s.nameArabic,
        progress: passageProgress(log, toGoOver, [{ surah: s.number, fromAyah: 1, toAyah: s.versesCount }]),
      }));
    }
    const number = /\d+/.exec(asked)?.[0];
    const keep = (row: Row) =>
      number ? String(row.id).startsWith(number) : `${row.title} ${row.line}`.toLowerCase().includes(asked);
    if (by === 'page') return pages.filter(keep);
    return juzs
      .map((juz) => ({
        id: juz.number,
        n: juz.number,
        title: fill(copy.juzName ?? '', { n: juz.number }),
        line: juz.name,
        progress: passageProgress(log, toGoOver, juz.passage),
      }))
      .filter(keep);
  }, [by, copy, juzs, log, pages, query, surahAliases, surahs, toGoOver]);

  const chosenId = choice.by !== by ? null : choice.by === 'surah' ? choice.surah : choice.from;
  const isChosen = (id: number) =>
    chosenId !== null && (choice.by === 'juz' || choice.by === 'page')
      ? id >= choice.from && id <= choice.to
      : id === chosenId;

  /** Brings a row into sight by scrolling the list alone: scrollIntoView would move the page too. */
  const reveal = (id: number | undefined | null) => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`[data-row="${id}"]`);
    if (!list || !row) return;
    const top = row.offsetTop;
    if (top < list.scrollTop || top + row.offsetHeight > list.scrollTop + list.clientHeight) {
      // Two whole rows above it, so nothing is cut at the top.
      list.scrollTop = top - 2 * row.offsetHeight;
    }
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when another row is chosen or another list opens.
  useEffect(() => reveal(chosenId), [chosenId, by]);

  const choose = (id: number) => {
    const surah = surahs.find((s) => s.number === id);
    if (by !== 'surah') onChoose({ by, from: id, to: id });
    else if (surah) onChoose({ by, surah: id, from: 1, to: surah.versesCount });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (rows.length === 0) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      const next = (highlighted + step + rows.length) % rows.length;
      setHighlighted(next);
      reveal(rows[next]?.id);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = rows[highlighted];
      if (target) choose(target.id);
    }
  };

  const words = {
    surah: {
      label: copy.pickerSearchLabel,
      placeholder: copy.searchNames,
      none: copy.pickerNoMatches,
    },
    juz: { label: copy.searchJuzLabel, placeholder: copy.searchNames, none: copy.noJuz },
    page: { label: copy.searchPageLabel, placeholder: copy.searchPage, none: copy.noPage },
  }[by];

  return (
    <div className={styles.chooser} data-titled={titled || undefined}>
      <div className={styles.head}>
        {titled ? <h2 className={blocks.heading}>{copy.chooseTitle}</h2> : null}
        <div className={styles.by}>
          <SegmentedControl
            label={copy.chooseBy ?? ''}
            fill
            value={by}
            onChange={(value) => {
              setBy(value as ChooseBy);
              setQuery('');
              setHighlighted(0);
            }}
            options={[
              { value: 'surah', label: copy.bySurah ?? '' },
              { value: 'juz', label: copy.byJuz ?? '' },
              { value: 'page', label: copy.byPage ?? '' },
            ]}
          />
        </div>
      </div>
      <div className={styles.search}>
        <Icon name="search" size={18} />
        <input
          type="search"
          className={styles.input}
          role="combobox"
          aria-expanded={true}
          aria-controls={listId}
          aria-activedescendant={rows[highlighted] ? `${listId}-${rows[highlighted]?.id}` : undefined}
          aria-label={words.label}
          placeholder={words.placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setHighlighted(0);
            if (listRef.current) listRef.current.scrollTop = 0;
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      <div className={styles.listBox}>
        {rows.length === 0 ? (
          <p className={styles.empty} role="status">
            {fill(words.none ?? '', { query: query.trim(), n: MUSHAF_PAGES })}
          </p>
        ) : null}
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={words.label}
          className={styles.list}
          hidden={rows.length === 0}
        >
          {rows.map((row, i) => {
            const over = row.progress?.toGoOver ?? 0;
            const clean =
              over === 0 && row.progress?.clean === row.progress?.total && row.progress !== undefined;
            return (
              <button
                key={row.id}
                id={`${listId}-${row.id}`}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={isChosen(row.id)}
                data-row={row.id}
                data-highlighted={(query !== '' && i === highlighted) || undefined}
                className={styles.row}
                onClick={() => choose(row.id)}
              >
                <span className={styles.number}>{row.n}</span>
                <span className={styles.words}>
                  <span className={styles.name}>{row.title}</span>
                  <span className={styles.line}>{row.line}</span>
                </span>
                {over > 0 || clean ? (
                  <span className={styles.label} data-over={over > 0 || undefined}>
                    {over > 0 ? fill(copy.labelOver ?? '', { n: over }) : copy.labelClean}
                  </span>
                ) : null}
                {row.arabic ? (
                  <span lang="ar" dir="rtl" className={`${blocks.arabic} ${styles.arabic}`}>
                    {row.arabic}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
