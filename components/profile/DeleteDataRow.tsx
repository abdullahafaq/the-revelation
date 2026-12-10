'use client';

import { useState, useSyncExternalStore } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useAccount } from '@/lib/account/AccountProvider';
import { createDeleteData } from '@/lib/profile/delete-data';
import { useForgetDevice, useSyncStores } from '@/lib/progress/ProgressProvider';
import styles from './DeleteDataRow.module.css';
import { DeleteDataSheet, type DeleteDataSheetCopy } from './DeleteDataSheet';

export interface DeleteDataCopy extends DeleteDataSheetCopy {
  row: string;
  done: string;
}

interface DeleteDataRowProps {
  copy: DeleteDataCopy;
  /** Locale the sheet's counts are written in, from content. */
  locale: string;
  loadingLabel: string;
}

/**
 * Settings' last row: deletes what this device holds (even while signed in, when Quran ID keeps its
 * own) after a confirm, then says so once the sheet has gone and the focus is back on this row.
 */
export function DeleteDataRow({ copy, locale, loadingLabel }: DeleteDataRowProps) {
  const { status } = useAccount();
  const { local } = useSyncStores();
  const forget = useForgetDevice();
  const [flow] = useState(() => createDeleteData({ forget }));
  const view = useSyncExternalStore(flow.subscribe, flow.view, flow.view);
  // Said only after the sheet has left: while it is open the rest of the page is inert, and unheard.
  const [said, setSaid] = useState(false);

  const open = () => {
    setSaid(false);
    flow.open(local);
  };

  return (
    <>
      <div className={styles.card}>
        <button type="button" className={styles.action} aria-haspopup="dialog" onClick={open}>
          <span className={styles.text}>
            <span className={styles.label}>{copy.row}</span>
            <span className={styles.sub}>{copy.sub}</span>
          </span>
          <Icon name="right" size={18} />
        </button>
        <p className={styles.done} role="status">
          {said ? copy.done : null}
        </p>
      </div>
      <DeleteDataSheet
        open={view.open}
        counts={view.counts}
        failed={view.failed}
        signedIn={status === 'signed-in'}
        copy={copy}
        locale={locale}
        loadingLabel={loadingLabel}
        onKeep={flow.keep}
        onDelete={flow.confirm}
        onClosed={() => setSaid(flow.view().done)}
      />
    </>
  );
}
