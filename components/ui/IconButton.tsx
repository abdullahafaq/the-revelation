import Link from 'next/link';
import type { ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';
import styles from './IconButton.module.css';

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> {
  label: string;
  icon: IconName;
  variant?: 'plain' | 'glass';
  tone?: 'light' | 'art';
  pressed?: boolean;
  href?: string;
}

export function IconButton({
  label,
  icon,
  variant = 'plain',
  tone = 'light',
  pressed,
  href,
  className,
  type = 'button',
  ...rest
}: IconButtonProps) {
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

  if (href) {
    return (
      <Link href={href} className={classes} aria-label={label} onClick={rest.onClick as never}>
        {glyph}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} aria-label={label} aria-pressed={pressed} {...rest}>
      {glyph}
    </button>
  );
}
