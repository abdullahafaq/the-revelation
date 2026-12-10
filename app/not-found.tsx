import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { copy } from '@/lib/content/copy';
import styles from './not-found.module.css';

export default function NotFound() {
  return (
    <main className={styles.page}>
      <EmptyState
        headingAs="h1"
        title={copy('common.notFoundTitle')}
        body={copy('common.notFoundBody')}
        action={<Button href="/">{copy('common.goHome')}</Button>}
      />
    </main>
  );
}
