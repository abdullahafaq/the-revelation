import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './Button.module.css';
import { Icon } from './Icon';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  variant?: 'primary' | 'glass' | 'link';
  size?: 'sm' | 'md';
  tone?: 'light' | 'art';
  icon?: ReactNode;
  iconEnd?: ReactNode;
  loading?: boolean;
  success?: boolean;
  href?: string;
  children: ReactNode;
}

const isExternal = (href: string) => /^https?:\/\//i.test(href);

function Dots() {
  return (
    <span className={styles.dots} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  tone = 'light',
  icon,
  iconEnd,
  loading = false,
  success = false,
  href,
  children,
  className,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  const classes = [
    styles.button,
    styles[variant],
    size === 'sm' && variant !== 'link' ? styles.sm : '',
    tone === 'art' ? styles.art : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  // With an icon, the dots (or the check) take its slot. Without one they sit over the label,
  // which keeps its space, as the board's busy pill does, so the width never jumps.
  const check = <Icon name="check" size={18} />;
  const status = loading ? <Dots /> : success ? check : null;
  const startSlot = icon ? (status ?? icon) : null;
  const overlay = !icon && status;
  const endSlot = iconEnd ? (
    <span className={[styles.end, overlay ? styles.covered : ''].filter(Boolean).join(' ')}>{iconEnd}</span>
  ) : null;

  const content = (
    <>
      {startSlot ? <span className={styles.slot}>{startSlot}</span> : null}
      <span className={[styles.label, overlay ? styles.covered : ''].filter(Boolean).join(' ')}>
        {children}
      </span>
      {endSlot ? <span className={styles.slot}>{endSlot}</span> : null}
      {overlay ? <span className={styles.overlay}>{overlay}</span> : null}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className={classes}
        aria-label={rest['aria-label']}
        onClick={rest.onClick as never}
        {...(isExternal(href) ? { rel: 'noopener noreferrer' } : {})}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {content}
    </button>
  );
}
