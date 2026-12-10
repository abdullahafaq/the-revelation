import type { ReactNode } from 'react';
import type { Reciter } from '@/lib/qf/types';
import { type DeleteDataCopy, DeleteDataRow } from './DeleteDataRow';
import { PrefsCard, type PrefsCardCopy } from './PrefsCard';
import { PreviewLinks } from './PreviewLinks';
import styles from './SettingsTab.module.css';

interface SettingsTabProps {
  heading: string;
  prefs: {
    copy: PrefsCardCopy;
    reciters: Reciter[];
    defaultReciterId: number;
    translations: { id: number; name: string }[];
    defaultTranslationId: number;
    arabicSample: string;
  };
  preview: { heading: string; links: { label: string; href: string }[] };
  deleteData: DeleteDataCopy;
  /** Locale for the numbers the delete sheet writes, from content. */
  locale: string;
  /** The reading goal row (GoalSetting), placed inside the settings card. */
  goal: ReactNode;
  /** The account row (AccountRow): ID line, sign in or out, the sync row and QF's credit. */
  account: ReactNode;
  loadingLabel: string;
  error: { title: string; body: string; retry: string };
}

/**
 * Profile board §11, Settings: the reader's settings and goal in one card, then the Preview links,
 * the account and deleting this device's data.
 */
export function SettingsTab({
  heading,
  prefs,
  preview,
  deleteData,
  locale,
  goal,
  account,
  loadingLabel,
  error,
}: SettingsTabProps) {
  return (
    <>
      <h2 className={styles.heading}>{heading}</h2>
      <PrefsCard {...prefs} goal={goal} loadingLabel={loadingLabel} error={error} />
      <PreviewLinks heading={preview.heading} links={preview.links} />
      {account}
      <DeleteDataRow copy={deleteData} locale={locale} loadingLabel={loadingLabel} />
    </>
  );
}
