import type { Metadata } from 'next';
import Script from 'next/script';
import type { ReactNode } from 'react';
import { getSite } from '@/lib/content/site';
import { READER_PREPAINT_SCRIPT } from '@/lib/reader/prepaint-script';
import { TODAY_PREPAINT_SCRIPT } from '@/lib/today/prepaint-script';
import { arefRuqaa, fraunces, inter, notoNaskh, quranHafs } from './fonts';
import '@/styles/globals.css';

const site = getSite();

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
};

const fontVariables = [fraunces, inter, notoNaskh, arefRuqaa, quranHafs]
  .map((font) => font.variable)
  .join(' ');

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The pre-paint scripts set the reader's theme and sizes, and Today's time of day, on <html> before hydration.
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <body>
        <Script id="reader-prepaint" strategy="beforeInteractive">
          {READER_PREPAINT_SCRIPT}
        </Script>
        <Script id="today-prepaint" strategy="beforeInteractive">
          {TODAY_PREPAINT_SCRIPT}
        </Script>
        {children}
      </body>
    </html>
  );
}
