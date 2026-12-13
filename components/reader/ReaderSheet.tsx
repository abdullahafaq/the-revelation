'use client';

import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Sheet } from '@/components/ui/Sheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { noteProblem } from '@/lib/progress/note-check';
import { NOTE_MAX } from '@/lib/progress/note-limits';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { ReflectFeed, ReflectKind, Tafsir, Verse } from '@/lib/qf/types';
import { type NoteLoad, noteBox } from '@/lib/reader/note-box';
import { coveredRange, isReflectFeed, isTafsir, type SheetTab, sheetUrl } from '@/lib/reader/sheet-data';
import { isHighlightedWord, type StudyPanelView, stepVerse } from '@/lib/reader/study-panel';
import type { ReaderCopy, ReaderData } from '@/lib/reader/types';
import { type SheetData, useSheetData } from '@/lib/reader/use-sheet-data';
import { reportHref } from '@/lib/report/report-href';
import { ordinal } from '@/lib/text/ordinal';
import { isMostlyArabic } from '@/lib/text/script';
import { fill } from '@/lib/text/template';
import styles from './ReaderSheet.module.css';
import { SheetTabs } from './SheetTabs';

const PANEL_ID = 'reader-sheet-panel';

interface ReaderSheetProps {
  view: StudyPanelView | null;
  open: boolean;
  docked: boolean;
  followAlong: boolean;
  onFollowAlong(on: boolean): void;
  activeWord: { key: string; position: number } | null;
  onPlayWord(verse: Verse, position: number): void;
  data: ReaderData;
  t: ReaderCopy;
  verses: Verse[];
  onView(view: StudyPanelView): void;
  onClose(): void;
  onReplayMoment: (() => void) | null;
  /** Loads more verses when the note moves past the ones on screen. */
  ensureLoaded(ayah: number): Promise<boolean>;
}

/**
 * Board §6: the surah's story, one passage's story, Surah info, and one verse's Tafsir, Lessons,
 * Reflections (your own note above reviewed QuranReflect posts) and Words, stepped verse by verse.
 */
