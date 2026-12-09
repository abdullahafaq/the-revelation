import type { ReactNode } from 'react';
import { AccountToasts } from '@/components/account/AccountToasts';
import { SyncSheet } from '@/components/account/SyncSheet';
import { ErrorCopyProvider } from '@/components/layout/ErrorCopy';
import { ToastProvider } from '@/components/ui/Toast';
import { SyncProvider } from '@/lib/account/SyncProvider';
import { copy, copyGroup } from '@/lib/content/copy';
import { ProgressProvider } from '@/lib/progress/ProgressProvider';
import styles from './layout.module.css';

// The story fills the screen: the same providers as the app's pages, but no nav bar or footer.
export default function StoryLayout({ children }: { children: ReactNode }) {
  return (
    <div id="top" className={styles.shell}>
      <main id="main" tabIndex={-1} className={styles.main}>
        <ErrorCopyProvider
          value={{
            title: copy('common.errorTitle'),
            body: copy('common.errorBody'),
            retry: copy('common.tryAgain'),
          }}
        >
          <ToastProvider>
            <ProgressProvider>
              <SyncProvider>
                {children}
                <SyncSheet copy={copyGroup('account')} />
                <AccountToasts copy={copyGroup('account')} />
              </SyncProvider>
            </ProgressProvider>
          </ToastProvider>
        </ErrorCopyProvider>
      </main>
    </div>
  );
}
