import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getSite } from '@/lib/content/site';
import { arefRuqaa, fraunces, inter, notoNaskh, quranHafs, surahNames } from './fonts';
import '@/styles/globals.css';

const site = getSite();

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
};

const fontVariables = [fraunces, inter, notoNaskh, arefRuqaa, quranHafs, surahNames]
  .map((font) => font.variable)
  .join(' ');

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body>{children}</body>
    </html>
  );
}
