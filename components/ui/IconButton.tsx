import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps } from 'react';
import { isExternalHref } from '@/lib/ui/links';
import { Icon, type IconName } from './Icon';
import styles from './IconButton.module.css';

interface OwnProps {
  /** The accessible name; icon-only controls have no visible text. */
  label: string;
  icon: IconName;
  variant?: 'plain' | 'glass';
  tone?: 'light' | 'art';
  /** Makes it a toggle (aria-pressed) with the gold fill and pop when on. Buttons only. */
  pressed?: boolean;
  className?: string | undefined;
}

type AsButton = OwnProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof OwnProps | 'children' | 'aria-label'> & {
    href?: undefined;
  };
type AsLink = OwnProps &
  Omit<ComponentProps<typeof Link>, keyof OwnProps | 'children' | 'aria-label' | 'href'> & {
    href: string;
  };

export type IconButtonProps = AsButton | AsLink;

export function IconButton(props: IconButtonProps) {
  const { label, icon, variant = 'plain', tone = 'light', pressed, className } = props;
  const classes = [
    styles.button,
    styles[variant],
    tone === 'art' ? styles.art : '',
    pressed ? styles.on : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  const glyph = (
    <span className={styles.glyph}>
      <Icon name={icon} {...(pressed ? { filled: true } : {})} />
    </span>
  );

  if (props.href !== undefined) {
    const {
      label: _label,
      icon: _icon,
      variant: _variant,
      tone: _tone,
      pressed: _pressed,
      className: _className,
      href,
      ...anchor
    } = props;
    return (
      <Link
        href={href}
        {...(isExternalHref(href) ? { rel: 'noopener noreferrer' } : {})}
        {...anchor}
        className={classes}
        aria-label={label}
      >
        {glyph}
      </Link>
    );
  }

  const {
    label: _label,
    icon: _icon,
    variant: _variant,
    tone: _tone,
    pressed: _pressed,
    className: _className,
    href: _href,
    type = 'button',
    ...button
  } = props;
  return (
    <button type={type} {...button} className={classes} aria-label={label} aria-pressed={pressed}>
      {glyph}
    </button>
  );
}
