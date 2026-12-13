'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { Verse } from '@/lib/qf/types';
import { drawVerseShareCard, SHARE_SIZES, type ShareSize } from '@/lib/reader/share-card';
import type { ReaderCopy } from '@/lib/reader/types';
import styles from './ShareVerseImageDialog.module.css';

interface ShareVerseImageDialogProps {
  verse: Verse | null;
  surahName: string;
  sceneSrc: string;
  t: ReaderCopy['surah'];
  onClose(): void;
}

export function ShareVerseImageDialog({
  verse,
  surahName,
  sceneSrc,
  t,
  onClose,
}: ShareVerseImageDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [size, setSize] = useState<ShareSize>('4:5');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (verse && !dialog.open) dialog.showModal();
    else if (!verse && dialog.open) dialog.close();
  }, [verse]);

  useEffect(() => {
    if (!verse || !canvasRef.current) return;
    let cancelled = false;
    setReady(false);
    void drawVerseShareCard(canvasRef.current, {
      size,
      arabic: verse.text,
      translation: verse.translation,
      surahName,
      verseKey: verse.key,
      sceneSrc,
      domainLabel: t.shareCardDomain,
    }).then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [verse, surahName, sceneSrc, size, t.shareCardDomain]);

  async function shareOrDownload() {
    const canvas = canvasRef.current;
    if (!canvas || !verse) return;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return;
    const filename = `${surahName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${verse.key.replace(':', '-')}.png`;
    const file = new File([blob], filename, { type: 'image/png' });

    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `${surahName} · ${verse.key}` });
        return;
      } catch {
        // User cancelled or share unavailable — fall through to download only if not AbortError.
        return;
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      onCancel={onClose}
      onMouseDown={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className={styles.head}>
        <h2 className={styles.title}>{t.shareCardTitle}</h2>
        <button type="button" className={styles.closeBtn} aria-label={t.shareCardCloseAria} onClick={onClose}>
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className={styles.body}>
        <canvas ref={canvasRef} className={styles.canvas} style={{ aspectRatio: size.replace(':', ' / ') }} />
        <div className={styles.actions}>
          <fieldset className={styles.sizes} aria-label={t.shareCardSizeAria}>
            {(Object.keys(SHARE_SIZES) as ShareSize[]).map((option) => (
              <button
                key={option}
                type="button"
                className={styles.size}
                aria-pressed={option === size}
                onClick={() => setSize(option)}
              >
                {option}
              </button>
            ))}
          </fieldset>
          <button
            type="button"
            className={styles.actionBtn}
            disabled={!ready}
            onClick={() => void shareOrDownload()}
          >
            <Icon name="share" size={16} />
            <span>{t.shareCardAction}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
