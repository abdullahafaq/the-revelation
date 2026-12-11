'use client';

import { FeelingsNote } from '@/components/feelings/FeelingsNote';
import { AyahText } from '@/components/story/AyahText';
import { PlayAyah } from '@/components/story/PlayAyah';
import { Divider } from '@/components/ui/Divider';
import { type ReportTemplate, reportHref } from '@/lib/report/report-href';
import { fill } from '@/lib/text/template';
import { DuaActions } from './DuaActions';
import styles from './DuaReading.module.css';
import { useDuasSession } from './DuasSession';

interface DuaReadingProps {
  reportTemplate: ReportTemplate;
  siteUrl: string;
}

/** One dua's ivory reading card (Duas board), its actions, and the note under them. */
export function DuaReading({ reportTemplate, siteUrl }: DuaReadingProps) {
  const { data, t, clip, openId } = useDuasSession();
  const dua = openId === null ? undefined : data.duas[openId];
  if (!dua) return null;
  const { id } = dua;
  const label = fill(t.duas.duaAria, { title: dua.title, ref: dua.ref });
  const href = reportHref({
    context: `${dua.title} (${dua.ref})`,
    url: `${siteUrl}/duas#${id}`,
    template: reportTemplate,
  });
  return (
    <div className={styles.reading}>
      <article className={styles.card} aria-label={label}>
        {/* Announces which dua this is, not its whole text. */}
        <p className="visually-hidden" role="status">
          {label}
        </p>
        {/* Keyed by dua, so the next one fades in rather than swapping. */}
        <div className={styles.step} key={id}>
          <span className={styles.eyebrow}>{dua.ref}</span>
          <AyahText
            ayah={dua.ayah}
            arabicClassName={styles.arabic}
            translationClassName={styles.translation}
            tone="ivory"
          >
            <div className={styles.rule} aria-hidden="true">
              <Divider />
            </div>
          </AyahText>
          <PlayAyah ayah={dua.ayah} clip={clip} size="key" tone="ink" t={t} />
          <div className={styles.hair} aria-hidden="true" />
          <section className={styles.story} aria-label={t.duas.whenItWasSaidAria}>
            <p className={styles.storyHead}>{t.duas.whenItWasSaidEyebrow}</p>
            <p className={styles.storyText}>{dua.note}</p>
            <p className={styles.source}>
              <span>{t.duas.storySource}</span>
            </p>
          </section>
        </div>
      </article>
      <DuaActions id={id} />
      <FeelingsNote text={t.duas.safetyNote} reportLabel={t.duas.reportErrorLink} reportHref={href} />
    </div>
  );
}
