'use client';

import { fill } from '@/lib/text/template';
import { DownloadNotice } from './ListenerOrb';
import { ListenerPanel } from './ListenerPanel';
import styles from './ReciteHero.module.css';
import { useRecite } from './recite-context';

/** The title and the microphone on the painting, in every state of finding a verse. */
export function ReciteHero() {
  const r = useRecite();
  const { copy } = r;

  return (
    <div className={styles.hero}>
      <p className={styles.eyebrow}>{copy.eyebrow}</p>
      <h1 className={styles.title}>{copy.title}</h1>
      <ListenerPanel
        phase={r.phase}
        error={r.error}
        copy={copy}
        level={r.level}
        startAria={copy.findMicAria ?? ''}
        idle={
          <>
            <p className={styles.privacy}>{copy.privacyLine}</p>
            <DownloadNotice copy={copy} className={styles.notice ?? ''} />
          </>
        }
        listening={
          r.places.length > 1 ? (
            <>
              <p className={styles.lead}>{fill(copy.ambiguousHeading ?? '', { n: r.places.length })}</p>
              <div className={styles.places}>
                {r.places.map((place) => (
                  <button key={place.key} type="button" className={styles.place} onClick={place.choose}>
                    {fill(copy.ambiguousChip ?? '', { surah: place.name, ayah: place.ayah })}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className={styles.lead} role="status">
              {r.slow ? copy.listeningSlow : copy.listeningPrompt}
            </p>
          )
        }
        onStart={r.start}
        onContinue={r.resume}
        onStop={r.stop}
        onDismiss={r.reset}
      />
    </div>
  );
}
