import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, MouseEvent, ReactNode } from 'react';
import { isExternalHref } from '@/lib/ui/links';
import styles from './Button.module.css';
import { Icon } from './Icon';

interface OwnProps {
  variant?: 'primary' | 'glass' | 'link';
  size?: 'sm' | 'md';
  tone?: 'light' | 'art';
  icon?: ReactNode;
  iconEnd?: ReactNode;
  loading?: boolean;
  success?: boolean;
  children: ReactNode;
  className?: string | undefined;
}

type AsButton = OwnProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof OwnProps> & { href?: undefined; native?: undefined };
type AsLink = OwnProps &
  Omit<ComponentProps<typeof Link>, keyof OwnProps | 'href'> & {
    href: string;
    /** A plain <a>, for an API route that redirects (sign-in), which client navigation can't follow. */
    native?: boolean;
  };

/** A button, or a link styled as one when `href` is set; each keeps its own native attributes. */
export type ButtonProps = AsButton | AsLink;

function Dots() {
  return (
    <span className={styles.dots} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

export function Button(props: ButtonProps) {
  const {
    variant = 'primary',
    size = 'md',
    tone = 'light',
    icon,
    iconEnd,
    loading = false,
    success = false,
    children,
    className,
  } = props;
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

  if (props.href !== undefined) {
    const {
      variant: _variant,
      size: _size,
      tone: _tone,
      icon: _icon,
      iconEnd: _iconEnd,
      loading: _loading,
      success: _success,
      children: _children,
      className: _className,
      href,
      native,
      ...anchor
    } = props;
    const rel = isExternalHref(href) ? { rel: 'noopener noreferrer' } : {};
    if (native) {
      // The router's own props mean nothing on a plain <a>, so they stay behind.
      const {
        as: _as,
        replace: _replace,
        scroll: _scroll,
        shallow: _shallow,
        passHref: _passHref,
        prefetch: _prefetch,
        locale: _locale,
        legacyBehavior: _legacyBehavior,
        onNavigate: _onNavigate,
        transitionTypes: _transitionTypes,
        ...plain
      } = anchor;
      return (
        <a href={href} {...rel} {...plain} className={classes}>
          {content}
        </a>
      );
    }
    return (
      <Link href={href} {...rel} {...anchor} className={classes}>
        {content}
      </Link>
    );
  }

  const {
    variant: _variant,
    size: _size,
    tone: _tone,
    icon: _icon,
    iconEnd: _iconEnd,
    loading: _loading,
    success: _success,
    children: _children,
    className: _className,
    href: _href,
    native: _native,
    type = 'button',
    onClick,
    ...button
  } = props;
  // A busy button stays focusable (aria-disabled, not disabled) so keyboard focus isn't dropped
  // onto the page; it just ignores presses until it's done. The handler is only attached when
  // there is one, so server components can still render a plain Button.
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };
  return (
    <button
      type={type}
      {...button}
      className={classes}
      aria-disabled={loading || button['aria-disabled'] || undefined}
      aria-busy={loading || undefined}
      onClick={onClick ? handleClick : undefined}
    >
      {content}
    </button>
  );
}
