import styles from './Film.module.css';
import { FilmPlayer } from './FilmPlayer';
import reveal from './Reveal.module.css';
import { SectionIntro } from './SectionIntro';

interface FilmProps {
  id: string;
  eyebrow: string;
  heading: string;
  emphasis: string;
  youtubeId: string;
  playLabel: string;
  title: string;
  poster: { src: string; portrait?: string | undefined; width: number; height: number };
}

/** The four-minute film, on the night between "What's inside" and the dawn (D-176). */
export function Film({ id, eyebrow, heading, emphasis, ...player }: FilmProps) {
  return (
    <section className={styles.section} aria-labelledby={id}>
      <SectionIntro id={id} eyebrow={eyebrow} heading={heading} emphasis={emphasis} />
      <div className={[styles.frame, reveal.reveal].join(' ')}>
        <FilmPlayer {...player} />
      </div>
    </section>
  );
}
