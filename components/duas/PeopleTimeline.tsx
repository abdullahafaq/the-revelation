'use client';

import { Fragment } from 'react';
import { fill } from '@/lib/text/template';
import { DuaCard } from './DuaCard';
import { DuasCount } from './DuasCount';
import { useDuasSession } from './DuasSession';
import styles from './PeopleTimeline.module.css';

/** The prophets view (Duas board): a gold thread with a dot for each person, and their duas beside it. */
export function PeopleTimeline() {
  const { data, t } = useDuasSession();
  return (
    <div className={styles.timeline}>
      <div className={styles.thread} aria-hidden="true" />
      {data.people.map((person) => {
        const headingId = `person-${person.id}`;
        return (
          <Fragment key={person.id}>
            {person.startsSupporters ? <h2 className={styles.supporters}>{t.duas.peopleStoodWith}</h2> : null}
            <section className={styles.person} aria-labelledby={headingId}>
              <span className={styles.dot} aria-hidden="true" />
              <header className={styles.header}>
                <span lang="ar" dir="rtl" aria-hidden="true" className={styles.arabic}>
                  {person.arabic}
                  {person.salutation ? <span className={styles.salutation}>ﷺ</span> : null}
                </span>
                <h2 id={headingId} className={styles.name}>
                  {person.name}
                </h2>
                <p className={styles.line}>{person.line}</p>
                <DuasCount className={styles.count} n={person.duaIds.length} />
              </header>
              <ul className={styles.list} aria-label={fill(t.duas.peopleListAria, { name: person.name })}>
                {person.duaIds.map((id) => {
                  const dua = data.duas[id];
                  if (!dua) return null;
                  return (
                    <li key={id}>
                      <DuaCard
                        dua={dua}
                        variant="person"
                        top={dua.when}
                        label={fill(t.duas.cardAria, { name: person.name, moment: dua.when, ref: dua.ref })}
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          </Fragment>
        );
      })}
    </div>
  );
}
