import { type FocusEvent, type Ref, useId } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { ReaderCopy, SurahLink } from '@/lib/reader/types';
import type { Ambient } from '@/lib/reader/use-ambient';
import { fill } from '@/lib/text/template';
import styles from './AmbientControls.module.css';
import { AmbientGoTo } from './AmbientGoTo';
import { AmbientReciter, type AmbientReciterProps } from './AmbientReciter';
import { AmbientSleep } from './AmbientSleep';

interface AmbientControlsProps {
  t: ReaderCopy['surah'];
  ambient: Ambient;
  surah: Pick<SurahLink, 'number' | 'versesCount'>;
  hidden: boolean;
  bookmarked: boolean;
  onBookmark(): void;
  reciter: AmbientReciterProps;
  customiseId: string;
  customiseOpen: boolean;
  onCustomise(): void;
  sleepOpen: boolean;
  onSleep(): void;
  goToOpen: boolean;
  onGoTo(): void;
  onClosePanel(): void;
  /** Whichever of the two small menus is open, so a press inside it isn't taken for one outside. */
  menuRef: Ref<HTMLElement>;
  onFocus(event: FocusEvent<HTMLElement>): void;
  onBlur(event: FocusEvent<HTMLElement>): void;
}

/** The bar: place in the surah along its top edge, then only what a listener reaches for often. */
export function AmbientControls(props: AmbientControlsProps) {
  const { t, ambient, surah } = props;
  const goToId = useId();
  const key = `${surah.number}:${ambient.ayah}`;
  const position = { n: ambient.ayah, total: surah.versesCount };
  const loopStatus =
    ambient.loop === 'ayah'
      ? t.ambientLoopStatusAyah
      : ambient.loop === 'surah'
        ? t.ambientLoopStatusSurah
        : null;
  return (
    <div className={styles.dock} data-hidden={props.hidden || undefined}>
      {props.goToOpen ? (
        <AmbientGoTo
          id={goToId}
          t={t}
          ayah={ambient.ayah}
          total={surah.versesCount}
          onGo={(ayah) => {
            ambient.goTo(ayah);
            props.onClosePanel();
          }}
          panelRef={props.menuRef}
        />
      ) : null}
      <button
        type="button"
        className={styles.position}
        aria-expanded={props.goToOpen}
        aria-controls={goToId}
        onClick={props.onGoTo}
        onFocus={props.onFocus}
        onBlur={props.onBlur}
      >
        {fill(t.ambientPosition, { key, ...position })}
        {loopStatus ? <span className={styles.loop}> · {loopStatus}</span> : null}
        <span className="visually-hidden">. {t.ambientGoToTitle}</span>
      </button>
      <div
        role="toolbar"
        aria-label={t.ambientControlsAria}
        className={styles.bar}
        onFocus={props.onFocus}
        onBlur={props.onBlur}
      >
        <div
          role="progressbar"
          aria-label={t.ambientProgressAria}
          aria-valuemin={1}
          aria-valuemax={surah.versesCount}
          aria-valuenow={ambient.ayah}
          aria-valuetext={fill(t.ambientPositionAria, position)}
          className={styles.progress}
        >
          <div
            className={styles.reached}
            style={{ transform: `scaleX(${ambient.ayah / surah.versesCount})` }}
          />
        </div>
        <div className={styles.transport}>
          <button
            type="button"
            className={styles.button}
            onClick={() => ambient.step(-1)}
            aria-label={t.playerPreviousVerseAria}
          >
            <Icon name="left" size={18} />
          </button>
          <button
            type="button"
            className={styles.play}
            onClick={ambient.toggle}
            aria-label={ambient.playing ? t.playerPauseAria : t.playerPlayAria}
            aria-busy={ambient.loading || undefined}
          >
            <Icon name={ambient.playing ? 'pause' : 'play'} size={17} />
          </button>
          <button
            type="button"
            className={styles.button}
            onClick={() => ambient.step(1)}
            aria-label={t.playerNextVerseAria}
          >
            <Icon name="right" size={18} />
          </button>
        </div>
        <span className={styles.divider} aria-hidden="true" />
        <span className={styles.reciter}>
          <AmbientReciter {...props.reciter} />
        </span>
        <button
          type="button"
          className={styles.button}
          aria-pressed={props.bookmarked}
          aria-label={fill(props.bookmarked ? t.ambientBookmarkOffAria : t.ambientBookmarkAria, { key })}
          onClick={props.onBookmark}
        >
          <Icon name="bookmark" size={18} />
        </button>
        <AmbientSleep
          t={t}
          sleep={ambient.sleep}
          open={props.sleepOpen}
          onToggle={props.onSleep}
          onClose={props.onClosePanel}
          menuRef={props.sleepOpen ? props.menuRef : null}
        />
        <button
          type="button"
          className={styles.customise}
          aria-expanded={props.customiseOpen}
          aria-controls={props.customiseId}
          aria-label={t.ambientCustomise}
          onClick={props.onCustomise}
        >
          <Icon name="sliders" size={16} />
          <span className={styles.word}>{t.ambientCustomise}</span>
        </button>
      </div>
    </div>
  );
}
