'use client';

import { Button, type ButtonProps } from '@/components/ui/Button';
import { useWelcomeHref } from '@/lib/onboarding/use-welcome-href';

type LinkButtonProps = Extract<ButtonProps, { href: string }>;

/** A landing call to action into the app, which a device's first visit takes through /welcome (D-103). */
export function StartButton({ href, ...props }: LinkButtonProps) {
  const target = useWelcomeHref(href);
  return <Button {...props} href={target} />;
}
