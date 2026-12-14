'use client';

import { type MouseEvent, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { filmEmbedUrl } from '@/lib/security/youtube';
import styles from './Film.module.css';

interface FilmPlayerProps {
  youtubeId: string;
  playLabel: string;
  title: string;
  poster: { src: string; portrait?: string | undefined; width: number; height: number };
}

/**
 * Our own poster until it is pressed, so nothing loads from YouTube before then. It is a link, so
 * without JavaScript, or opened in a new tab, it goes to the film on YouTube.
 */
export function FilmPlayer({ youtubeId, playLabel, title, poster }: FilmPlayerProps) {
  const [playing, setPlaying] = useState(false);

  if (playing) {
    return (
      <iframe
        ref={(frame) => frame?.focus()}
        className={styles.player}
        src={filmEmbedUrl(youtubeId)}
        title={title}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
      />
    );
  }

  const play = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setPlaying(true);
  };

  return (
    <a
      className={styles.poster}
      href={`https://www.youtube.com/watch?v=${youtubeId}`}
      aria-label={playLabel}
      onClick={play}
    >
      <picture>
        {poster.portrait ? <source media="(max-width: 743px)" srcSet={poster.portrait} /> : null}
        <img
          src={poster.src}
          alt=""
          width={poster.width}
          height={poster.height}
          className={styles.image}
          loading="lazy"
          decoding="async"
        />
      </picture>
      <span className={styles.play} aria-hidden="true">
        <Icon name="play" size={30} />
      </span>
    </a>
  );
}
