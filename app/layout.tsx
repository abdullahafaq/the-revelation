import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getSite } from '@/lib/content/site';
import '@/styles/globals.css';

const site = getSite();

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
