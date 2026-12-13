import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import type { FeatureGroup } from '@/lib/content/schemas';
import { resolveShortLink } from '@/lib/routes/short-links';
import styles from './FeaturesDoc.module.css';
import { FeaturesRail } from './FeaturesRail';

interface FeaturesDocProps {
  eyebrow: string;
  title: string;
  lead: string;
  railLabel: string;
  groups: readonly FeatureGroup[];
}

/** /features, laid out like API docs: the categories in a rail, then each feature as a row that opens it. */
export function FeaturesDoc({ eyebrow, title, lead, railLabel, groups }: FeaturesDocProps) {
  return (
    <article className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>{eyebrow}</p>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.lead}>{lead}</p>
      </header>
      <FeaturesRail label={railLabel} groups={groups.map(({ id, title }) => ({ id, title }))} />
      <div>
        {groups.map((group) => (
          <section
            key={group.id}
            id={group.id}
            aria-labelledby={`${group.id}-title`}
            className={styles.group}
          >
            <h2 id={`${group.id}-title`} className={styles.groupTitle}>
              {group.title}
            </h2>
            <p className={styles.groupLead}>{group.lead}</p>
            <ul className={styles.list}>
              {group.items.map((item) => (
                <li key={item.title}>
                  {/* Dozens of links: nothing is fetched until one is followed. A short link goes where it redirects. */}
                  <Link
                    href={resolveShortLink(item.href) ?? item.href}
                    prefetch={false}
                    className={styles.row}
                  >
                    <span className={styles.name}>{item.title}</span>
                    <span className={styles.description}>{item.description}</span>
                    <Icon name="arrow" size={16} className={styles.arrow} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </article>
  );
}
