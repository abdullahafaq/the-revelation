'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { useToast } from '@/components/ui/Toast';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { Verse } from '@/lib/qf/types';
import type { ReaderCopy, ReaderData } from '@/lib/reader/types';
import { ordinal } from '@/lib/text/ordinal';
import { fill } from '@/lib/text/template';
import styles from './ReaderSheet.module.css';

export type SheetView =
  | { kind: 'story' }
  | { kind: 'verse-story'; index: number }
  | { kind: 'info' }
  | { kind: 'note'; ayah: number };

interface ReaderSheetProps {
  view: SheetView | null;
  open: boolean;
  data: ReaderData;
  t: ReaderCopy;
  verses: Verse[];
  onView(view: SheetView): void;
  onClose(): void;
  onReplayMoment: (() => void) | null;
  /** Loads more verses when the note moves past the ones on screen. */
  ensureLoaded(ayah: number): Promise<boolean>;
}

/**
 * Board §6, the parts that ship in PR 1: the surah's story, one passage's story, Surah info and
 * your own note on a verse. Tafsir, Lessons and QuranReflect join this sheet in PR 2.
 */
export function ReaderSheet({
  view,
  open,
  data,
  t,
  verses,
  onView,
  onClose,
  onReplayMoment,
  ensureLoaded,
}: ReaderSheetProps) {
  const s = t.surah;
  const { surah } = data;

  // The Sheet stays mounted (closed) even before the first view, so it opens with its entrance.
  let title = '';
  let body: ReactNode = null;
  if (view?.kind === 'story') {
    title = fill(s.sheetTitleSurahStory, { surah: surah.name });
    body = <SurahStory data={data} t={s} onReplayMoment={onReplayMoment} />;
  } else if (view?.kind === 'verse-story') {
    const paragraph = data.story.behind[view.index];
    title = fill(s.sheetTitleStory, { key: paragraph?.verses ?? surah.name });
    body = paragraph ? (
      <>
        {data.story.draft ? <span className={styles.badge}>{s.draftBadge}</span> : null}
        <p className={styles.lead}>{paragraph.text}</p>
        <SourceLine text={fill(s.sourceStory, { source: paragraph.source })} t={s} href={data.reportHref} />
      </>
    ) : null;
  } else if (view?.kind === 'info') {
    title = fill(s.sheetTitleInfo, { surah: surah.name });
    body = <SurahInfo data={data} t={s} onStory={() => onView({ kind: 'story' })} />;
  } else if (view?.kind === 'note') {
    const key = `${surah.number}:${view.ayah}`;
    title = fill(s.sheetTitleReflections, { key });
    body = (
      <Note
        key={key}
        verseKey={key}
        verse={verses.find((v) => v.number === view.ayah) ?? null}
        t={t}
        onStep={(dir) => {
          const next = view.ayah + dir;
          if (next < 1 || next > surah.versesCount) return;
          void ensureLoaded(next);
          onView({ kind: 'note', ayah: next });
        }}
        first={view.ayah === 1}
        last={view.ayah === surah.versesCount}
      />
    );
  }

  return (
    <Sheet open={open} onClose={onClose} title={title} closeLabel={t.common.close}>
      <div className={styles.body}>{body}</div>
    </Sheet>
  );
}

function SourceLine({ text, t, href }: { text: string | null; t: ReaderCopy['surah']; href: string }) {
  return (
    <p className={styles.source}>
      {text ? `${text} · ` : null}
      <a href={href} target="_blank" rel="noopener noreferrer" className={styles.report}>
        {t.reportErrorLink}
      </a>
    </p>
  );
}

