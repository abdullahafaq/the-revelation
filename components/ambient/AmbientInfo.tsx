'use client';

import { type Ref, useState } from 'react';
import type { Tafsir } from '@/lib/qf/types';
import { coveredRange, isTafsir, sheetUrl } from '@/lib/reader/sheet-data';
import type { AmbientCopy, ReaderData } from '@/lib/reader/types';
import { useSheetData } from '@/lib/reader/use-sheet-data';
import { isMostlyArabic } from '@/lib/text/script';
import { fill } from '@/lib/text/template';
import styles from './AmbientInfo.module.css';
import { AmbientPanel } from './AmbientPanel';

interface AmbientInfoProps {
  id: string;
  t: AmbientCopy;
  surah: { number: number; name: string };
  story: Pick<ReaderData['story'], 'line' | 'behind'>;
  ayah: number;
  onClose(): void;
  panelRef: Ref<HTMLElement>;
}

/**
 * The surah's story and the tafsir of one ayah while the recitation goes on. It stays on the ayah it
 * was opened for, so nothing moves under someone reading, and offers the one now playing.
 */
export function AmbientInfo({ id, t, surah, story, ayah, onClose, panelRef }: AmbientInfoProps) {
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
      {story.behind.length > 0 || story.line ? (
        <section className={styles.part}>
          <h3 className={styles.heading}>{s.ambientInfoStory}</h3>
          {story.behind.length > 0 ? (
            story.behind.map((paragraph) => (
              <div key={paragraph.text}>
                <p className={styles.text}>{paragraph.text}</p>
                <p className={styles.source}>{fill(s.sourceStory, { source: paragraph.source })}</p>
              </div>
            ))
          ) : (
            <p className={styles.text}>{story.line}</p>
          )}
        </section>
      ) : null}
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

function AyahTafsir({ t, surah, ayah }: { t: AmbientCopy; surah: number; ayah: number }) {
  const s = t.surah;
  const { state, retry } = useSheetData<Tafsir>(sheetUrl(surah, ayah, 'tafsir'), isTafsir);
  if (state.status === 'loading')
    return (
      <p className={styles.text} role="status">
        {s.sheetLoadingAria}
      </p>
    );
  if (state.status === 'error')
    return (
      <div role="status">
        <p className={styles.text}>{s.sheetError}</p>
        <button type="button" className={styles.now} onClick={retry}>
          {t.common.tryAgain}
        </button>
      </div>
    );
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
