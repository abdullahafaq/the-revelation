'use client';

import { type Ref, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { Tafsir } from '@/lib/qf/types';
import { coveredRange, isTafsir, sheetUrl } from '@/lib/reader/sheet-data';
import type { AmbientCopy, MomentData, ReaderData } from '@/lib/reader/types';
import { useSheetData } from '@/lib/reader/use-sheet-data';
import { isMostlyArabic } from '@/lib/text/script';
import { fill } from '@/lib/text/template';
import styles from './AmbientInfo.module.css';
import { AmbientPanel } from './AmbientPanel';

interface AmbientInfoProps {
  id: string;
  t: AmbientCopy;
  surah: { number: number; name: string };
  /** Null when the page hasn't got it: the panel then asks our route for it. */
  story: Pick<ReaderData['story'], 'line' | 'behind'> | null;
  ayah: number;
  watch: { loading: boolean; failed: boolean; onOpen(button: HTMLElement): void };
  onClose(): void;
  panelRef: Ref<HTMLElement>;
}

/**
 * The surah's story and the tafsir of one ayah while the recitation goes on. It stays on the ayah it
 * was opened for, so nothing moves under someone reading, and offers the one now playing.
 */
export function AmbientInfo({ id, t, surah, story, ayah, watch, onClose, panelRef }: AmbientInfoProps) {
  const s = t.surah;
  const [pinned, setPinned] = useState(ayah);
  const key = `${surah.number}:${pinned}`;
  return (
    <AmbientPanel
      id={id}
      title={fill(s.ambientInfoTitle, { surah: surah.name })}
      closeLabel={s.ambientInfoCloseAria}
      onClose={onClose}
      panelRef={panelRef}
    >
      <div className={styles.part}>
        <button
          type="button"
          className={styles.watch}
          data-loading={watch.loading || undefined}
          aria-busy={watch.loading || undefined}
          onClick={(event) => watch.onOpen(event.currentTarget)}
        >
          <Icon name="story" size={17} />
          {watch.loading ? s.ambientStoryLoading : s.ambientStoryWatch}
        </button>
        <p role="status" className={styles.text}>
          {watch.failed ? s.ambientStoryError : null}
        </p>
      </div>
      {story ? <Story t={t} story={story} /> : <FetchedStory key={surah.number} t={t} surah={surah.number} />}
      <section className={styles.part}>
        <h3 className={styles.heading}>{fill(s.ambientInfoTafsir, { key })}</h3>
        {pinned === ayah ? null : (
          <button type="button" className={styles.now} onClick={() => setPinned(ayah)}>
            {fill(s.ambientInfoNow, { key: `${surah.number}:${ayah}` })}
          </button>
        )}
        <AyahTafsir key={key} t={t} surah={surah.number} ayah={pinned} />
      </section>
    </AmbientPanel>
  );
}

function Story({ t, story }: { t: AmbientCopy; story: NonNullable<AmbientInfoProps['story']> }) {
  if (story.behind.length === 0 && !story.line) return null;
  return (
    <section className={styles.part}>
      <h3 className={styles.heading}>{t.surah.ambientInfoStory}</h3>
      {story.behind.map((paragraph) => (
        <div key={paragraph.text}>
          <p className={styles.text}>{paragraph.text}</p>
          <p className={styles.source}>{fill(t.surah.sourceStory, { source: paragraph.source })}</p>
        </div>
      ))}
      {story.behind.length === 0 ? <p className={styles.text}>{story.line}</p> : null}
    </section>
  );
}

function FetchedStory({ t, surah }: { t: AmbientCopy; surah: number }) {
  const { state, retry } = useSheetData<StoryAnswer>(`/api/recite/story/${surah}`, isStoryAnswer);
  if (state.status === 'ok')
    return <Story t={t} story={{ line: null, behind: state.data.data.story.behind }} />;
  return (
    <section className={styles.part}>
      <h3 className={styles.heading}>{t.surah.ambientInfoStory}</h3>
      {state.status === 'loading' ? <Loading t={t} /> : <Failed t={t} retry={retry} />}
    </section>
  );
}

interface StoryAnswer {
  data: Pick<MomentData, 'story'>;
}

function isStoryAnswer(value: unknown): value is StoryAnswer {
  return Array.isArray((value as StoryAnswer | null)?.data?.story?.behind);
}

function Loading({ t }: { t: AmbientCopy }) {
  return (
    <p className={styles.text} role="status">
      {t.surah.sheetLoadingAria}
    </p>
  );
}

function Failed({ t, retry }: { t: AmbientCopy; retry(): void }) {
  return (
    <div role="status">
      <p className={styles.text}>{t.surah.sheetError}</p>
      <button type="button" className={styles.now} onClick={retry}>
        {t.common.tryAgain}
      </button>
    </div>
  );
}

function AyahTafsir({ t, surah, ayah }: { t: AmbientCopy; surah: number; ayah: number }) {
  const s = t.surah;
  const { state, retry } = useSheetData<Tafsir>(sheetUrl(surah, ayah, 'tafsir'), isTafsir);
  if (state.status === 'loading') return <Loading t={t} />;
  if (state.status === 'error') return <Failed t={t} retry={retry} />;
  const tafsir = state.data.resourceName || s.tafsirFallbackName;
  const range = coveredRange(state.data.verseKeys);
  return (
    <>
      {state.data.paragraphs.length === 0 ? (
        <p className={styles.text}>{fill(s.tafsirEmpty, { key: `${surah}:${ayah}`, tafsir })}</p>
      ) : null}
      {range ? <p className={styles.source}>{fill(s.tafsirCovers, { range })}</p> : null}
      {state.data.paragraphs.map((paragraph, i) =>
        isMostlyArabic(paragraph) ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: paragraphs can repeat word for word, and the list never reorders.
          <p key={i} lang="ar" dir="rtl" className={styles.quote}>
            {paragraph}
          </p>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: as above.
          <p key={i} dir="auto" className={styles.text}>
            {paragraph}
          </p>
        ),
      )}
      <p className={styles.source}>{fill(s.sourceTafsir, { tafsir })}</p>
    </>
  );
}