function SurahStory({
  data,
  t,
  onReplayMoment,
}: {
  data: ReaderData;
  t: ReaderCopy['surah'];
  onReplayMoment: (() => void) | null;
}) {
  return (
    <>
      {data.story.draft ? <span className={styles.badge}>{t.draftBadge}</span> : null}
      {data.story.behind.map((paragraph) => (
        <div key={paragraph.text} className={styles.paragraph}>
          {paragraph.verses ? <span className={styles.key}>{paragraph.verses}</span> : null}
          <p className={styles.lead}>{paragraph.text}</p>
          <p className={styles.sourceText}>{fill(t.sourceStory, { source: paragraph.source })}</p>
        </div>
      ))}
      {onReplayMoment ? (
        <div>
          <Button variant="glass" size="sm" onClick={onReplayMoment}>
            {t.momentReplay}
          </Button>
        </div>
      ) : null}
      <SourceLine text={null} t={t} href={data.reportHref} />
    </>
  );
}

function SurahInfo({ data, t, onStory }: { data: ReaderData; t: ReaderCopy['surah']; onStory(): void }) {
  const { surah } = data;
  const juz = data.firstPage.verses[0]?.juz;
  const [from, to] = surah.pages;
  const rows: [string, string][] = [
    [t.infoRevealedIn, surah.place === 'madinah' ? t.placeMadinah : t.placeMakkah],
    [t.infoOrder, fill(t.infoOrderValue, { ordinal: ordinal(surah.revealed) })],
    [t.infoAyahs, String(surah.versesCount)],
    ...(juz === undefined ? [] : [[t.infoJuz, String(juz)] as [string, string]]),
    [t.infoPages, from === to ? String(from) : `${from}–${to}`],
    [t.infoJourney, fill(t.infoJourneyValue, { id: data.era.id, title: data.era.title })],
  ];
  return (
    <>
      <dl className={styles.facts}>
        {rows.map(([k, v]) => (
          <div key={k} className={styles.fact}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {data.story.behind.length > 0 ? (
        <div>
          <Button variant="glass" size="sm" onClick={onStory}>
            {t.storyBehindButton}
          </Button>
        </div>
      ) : null}
      {data.story.line ? <p className={styles.hook}>{data.story.line}</p> : null}
      {data.info?.paragraphs.map((paragraph) => (
        <p key={paragraph} className={styles.text}>
          {paragraph}
        </p>
      ))}
      <SourceLine text={t.sourceInfo} t={t} href={data.reportHref} />
    </>
  );
}

function Note({
  verseKey,
  verse,
  t,
  onStep,
  first,
  last,
}: {
  verseKey: string;
  verse: Verse | null;
  t: ReaderCopy;
  onStep(dir: 1 | -1): void;
  first: boolean;
  last: boolean;
}) {
  const store = useProgress();
  const toast = useToast();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const s = t.surah;

  useEffect(() => {
    let live = true;
    void store.getNote(verseKey).then((note) => {
      if (live && note) setText(note.text);
    });
    return () => {
      live = false;
    };
  }, [store, verseKey]);

  const save = async () => {
    if (!text.trim()) {
      toast({ message: s.reflectionEmpty });
      return;
    }
    setSaving(true);
    try {
      await store.saveNote(verseKey, text.trim());
      toast({ message: t.toasts.savedToJournal });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {verse ? (
        <div className={styles.verse}>
          <p lang="ar" dir="rtl" className={styles.arabic}>
            {verse.text}
          </p>
          <p className={styles.translation}>{verse.translation}</p>
        </div>
      ) : null}
      <label htmlFor="reader-note" className={styles.prompt}>
        {fill(s.reflectionPrompt, { key: verseKey })}
      </label>
      <textarea
        id="reader-note"
        rows={5}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={s.reflectionPlaceholder}
        className={styles.textarea}
      />
      <div className={styles.saveRow}>
        <span className={styles.saveNote}>{s.reflectionSaveNote}</span>
        <Button variant="primary" size="sm" onClick={() => void save()} loading={saving}>
          {s.reflectionSaveButton}
        </Button>
      </div>
      <p className={styles.sourceText}>{s.sourceReflections}</p>
      <div className={styles.steps}>
        <button type="button" className={styles.step} onClick={() => onStep(-1)} disabled={first}>
          {s.sheetPreviousVerse}
        </button>
        <button type="button" className={styles.step} onClick={() => onStep(1)} disabled={last}>
          {s.sheetNextVerse}
        </button>
      </div>
    </>
  );
}