export function ReaderSheet({
  view,
  open,
  docked,
  followAlong,
  onFollowAlong,
  activeWord,
  onPlayWord,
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
  let toolbar: ReactNode = null;
  let headerAction: ReactNode = null;
  let footer: ReactNode = null;
  if (view?.kind === 'story') {
    title = fill(s.sheetTitleSurahStory, { surah: surah.name });
    body = <SurahStory data={data} t={s} onReplayMoment={onReplayMoment} />;
  } else if (view?.kind === 'verse-story') {
    const paragraph = data.story.behind[view.index];
    title = fill(s.sheetTitleStory, { key: paragraph?.verses ?? surah.name });
    body = paragraph ? (
      <>
        <p className={styles.lead}>{paragraph.text}</p>
        <SourceLine text={fill(s.sourceStory, { source: paragraph.source })} t={s} href={data.reportHref} />
      </>
    ) : null;
  } else if (view?.kind === 'info') {
    title = fill(s.sheetTitleInfo, { surah: surah.name });
    body = <SurahInfo data={data} t={s} onStory={() => onView({ kind: 'story' })} />;
  } else if (view?.kind === 'verse') {
    const { ayah, tab, toNote = false, focusWord } = view;
    const key = `${surah.number}:${ayah}`;
    const verseReportHref = reportHref({
      context: `${surah.name} ${key}`,
      url: `${data.siteUrl}/quran/${surah.number}#ayah-${ayah}`,
      template: data.reportTemplate,
    });
    const tabs: { value: SheetTab; label: string }[] = [
      { value: 'tafsir', label: s.sheetTabTafsir },
      { value: 'lessons', label: s.sheetTabLessons },
      { value: 'reflections', label: s.sheetTabReflections },
      { value: 'words', label: s.sheetTabWords },
    ];
    const step = (dir: 1 | -1) => {
      const next = stepVerse(view, dir, surah.versesCount);
      if (!next) return;
      void ensureLoaded(next.ayah);
      onView(next);
    };
    title = fill(
      tab === 'tafsir'
        ? s.sheetTitleTafsir
        : tab === 'lessons'
          ? s.sheetTitleLessons
          : tab === 'reflections'
            ? s.sheetTitleReflections
            : s.sheetTitleWords,
      { key },
    );
    if (docked) {
      headerAction = (
        <button
          type="button"
          className={styles.follow}
          aria-pressed={followAlong}
          onClick={() => onFollowAlong(!followAlong)}
        >
          <span className={styles.followDot} aria-hidden="true" />
          {s.sheetFollowAlong}
        </button>
      );
    }
    toolbar = (
      <SheetTabs
        label={s.sheetTabsAria}
        tabs={tabs}
        value={tab}
        panelId={PANEL_ID}
        onChange={(next) => onView({ kind: 'verse', ayah, tab: next })}
      />
    );
    footer = (
      <div className={styles.steps}>
        {/* aria-disabled, not disabled: the button keeps focus when a step lands on the first or last ayah. */}
        <button type="button" className={styles.step} onClick={() => step(-1)} aria-disabled={ayah === 1}>
          {s.sheetPreviousVerse}
        </button>
        <button
          type="button"
          className={styles.step}
          onClick={() => step(1)}
          aria-disabled={ayah === surah.versesCount}
        >
          {s.sheetNextVerse}
        </button>
      </div>
    );
    const verse = verses.find((v) => v.number === ayah) ?? null;
    body = (
      <>
        {verse ? (
          <div className={styles.verse}>
            <p lang="ar" dir="rtl" translate="no" className={`${styles.arabic} notranslate`}>
              {verse.text}
            </p>
            <p translate="no" className={`${styles.translation} notranslate`}>
              {verse.translation}
            </p>
          </div>
        ) : null}
        <div id={PANEL_ID} role="tabpanel" aria-labelledby={`${PANEL_ID}-${tab}`} className={styles.panel}>
          {tab === 'tafsir' ? (
            <TafsirPanel
              key={key}
              surah={surah.number}
              ayah={ayah}
              verseKey={key}
              t={t}
              href={verseReportHref}
            />
          ) : tab === 'lessons' ? (
            <ReflectPanel key={key} surah={surah.number} ayah={ayah} kind="lessons" verseKey={key} t={t} />
          ) : tab === 'reflections' ? (
            <>
              <Note key={key} verseKey={key} t={t} reveal={toNote} />
              <ReflectPanel
                key={`${key}-r`}
                surah={surah.number}
                ayah={ayah}
                kind="reflections"
                verseKey={key}
                t={t}
              />
            </>
          ) : (
            <WordsPanel
              key={key}
              verse={verse}
              verseKey={key}
              focusWord={focusWord ?? null}
              activeWord={activeWord?.key === key ? activeWord.position : null}
              onPlayWord={onPlayWord}
              t={s}
            />
          )}
          {tab === 'tafsir' ? null : (
            <SourceLine
              text={
                tab === 'lessons'
                  ? s.sourceLessons
                  : tab === 'reflections'
                    ? s.sourceReflections
                    : s.sourceWords
              }
              t={s}
              href={verseReportHref}
            />
          )}
        </div>
      </>
    );
  } else if (view?.kind === 'compare') {
    const { ayah } = view;
    const key = `${surah.number}:${ayah}`;
    const verse = verses.find((v) => v.number === ayah) ?? null;
    title = fill(s.sheetTitleCompare, { key });
    const step = (dir: 1 | -1) => {
      const next = ayah + dir;
      if (next < 1 || next > surah.versesCount) return;
      void ensureLoaded(next);
      onView({ kind: 'compare', ayah: next });
    };
    footer = (
      <div className={styles.steps}>
        <button type="button" className={styles.step} onClick={() => step(-1)} aria-disabled={ayah === 1}>
          {s.sheetPreviousVerse}
        </button>
        <button
          type="button"
          className={styles.step}
          onClick={() => step(1)}
          aria-disabled={ayah === surah.versesCount}
        >
          {s.sheetNextVerse}
        </button>
      </div>
    );
    body = (
      <ComparePanel
        key={key}
        verseKey={key}
        fallbackArabic={verse?.text ?? null}
        t={s}
        loadingLabel={t.common.loading}
      />
    );
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      closeLabel={t.common.close}
      toolbar={toolbar}
      headerAction={headerAction}
      footer={footer}
      docked={docked}
      scrollKey={
        view?.kind === 'verse'
          ? `${view.ayah}:${view.tab}`
          : view?.kind === 'compare'
            ? `compare:${view.ayah}`
            : view?.kind === 'verse-story'
              ? `story:${view.index}`
              : (view?.kind ?? '')
      }
    >
      <div className={styles.body}>{body}</div>
    </Sheet>
  );
}

function SourceLine({ text, t, href }: { text: string | null; t: ReaderCopy['surah']; href: string }) {
  return (
    <p className={styles.source}>
      {text ? `${text} · ` : null}
      <a href={href} className={styles.report}>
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

/** Plain text from QF: Arabic lines (quoted ayahs, duas) are set right to left in Naskh. */
function Paragraph({ text }: { text: string }) {
  return isMostlyArabic(text) ? (
    <p lang="ar" dir="rtl" className={styles.quote}>
      {text}
    </p>
  ) : (
    <p dir="auto" className={styles.text}>
      {text}
    </p>
  );
}

function Loading({ t, lines }: { t: ReaderCopy['surah']; lines: number[] }) {
  return (
    <div className={styles.loading} role="status">
      <span className="visually-hidden">{t.sheetLoadingAria}</span>
      {lines.map((width) => (
        <Skeleton key={width} shape="text" width={`${width}%`} height={11} />
      ))}
    </div>
  );
}

function Failed({ t, retry }: { t: ReaderCopy; retry(): void }) {
  return (
    <div className={styles.failed} role="status">
      <p className={styles.quiet}>{t.surah.sheetError}</p>
      <button type="button" className={styles.retry} onClick={retry}>
        {t.common.tryAgain}
      </button>
    </div>
  );
}

function TafsirPanel({
  surah,
  ayah,
  verseKey,
  t,
  href,
}: {
  surah: number;
  ayah: number;
  verseKey: string;
  t: ReaderCopy;
  href: string;
}) {
  const s = t.surah;
  const { state, retry } = useSheetData<Tafsir>(sheetUrl(surah, ayah, 'tafsir'), isTafsir);
  const name =
    state.status === 'ok' && state.data.resourceName ? state.data.resourceName : s.tafsirFallbackName;
  if (state.status === 'loading') return <Loading t={s} lines={[100, 94, 97, 88, 62]} />;
  if (state.status === 'error') return <Failed t={t} retry={retry} />;
  const { paragraphs, verseKeys } = state.data;
  const range = coveredRange(verseKeys);
  return (
    <>
      {paragraphs.length === 0 ? (
        <p className={styles.quiet}>{fill(s.tafsirEmpty, { key: verseKey, tafsir: name })}</p>
      ) : (
        <>
          <p className={styles.note}>{fill(s.tafsirNote, { tafsir: name })}</p>
          {range ? <span className={styles.key}>{fill(s.tafsirCovers, { range })}</span> : null}
          {paragraphs.map((paragraph, i) => (
            // Paragraphs can repeat word for word inside one passage, so the index keeps keys unique.
            // biome-ignore lint/suspicious/noArrayIndexKey: a static list that never reorders.
            <Paragraph key={i} text={paragraph} />
          ))}
        </>
      )}
      <SourceLine text={fill(s.sourceTafsir, { tafsir: name })} t={s} href={href} />
    </>
  );
}

function ReflectPanel({
  surah,
  ayah,
  kind,
  verseKey,
  t,
}: {
  surah: number;
  ayah: number;
  kind: ReflectKind;
  verseKey: string;
  t: ReaderCopy;
}) {
  const s = t.surah;
  const { state, retry } = useSheetData<ReflectFeed>(sheetUrl(surah, ayah, kind), isReflectFeed);
  const lessons = kind === 'lessons';
  return (
    <section className={lessons ? styles.feed : `${styles.feed} ${styles.community}`}>
      <p className={styles.note}>{fill(lessons ? s.lessonsNote : s.communityNote, { key: verseKey })}</p>
      <FeedBody state={state} retry={retry} t={t} verseKey={verseKey} lessons={lessons} />
    </section>
  );
}

function FeedBody({
  state,
  retry,
  t,
  verseKey,
  lessons,
}: {
  state: SheetData<ReflectFeed>;
  retry(): void;
  t: ReaderCopy;
  verseKey: string;
  lessons: boolean;
}) {
  const s = t.surah;
  if (state.status === 'loading') return <Loading t={s} lines={[92, 70, 84]} />;
  if (state.status === 'error') return <Failed t={t} retry={retry} />;
  const { posts, moreUrl } = state.data;
  return (
    <>
      {posts.length === 0 ? (
        <p className={styles.quiet}>{fill(lessons ? s.lessonsEmpty : s.communityEmpty, { key: verseKey })}</p>
      ) : (
        <ul className={styles.posts}>
          {posts.map((post) => {
            const author = post.author ?? s.reflectAuthorFallback;
            return (
              <li key={post.id} className={styles.post}>
                <span dir="auto" className={styles.author}>
                  {author}
                </span>
                {post.paragraphs.map((paragraph, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a static excerpt that never reorders.
                  <Paragraph key={i} text={paragraph} />
                ))}
                <a
                  href={post.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.out}
                  aria-label={fill(s.reflectReadOnAria, { author })}
                >
                  {s.reflectReadOn}
                  <Icon name="arrow" size={13} />
                </a>
              </li>
            );
          })}
        </ul>
      )}
      <a
        href={moreUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.out}
        aria-label={fill(s.reflectMoreAria, { key: verseKey })}
      >
        {s.reflectMore}
        <Icon name="arrow" size={13} />
      </a>
    </>
  );
}

/** About a second of frames for the sheet to open before the note box gives up on scrolling into view. */
const REVEAL_FRAMES = 60;

function Note({ verseKey, t, reveal }: { verseKey: string; t: ReaderCopy; reveal: boolean }) {
  const store = useProgress();
  const [text, setText] = useState('');
  // The words as the journal holds them: the box is saved for as long as it still says the same.
  const [kept, setKept] = useState('');
  const [load, setLoad] = useState<NoteLoad>('loading');
  // The skeleton is only for the first read; see noteBox.
  const [settledOnce, setSettledOnce] = useState(false);
  // Once the reader has typed, a note that lands afterwards (a slow read, a new store after sign-in)
  // must not replace their words.
  const typed = useRef(false);
  // Only the newest read may land; closing or a new store makes any in flight stale.
  const reads = useRef(0);
  const [saving, setSaving] = useState(false);
  // Said in the sheet, not as a toast: toasts sit under an open sheet, out of sight.
  const [problem, setProblem] = useState<string | null>(null);
  const s = t.surah;

  const readNote = useCallback(() => {
    reads.current += 1;
    const id = reads.current;
    setLoad('loading');
    store.getNote(verseKey).then(
      (note) => {
        if (reads.current !== id) return;
        setKept(note?.text.trim() ?? '');
        if (!typed.current) setText(note?.text ?? '');
        setLoad('ready');
        setSettledOnce(true);
      },
      () => {
        if (reads.current !== id) return;
        setLoad('failed');
        setSettledOnce(true);
      },
    );
  }, [store, verseKey]);

  useEffect(() => {
    readNote();
    return () => {
      reads.current += 1;
    };
  }, [readNote]);

  const words = text.trim();
  const saved = words !== '' && words === kept;

  const save = async () => {
    if (saved || saving) return;
    const issue = noteProblem(text);
    if (issue) {
      setProblem(issue === 'empty' ? s.reflectionEmpty : s.reflectionTooShort);
      return;
    }
    setProblem(null);
    setSaving(true);
    try {
      await store.saveNote(verseKey, words);
      setKept(words);
    } catch {
      // Not saved: the text stays in the box, so the reader can try again.
      setProblem(s.reflectionSaveFailed);
    } finally {
      setSaving(false);
    }
  };

  const box = noteBox(load, settledOnce);
  const failed = box === 'locked';
  // Once, when the box first settles: the ayah above it can fill a phone's sheet.
  const prompt = useRef<HTMLLabelElement>(null);
  const revealed = useRef(false);
  useEffect(() => {
    if (!reveal || revealed.current || box === 'skeleton') return;
    revealed.current = true;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The sheet may still be opening (no layout yet), when scrolling does nothing: wait for it.
    let frame = 0;
    let tries = 0;
    const tryScroll = () => {
      const el = prompt.current;
      if (el && el.getClientRects().length > 0) {
        el.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
      } else if (tries++ < REVEAL_FRAMES) frame = requestAnimationFrame(tryScroll);
    };
    frame = requestAnimationFrame(tryScroll);
    return () => cancelAnimationFrame(frame);
  }, [reveal, box]);
  const message = failed ? t.common.errorTitle : problem;
  return (
    <>
      <label ref={prompt} htmlFor="reader-note" className={styles.prompt}>
        {fill(s.reflectionPrompt, { key: verseKey })}
      </label>
      {box === 'skeleton' ? (
        <div role="status">
          <span className="visually-hidden">{t.common.loading}</span>
          <Skeleton className={styles.noteSkeleton} />
        </div>
      ) : (
        <textarea
          id="reader-note"
          rows={5}
          maxLength={NOTE_MAX}
          value={text}
          // Unread, the account may hold a note this box would write over: it takes typing only once
          // the read lands. A failed read also says so and looks it, rather than invite typing.
          readOnly={box !== 'open'}
          aria-describedby={failed ? 'reader-note-status' : undefined}
          onChange={(e) => {
            typed.current = true;
            setText(e.target.value);
            setProblem(null);
          }}
          placeholder={failed ? s.reflectionUnavailable : s.reflectionPlaceholder}
          className={failed ? `${styles.textarea} ${styles.locked}` : styles.textarea}
        />
      )}
      <div className={styles.saveRow}>
        <span
          id="reader-note-status"
          className={message || saved ? styles.saveProblem : styles.saveNote}
          aria-live="polite"
        >
          {message ?? (saved ? s.reflectionSaveNote : s.reflectionPrivate)}
        </span>
        {failed ? (
          <Button variant="primary" size="sm" onClick={readNote}>
            {t.common.tryAgain}
          </Button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            onClick={() => void save()}
            loading={saving}
            disabled={load !== 'ready'}
            icon={saved ? <Icon name="check" size={15} /> : undefined}
            className={saved ? `${styles.save} ${styles.saved}` : styles.save}
          >
            {saved ? s.reflectionSavedButton : s.reflectionSaveButton}
          </Button>
        )}
      </div>
    </>
  );
}

function WordsPanel({
  verse,
  verseKey,
  focusWord,
  activeWord,
  onPlayWord,
  t,
}: {
  verse: Verse | null;
  verseKey: string;
  focusWord: number | null;
  activeWord: number | null;
  onPlayWord(verse: Verse, position: number): void;
  t: ReaderCopy['surah'];
}) {
  const gridRef = useRef<HTMLOListElement>(null);
  const highlighted = activeWord ?? focusWord;

  useEffect(() => {
    if (focusWord === null) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frame = requestAnimationFrame(() => {
      const card = gridRef.current?.querySelector<HTMLElement>(`[data-word-pos="${focusWord}"]`);
      card?.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusWord]);

  if (!verse) return <Loading t={t} lines={[90, 76, 84]} />;
  if (verse.words.length === 0) {
    return <p className={styles.quiet}>{fill(t.wordsEmpty, { key: verseKey })}</p>;
  }
  return (
    <>
      <p className={styles.note}>{t.wordsNote}</p>
      <ol ref={gridRef} dir="rtl" className={styles.wordsGrid}>
        {verse.words.map((word) => {
          const on = isHighlightedWord(word.position, highlighted);
          return (
            <li
              key={word.position}
              // biome-ignore lint/a11y/noNoninteractiveTabindex: each word card is keyboard-reachable alongside its play button.
              tabIndex={0}
              data-word-pos={word.position}
              data-highlighted={on ? '' : undefined}
              className={styles.wordCard}
            >
              <span lang="ar" dir="rtl" translate="no" className={`${styles.wordArabic} notranslate`}>
                {word.text}
              </span>
              {word.transliteration ? (
                <span dir="ltr" className={styles.wordTranslit}>
                  {word.transliteration}
                </span>
              ) : null}
              {word.translation ? (
                <span dir="ltr" className={styles.wordMeaning}>
                  {word.translation}
                </span>
              ) : null}
              {word.audioUrl ? (
                <button
                  type="button"
                  className={styles.wordPlay}
                  onClick={() => onPlayWord(verse, word.position)}
                  aria-label={fill(t.wordsPlayAria, { n: word.position })}
                >
                  <Icon name="play" size={13} />
                </button>
              ) : null}
            </li>
          );
        })}
      </ol>
    </>
  );
}

interface CompareResponse {
  key: string;
  arabic: string;
  translations: { id: number; name: string; text: string }[];
}

function ComparePanel({
  verseKey,
  fallbackArabic,
  t,
  loadingLabel,
}: {
  verseKey: string;
  fallbackArabic: string | null;
  t: ReaderCopy['surah'];
  loadingLabel: string;
}) {
  const [state, setState] = useState<
    { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: CompareResponse }
  >({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    void attempt;
    const controller = new AbortController();
    setState({ status: 'loading' });
    fetch(`/api/translations/${encodeURIComponent(verseKey)}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('bad status');
        return res.json() as Promise<CompareResponse>;
      })
      .then((data) => setState({ status: 'ready', data }))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setState({ status: 'error' });
      });
    return () => controller.abort();
  }, [verseKey, attempt]);

  const arabic = state.status === 'ready' ? state.data.arabic : fallbackArabic;

  return (
    <>
      {arabic ? (
        <div className={styles.verse}>
          <p lang="ar" dir="rtl" translate="no" className={`${styles.arabic} notranslate`}>
            {arabic}
          </p>
        </div>
      ) : null}
      {state.status === 'loading' ? (
        <div className={styles.compareList} role="status" aria-label={loadingLabel}>
          <Skeleton width="100%" height={76} />
          <Skeleton width="100%" height={76} />
          <Skeleton width="100%" height={76} />
        </div>
      ) : state.status === 'error' ? (
        <div className={styles.empty}>
          <p>{t.compareError}</p>
          <Button variant="glass" onClick={() => setAttempt((n) => n + 1)}>
            {t.compareRetry}
          </Button>
        </div>
      ) : (
        <div className={styles.compareList}>
          {state.data.translations.map((item) => (
            <article key={item.id} className={styles.compareCard}>
              <p className={styles.compareLabel}>{item.name}</p>
              <p translate="no" className={`${styles.compareText} notranslate`}>
                {item.text}
              </p>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
