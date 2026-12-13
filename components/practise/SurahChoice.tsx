'use client';

import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { Passage } from '@/lib/recite/passage';
import { searchPickerSurahs } from '@/lib/recite/picker-search';
import { formatShortDate, isSameDay, type PracticeLog } from '@/lib/recite/practice-log';
import type { PractiseData } from '@/lib/recite/practise-types';
import { fill } from '@/lib/text/template';
import { NumberField } from './NumberField';
import styles from './SurahChoice.module.css';

interface SurahChoiceProps {
  data: PractiseData;
  log: PracticeLog;
  passage: Passage;
  onChoose(passage: Passage): void;
}

/** Find a surah by name, meaning or number, then narrow it to the ayahs wanted. */
export function SurahChoice({ data, log, passage, onChoose }: SurahChoiceProps) {
  const { surahs, surahAliases, copy } = data;
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [highlighted, setHighlighted] = useState(0);

  const [only] = passage;
  const part = passage.length === 1 ? only : undefined;
  const chosen = surahs.find((s) => s.number === part?.surah);
  const shown = useMemo(() => searchPickerSurahs(surahs, query, surahAliases), [surahs, query, surahAliases]);

  // Brings the chosen surah into sight when it was picked elsewhere (a link, Continue). Scrolls the list
  // alone: scrollIntoView would move the page too.
  const chosenNumber = chosen?.number;
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`[data-surah="${chosenNumber}"]`);
    if (!list || !row) return;
    const top = row.offsetTop;
    if (top < list.scrollTop || top + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = top - (list.clientHeight - row.offsetHeight) / 2;
    }
  }, [chosenNumber]);

  const choose = (number: number) => {
    const surah = surahs.find((s) => s.number === number);
    if (surah) onChoose([{ surah: number, fromAyah: 1, toAyah: surah.versesCount }]);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (shown.length === 0) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      const next = (highlighted + step + shown.length) % shown.length;
      setHighlighted(next);
      const list = listRef.current;
      const row = list?.querySelector<HTMLElement>(`[data-index="${next}"]`);
      if (list && row) list.scrollTop = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = shown[highlighted];
      if (target) choose(target.number);
    }
  };

  const practised = (number: number): string | null => {
    const record = log[number];
    if (!record) return null;
    const today = new Date().toISOString();
    const at = record.lastCleanAt ?? record.lastRunAt;
    const [todayKey, dateKey] = record.lastCleanAt
      ? ['pickerLastCleanToday', 'pickerLastCleanDate']
      : ['pickerLastRunToday', 'pickerLastRunDate'];
    const last = isSameDay(at, today)
      ? (copy[todayKey] ?? '')
      : fill(copy[dateKey] ?? '', { date: formatShortDate(at) });
    return record.runs === 1
      ? fill(copy.pickerPractisedOne ?? '', { last })
      : fill(copy.pickerPractisedMany ?? '', { n: record.runs, last });
  };

  return (
    <div className={styles.choice}>
      <div className={styles.finder}>
        <div className={styles.search}>
          <Icon name="search" size={18} />
          <input
            type="search"
            className={styles.input}
            role="combobox"
            aria-expanded={true}
            aria-controls={listId}
            aria-activedescendant={shown[highlighted] ? `${listId}-${shown[highlighted]?.number}` : undefined}
            aria-label={copy.pickerSearchLabel}
            placeholder={copy.pickerSearchPlaceholder}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlighted(0);
              if (listRef.current) listRef.current.scrollTop = 0;
            }}
            onKeyDown={onKeyDown}
          />
        </div>
        {shown.length === 0 ? (
          <p className={styles.empty} role="status">
            {fill(copy.pickerNoMatches ?? '', { query: query.trim() })}
          </p>
        ) : null}
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={copy.pickerSearchLabel}
          className={styles.list}
          hidden={shown.length === 0}
        >
          {shown.map((s, i) => {
            const line = practised(s.number);
            return (
              <button
                key={s.number}
                id={`${listId}-${s.number}`}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={s.number === chosenNumber}
                data-surah={s.number}
                data-index={i}
                data-highlighted={i === highlighted || undefined}
                className={styles.option}
                onClick={() => choose(s.number)}
              >
                <span className={styles.badge}>{s.number}</span>
                <span className={styles.meta}>
                  <span className={styles.name}>{s.name}</span>
                  <span className={styles.sub}>
                    {s.meaning} · {fill(copy.verseCount ?? '', { n: s.versesCount })}
                  </span>
                  {line ? <span className={styles.practised}>{line}</span> : null}
                </span>
                <span lang="ar" dir="rtl" className={styles.arabic}>
                  {s.nameArabic}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {part && chosen ? (
        <div className={styles.range}>
          <p className={styles.chosen}>{chosen.name}</p>
          <NumberField
            label={copy.pickerFromLabel ?? ''}
            value={part.fromAyah}
            min={1}
            max={chosen.versesCount}
            onChange={(fromAyah) =>
              onChoose([{ ...part, fromAyah, toAyah: Math.max(fromAyah, part.toAyah) }])
            }
          />
          <NumberField
            label={copy.pickerToLabel ?? ''}
            value={part.toAyah}
            min={part.fromAyah}
            max={chosen.versesCount}
            onChange={(toAyah) => onChoose([{ ...part, toAyah }])}
          />
        </div>
      ) : null}
    </div>
  );
}
