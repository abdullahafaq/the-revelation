import Link from 'next/link';
import { notFound } from 'next/navigation';
import { QuranIndex } from '@/components/quran/QuranIndex';
import { copyGroup } from '@/lib/content/copy';
import { ORDERS_EXPLAINER_HREF } from '@/lib/quran/index-route';
import { WORST_CASE_STATES, type WorstCaseState, worstCaseIndex } from '@/lib/quran/index-worst-case';
import { loadQuranIndex } from '@/lib/quran/load-index';
import styles from './page.module.css';

// The break-ui bench for the Quran index: the index with worst-case data. Never served in production.
type Props = { searchParams: Promise<{ data?: string }> };

export default async function QuranIndexBench({ searchParams }: Props) {
  if (process.env.NODE_ENV !== 'development') notFound();
  const raw = (await searchParams).data;
  const state: WorstCaseState = WORST_CASE_STATES.find((s) => s === raw) ?? 'demo';
  const data = worstCaseIndex(await loadQuranIndex(), state);
  return (
    <div className={styles.bench}>
      <QuranIndex
        key={state}
        data={data}
        t={{ quran: copyGroup('quran'), empty: copyGroup('empty') }}
        ordersHref={ORDERS_EXPLAINER_HREF}
      />
      <nav className={styles.toggle} aria-label="Bench data">
        {WORST_CASE_STATES.map((s) => (
          <Link key={s} href={`?data=${s}`} aria-current={s === state ? 'page' : undefined}>
            {s}
          </Link>
        ))}
      </nav>
    </div>
  );
}
