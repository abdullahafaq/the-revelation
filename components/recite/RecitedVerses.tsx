'use client';

import { type MouseEvent, memo, useMemo, useRef } from 'react';
import { VerseRow } from '@/components/reader/VerseRow';
import { Skeleton } from '@/components/ui/Skeleton';
import type { Verse } from '@/lib/qf/types';
import { type AyahKey, ayahKey } from '@/lib/recite/passage';
import { isRecitedWord, type ReciteSessionState, resolveHighlight, wordKey } from '@/lib/recite/state';
import type { WordPosition } from '@/lib/recite/types';
import { useFollow } from '@/lib/recite/use-follow';
import type { VersesStatus } from '@/lib/recite/use-surah-verses';
import { packWordState, unpackWordState } from '@/lib/recite/word-flags';
import { fill } from '@/lib/text/template';
import styles from './RecitedVerses.module.css';

interface RecitedVersesProps {
  surah: { number: number; name: string };
  verses: readonly Verse[];
  status: VersesStatus;
  session: ReciteSessionState;
  /** Whether a word is shown before it is recited. Null hides nothing (following a free recitation). */
  prompted: ((ayah: number, word: number) => boolean) | null;
  /** The word shown faintly: peeked at, or the hint after a silence. */
  hint: WordPosition | null;
  /** Ayahs whose translation may show; null shows every one. */
  translated: ReadonlySet<AyahKey> | null;
  wordByWord: boolean;
  copy: Record<string, string>;
  onWord?: ((word: WordPosition, hidden: boolean) => void) | undefined;
  onRetry(): void;
}

interface RowProps {
  verse: Verse;
  surahName: string;
  /** One character per word (`packWordState`), so `memo` compares the whole verse at a glance. */
  packed: string;
  activeWord: number | null;
  current: boolean;
  showTranslation: boolean;
  hiddenAria: string | undefined;
  wordByWord: boolean;
}

const Row = memo(function Row({
  verse,
  surahName,
  packed,
  activeWord,
  current,
  showTranslation,
  hiddenAria,
  wordByWord,
}: RowProps) {
  const wordState = useMemo(() => {
    const index = new Map(verse.words.map((w, i) => [w.position, i]));
    return (position: number) => unpackWordState(packed, index.get(position) ?? 0);
  }, [packed, verse]);
  return (
    <VerseRow
      verse={verse}
      surahName={surahName}
      audio={current ? 'playing' : null}
      activeWord={activeWord}
      wordByWord={wordByWord}
      hideTools
      showTranslation={showTranslation}
      hiddenVerseAria={hiddenAria}
      wordState={wordState}
      suppressActiveGlow
    />
  );
});

/**
 * The ayahs being recited, in the reader's own rows. The highlight sits only on a word the listener really
 * heard; where Tilawa and QF count an ayah's words differently, the whole ayah lights instead (D-111).
 */
export function RecitedVerses({
  surah,
  verses,
  status,
  session,
  prompted,
  hint,
  translated,
  wordByWord,
  copy,
  onWord,
  onRetry,
}: RecitedVersesProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const active = session.activeWord?.surah === surah.number ? session.activeWord : null;
  const pill = useFollow(listRef, active?.ayah ?? null, active?.word ?? null, verses.length > 0);

  const tapWord = (event: MouseEvent<HTMLElement>) => {
    const word = (event.target as HTMLElement).closest<HTMLElement>('[data-word]');
    const ayah = word?.closest<HTMLElement>('[data-ayah]')?.dataset.ayah;
    if (!word || !ayah || !onWord) return;
    onWord(
      { surah: surah.number, ayah: Number(ayah), word: Number(word.dataset.word) },
      word.dataset.hidden !== undefined,
    );
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a pointer shortcut; the bar's Peek button is the accessible control.
    // biome-ignore lint/a11y/useKeyWithClickEvents: as above, words deliberately aren't focusable.
    <div ref={listRef} className={styles.list} data-tappable={onWord ? true : undefined} onClick={tapWord}>
      {pill ? (
        <div
          className={styles.pill}
          aria-hidden="true"
          data-visible={pill.visible || undefined}
          style={{
            transform: `translate3d(${pill.x}px, ${pill.y}px, 0)`,
            width: `${pill.width}px`,
            height: `${pill.height}px`,
          }}
        />
      ) : null}

      {verses.length > 0 ? (
        verses.map((verse) => {
          const current = active?.ayah === verse.number;
          const highlight = current
            ? resolveHighlight(verse.words.length, active.word)
            : { kind: 'none' as const };
          const activeWord = highlight.kind === 'word' ? highlight.position : null;
          let anyHidden = false;
          let packed = '';
          for (const { position } of verse.words) {
            const at = { surah: surah.number, ayah: verse.number, word: position };
            const said = isRecitedWord(session, at);
            const slip = session.slipsByWord.has(wordKey(at));
            const isActive = activeWord === position;
            const hinted = hint !== null && wordKey(hint) === wordKey(at) && !said && !slip;
            const hidden =
              prompted !== null &&
              !said &&
              !slip &&
              !isActive &&
              !hinted &&
              !prompted(verse.number, position);
            anyHidden ||= hidden;
            packed += packWordState({
              hidden,
              revealed: prompted !== null && !hidden,
              recited: current && said && !isActive,
              slip,
              hint: hinted,
            });
          }
          return (
            <Row
              key={verse.key}
              verse={verse}
              surahName={surah.name}
              packed={packed}
              activeWord={activeWord}
              current={current}
              showTranslation={
                translated === null || translated.has(ayahKey({ surah: surah.number, ayah: verse.number }))
              }
              hiddenAria={anyHidden ? fill(copy.verseHiddenAria ?? '', { n: verse.number }) : undefined}
              wordByWord={wordByWord}
            />
          );
        })
      ) : status === 'error' ? (
        <div className={styles.error} role="alert">
          <p>{copy.versesError}</p>
          <button type="button" className={styles.retry} onClick={onRetry}>
            {copy.errorRetry}
          </button>
        </div>
      ) : (
        <div className={styles.skeleton} role="status" aria-label={copy.versesLoading}>
          <Skeleton width="92%" height={34} shape="text" />
          <Skeleton width="78%" height={34} shape="text" />
          <Skeleton width="86%" height={34} shape="text" />
        </div>
      )}
    </div>
  );
}
