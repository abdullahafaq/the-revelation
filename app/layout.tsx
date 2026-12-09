import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AccountProvider } from '@/lib/account/AccountProvider';
import { getSite } from '@/lib/content/site';
import { PREPAINT_SCRIPT } from '@/lib/prepaint/script';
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
    // The pre-paint script sets the reader's theme and sizes, and Today's time of day, on <html> while
    // the page is parsed: a plain inline script, because next/script's beforeInteractive runs only once
    // Next's chunks load, which can be after the first paint (D-037).
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a constant string we wrote, with no request data (D-032, D-037) */}
        <script dangerouslySetInnerHTML={{ __html: PREPAINT_SCRIPT }} />
      </head>
      <body>
        <AccountProvider>{children}</AccountProvider>
      </body>
    </html>
  );
}
