import type { ReactNode } from 'react';
import { AccountToasts } from '@/components/account/AccountToasts';
import { SyncSheet } from '@/components/account/SyncSheet';
import { ErrorCopyProvider } from '@/components/layout/ErrorCopy';
import { Footer } from '@/components/layout/Footer';
import { Nav } from '@/components/layout/Nav';
import { SearchPalette } from '@/components/search/SearchPalette';
import { SearchProvider } from '@/components/search/SearchProvider';
import { ToastProvider } from '@/components/ui/Toast';
import { SyncProvider } from '@/lib/account/SyncProvider';
import { copy, copyGroup } from '@/lib/content/copy';
import { ProgressProvider } from '@/lib/progress/ProgressProvider';
import { getSearchCopy, getSearchStaticData } from '@/lib/search/static-data';
import styles from './layout.module.css';

export default function AppLayout({ children }: { children: ReactNode }) {
  const searchData = getSearchStaticData();
  const searchCopy = getSearchCopy();
  return (
    <SearchProvider>
      <div id="top" className={styles.shell}>
        <a href="#main" className={styles.skip}>
          {copy('shell.skipToContent')}
        </a>
        <Nav />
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
                  <SearchPalette data={searchData} copy={searchCopy} />
                </SyncProvider>
              </ProgressProvider>
            </ToastProvider>
          </ErrorCopyProvider>
        </main>
        <Footer />
      </div>
    </SearchProvider>
  );
}
