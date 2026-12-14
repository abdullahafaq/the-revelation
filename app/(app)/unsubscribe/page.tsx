import type { Metadata } from 'next';
import Link from 'next/link';
import { StaticDoc } from '@/components/static/StaticDoc';
import styles from '@/components/static/StaticDoc.module.css';
import { Button } from '@/components/ui/Button';
import { copy } from '@/lib/content/copy';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = pageMetadata({
  title: copy('unsubscribe.title'),
  description: copy('unsubscribe.lead'),
  path: '/unsubscribe',
  robots: { index: false, follow: false },
});

type Search = Promise<Record<string, string | string[] | undefined>>;

/** Where an email's unsubscribe link lands. One press, because email apps open links by themselves to check them. */
export default async function UnsubscribePage({ searchParams }: { searchParams: Search }) {
  const { t, done, failed } = await searchParams;
  const token = typeof t === 'string' ? t : '';
  if (done) {
    return (
      <StaticDoc
        eyebrow={copy('unsubscribe.eyebrow')}
        title={copy('unsubscribe.doneTitle')}
        lead={copy('unsubscribe.doneLead')}
      >
        <div className={styles.links}>
          <Link href="/today">{copy('unsubscribe.doneButton')}</Link>
        </div>
      </StaticDoc>
    );
  }
  return (
    <StaticDoc
      eyebrow={copy('unsubscribe.eyebrow')}
      title={copy('unsubscribe.title')}
      lead={copy(failed || !token ? 'unsubscribe.failedLead' : 'unsubscribe.lead')}
    >
      {token ? (
        <form method="post" action={`/api/newsletter/unsubscribe?page=1&t=${encodeURIComponent(token)}`}>
          <Button type="submit">{copy('unsubscribe.button')}</Button>
        </form>
      ) : null}
    </StaticDoc>
  );
}
