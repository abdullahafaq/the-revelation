import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import styles from './PreviewLinks.module.css';

interface PreviewLinksProps {
  heading: string;
  /** Today as it looks at another time of year or day, through its `?preview=` parameter. */
  links: { label: string; href: string }[];
}

/** Settings' "Preview" group: links that open Today in Ramadan, or before dawn, on any day. */
export function PreviewLinks({ heading, links }: PreviewLinksProps) {
  return (
    <section className={styles.group}>
      <h3 className={styles.heading}>{heading}</h3>
      <div className={styles.card}>
        {links.map((link) => (
          <Link key={link.href} href={link.href} className={styles.link}>
            {link.label}
            <Icon name="right" size={18} />
          </Link>
        ))}
      </div>
    </section>
  );
}
