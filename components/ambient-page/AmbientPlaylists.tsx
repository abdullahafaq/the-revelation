import { Fragment } from 'react';
import { Icon } from '@/components/ui/Icon';
import { lengthLabel, totalSeconds } from '@/lib/ambient/length-label';
import type { AmbientPageCopy, AmbientSurah, CardPainting } from '@/lib/ambient/types';
import { fill } from '@/lib/text/template';
import styles from './AmbientPlaylists.module.css';

interface AmbientPlaylistsProps {
  t: AmbientPageCopy;
  shelves: readonly {
    id: string;
    title: string;
    painting: CardPainting;
    surahs: readonly AmbientSurah[];
  }[];
  onPlay(surahs: readonly number[]): void;
}

/** Three short sets in Discover's card look, each played in its own order by one button. */
export function AmbientPlaylists({ t, shelves, onPlay }: AmbientPlaylistsProps) {
  return (
    <ul className={styles.row} aria-label={t.setsAria}>
      {shelves.map(({ id, title, painting, surahs }) => {
        const seconds = totalSeconds(surahs.map((s) => s.seconds));
        const count = fill(t.setCount, { n: surahs.length });
        return (
          <li key={id} className={styles.card}>
            <img src={painting.src} alt="" className={styles.image} decoding="async" />
            <div className={styles.words}>
              <h2 className={styles.title}>{title}</h2>
              <p className={styles.names}>
                {/* Each name in one piece: "Al-" is never left at the end of a line. */}
                {surahs.map((s, i) => (
                  <Fragment key={s.number}>
                    {i > 0 ? ' ' : null}
                    <span>{i < surahs.length - 1 ? `${s.name},` : s.name}</span>
                  </Fragment>
                ))}
              </p>
              <p className={styles.meta}>
                {count}
                {seconds ? ` · ${fill(t.about, { length: lengthLabel(seconds, t) })}` : null}
              </p>
            </div>
            <button
              type="button"
              className={styles.play}
              aria-label={fill(t.setPlayAria, { title })}
              onClick={() => onPlay(surahs.map((s) => s.number))}
            >
              <Icon name="play" size={17} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
