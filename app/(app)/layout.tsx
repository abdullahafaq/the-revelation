import type { ReactNode } from 'react';
import { ErrorCopyProvider } from '@/components/layout/ErrorCopy';
import { Footer } from '@/components/layout/Footer';
import { Nav } from '@/components/layout/Nav';
import { ToastProvider } from '@/components/ui/Toast';
import { copy } from '@/lib/content/copy';
import { ProgressProvider } from '@/lib/progress/ProgressProvider';
import styles from './layout.module.css';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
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
            <ProgressProvider>{children}</ProgressProvider>
          </ToastProvider>
        </ErrorCopyProvider>
      </main>
      <Footer />
    </div>
  );
}
