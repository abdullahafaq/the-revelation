'use client';

import { type MouseEvent, type Ref, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { afterQueue, type PlayOrder } from '@/lib/ambient/up-next';
import type { UpNextControls } from '@/lib/ambient/use-up-next';
import type { ReaderCopy } from '@/lib/reader/types';
import { matchSurahs } from '@/lib/search/match';
import type { SearchChapter } from '@/lib/search/types';
import { fill } from '@/lib/text/template';
import { AmbientPanel } from './AmbientPanel';
import { AmbientSegmented } from './AmbientSegmented';
import styles from './AmbientUpNext.module.css';

interface AmbientUpNextProps {
  id: string;
  t: ReaderCopy['surah'];
  surah: { number: number; name: string };
  position: string;
  upNext: UpNextControls;
  revelationOrder: readonly number[];
  /** Every surah's name, or null while search's list is on its way. */
  chapters: readonly SearchChapter[] | null;
  nameOf(surah: number): string;
  onAnnounce(text: string): void;
  onClose(): void;
  panelRef: Ref<HTMLElement>;
}

const AFTER_SHOWN = 3;
const MATCHES_SHOWN = 5;

/** Keeps the focus on the arrow just pressed, whose row has moved; without it the next press is lost. */
function keepFocus(event: MouseEvent<HTMLButtonElement>) {
  const button = event.currentTarget;
  requestAnimationFrame(() => button.focus({ preventScroll: true }));
}

/** Now playing, the listener's queue, and what autoplay goes on to after it. */
export function AmbientUpNext(props: AmbientUpNextProps) {
  const { t, upNext, chapters, nameOf, onAnnounce } = props;
  const { queue, autoplay, order } = upNext.state;
  const [query, setQuery] = useState('');
  const matches = chapters ? matchSurahs(chapters, query, MATCHES_SHOWN) : [];
  const after = afterQueue(upNext.state, props.surah.number, props.revelationOrder, AFTER_SHOWN);

  const add = (surah: number) => {
    upNext.add(surah);
    onAnnounce(fill(t.ambientQueueAnnounceAdded, { surah: nameOf(surah) }));
  };
  const remove = (surah: number) => {
    upNext.remove(surah);
    onAnnounce(fill(t.ambientQueueAnnounceRemoved, { surah: nameOf(surah) }));
  };
  /** The row goes, and its button with it: the panel itself takes the focus. */
  const focusPanel = (event: MouseEvent<HTMLButtonElement>) =>
    event.currentTarget.closest<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });

  return (
    <AmbientPanel
      id={props.id}
      title={t.ambientUpNext}
      closeLabel={t.ambientUpNextCloseAria}
      onClose={props.onClose}
      panelRef={props.panelRef}
    >
      <section className={styles.part}>
        <h3 className={styles.heading}>{t.ambientNowPlaying}</h3>
        <p className={styles.now}>
          {props.surah.name}
          <span className={styles.faint}>{props.position}</span>
        </p>
      </section>

      <section className={styles.part}>
        <div className={styles.headRow}>
          <h3 className={styles.heading}>{t.ambientQueue}</h3>
          {queue.length > 0 ? (
            <button
              type="button"
              className={styles.clear}
              onClick={(event) => {
                focusPanel(event);
                upNext.clear();
              }}
            >
              {t.ambientQueueClear}
            </button>
          ) : null}
        </div>
        {queue.length === 0 ? (
          <p className={styles.faint}>{t.ambientQueueEmpty}</p>
        ) : (
          <ol className={styles.list}>
            {queue.map((surah, i) => (
              <li key={surah} className={styles.row}>
                <span className={styles.name}>{nameOf(surah)}</span>
                {/* aria-disabled, not disabled: the button keeps focus when its row reaches an end. */}
                <button
                  type="button"
                  className={styles.icon}
                  aria-label={fill(t.ambientQueueUpAria, { surah: nameOf(surah) })}
                  aria-disabled={i === 0}
                  onClick={(event) => {
                    keepFocus(event);
                    upNext.move(surah, -1);
                  }}
                >
                  <Icon name="up" size={16} />
                </button>
                <button
                  type="button"
                  className={styles.icon}
                  aria-label={fill(t.ambientQueueDownAria, { surah: nameOf(surah) })}
                  aria-disabled={i === queue.length - 1}
                  onClick={(event) => {
                    keepFocus(event);
                    upNext.move(surah, 1);
                  }}
                >
                  <Icon name="down" size={16} />
                </button>
                <button
                  type="button"
                  className={styles.icon}
                  aria-label={fill(t.ambientQueueRemoveAria, { surah: nameOf(surah) })}
                  onClick={(event) => {
                    focusPanel(event);
                    remove(surah);
                  }}
                >
                  <Icon name="close" size={15} />
                </button>
              </li>
            ))}
          </ol>
        )}
        <label className={styles.search}>
          <Icon name="search" size={16} />
          <input
            type="search"
            className={styles.input}
            aria-label={t.ambientQueueAdd}
            placeholder={`${t.ambientQueueAdd}: ${t.ambientQueueAddPlaceholder.toLowerCase()}`}
            value={query}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {query.trim() === '' ? null : matches.length > 0 ? (
          <ul className={styles.list}>
            {matches.map((match) => {
              const added = queue.includes(match.number);
              return (
                <li key={match.number} className={styles.row}>
                  <span className={styles.name}>
                    {match.name}
                    <span className={styles.faint}>{match.meaning}</span>
                  </span>
                  <button
                    type="button"
                    className={styles.icon}
                    aria-pressed={added}
                    aria-label={fill(added ? t.ambientQueueAddedAria : t.ambientQueueAddAria, {
                      surah: match.name,
                    })}
                    onClick={() => (added ? remove : add)(match.number)}
                  >
                    <Icon name={added ? 'check' : 'plus'} size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={styles.faint} role="status">
            {chapters ? t.ambientQueueNone : t.ambientQueueLoading}
          </p>
        )}
      </section>

      <section className={styles.part}>
        <h3 className={styles.heading}>{queue.length > 0 ? t.ambientAfter : t.ambientAfterNow}</h3>
        <AmbientSegmented
          label={t.ambientAutoplayLabel}
          options={[
            { value: 'on', label: t.ambientOn },
            { value: 'off', label: t.ambientOff },
          ]}
          value={autoplay ? 'on' : 'off'}
          onChange={(value) => upNext.setAutoplay(value === 'on')}
        />
        {autoplay ? (
          <>
            <AmbientSegmented<PlayOrder>
              label={t.ambientOrderLabel}
              options={[
                { value: 'mushaf', label: t.ambientOrderMushaf },
                { value: 'revelation', label: t.ambientOrderRevelation },
              ]}
              value={order}
              onChange={upNext.setOrder}
            />
            {after.length > 0 ? (
              <p className={styles.faint}>{after.map(nameOf).join(' · ')}</p>
            ) : (
              <p className={styles.faint}>{t.ambientAfterNothing}</p>
            )}
          </>
        ) : null}
      </section>
    </AmbientPanel>
  );
}
