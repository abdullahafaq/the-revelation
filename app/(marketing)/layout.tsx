import type { ReactNode } from 'react';
import { ErrorCopyProvider } from '@/components/layout/ErrorCopy';
import { copy } from '@/lib/content/copy';
import styles from './layout.module.css';

/** The landing page's own frame: no app nav or sunset footer, the page brings its own. */
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div id="top" className={styles.page}>
      <a href="#main" className={styles.skip}>
        {copy('shell.skipToContent')}
      </a>
      <ErrorCopyProvider
        value={{
          title: copy('common.errorTitle'),
          body: copy('common.errorBody'),
          retry: copy('common.tryAgain'),
        }}
      >
        {children}
      </ErrorCopyProvider>
    </div>
  );
}
