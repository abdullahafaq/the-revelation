import Link from 'next/link';
import type { CSSProperties } from 'react';
import card from '@/components/explore/ExploreGrid.module.css';
import { Icon } from '@/components/ui/Icon';
import type { RecitePageData } from '@/lib/recite/types';

/** The Practise and Mushaf doors, in Discover's card look: its own styles, so the two pages never drift. */
export function ReciteCards({ data }: { data: RecitePageData }) {
  const { copy } = data;
  const cards = [
    {
      href: '/recite/practise',
      image: data.practiseScene,
      title: copy.practiseTitle,
      line: copy.practiseSub,
      meta: copy.practiseMeta,
    },
    {
      href: '/recite/mushaf',
      image: data.mushafScene,
      title: copy.mushafCardTitle,
      line: copy.mushafCardSub,
      meta: copy.mushafCardMeta,
    },
  ];
  return (
    <ul className={card.row}>
      {cards.map(({ href, image, title, line, meta }, i) => (
        <li
          key={href}
          className={card.item}
          style={{ '--i': i, ...(image.base ? { '--card-base': image.base } : {}) } as CSSProperties}
        >
          <Link href={href} className={card.card}>
            <picture className={card.picture}>
              <img
                src={image.src}
                alt=""
                width={image.width}
                height={image.height}
                className={card.image}
                style={image.focal ? { objectPosition: image.focal } : undefined}
                decoding="async"
              />
            </picture>
            <span className={card.content}>
              <h2 className={card.title}>{title}</h2>
              <span className={card.description}>{line}</span>
              <span className={card.foot}>
                <span className={card.meta}>{meta}</span>
                <span className={card.go}>
                  <Icon name="arrow" size={16} className={card.arrow} />
                </span>
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
