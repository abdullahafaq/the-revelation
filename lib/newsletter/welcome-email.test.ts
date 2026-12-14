import { describe, expect, it } from 'vitest';
import { getSite } from '../content/site.ts';
import { welcomeEmail } from './welcome-email.ts';

const { url } = getSite();
const unsubscribeHref = `${url}/unsubscribe?t=token`;
const ayah = { translation: 'An <ayah> & its "words"', reference: 'Ad-Duhaa', href: `${url}/quran/93` };

describe('welcomeEmail', () => {
  const { html, text } = welcomeEmail({ ayah, unsubscribeHref });

  it('links and loads pictures only from our own https site', () => {
    const urls = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1] ?? '');
    expect(urls).toContain(unsubscribeHref);
    expect(urls.filter((link) => link !== url && !link.startsWith(`${url}/`))).toEqual([]);
  });

  it('escapes what it is given, and leaves nothing unfilled', () => {
    expect(html).toContain('An &lt;ayah&gt; &amp; its &quot;words&quot;');
    expect(text).toContain(ayah.translation);
    expect(html + text).not.toMatch(/undefined|null|\$\{|%20[A-Za-z]/);
  });

  it('still reads well when the ayah could not be loaded', () => {
    const without = welcomeEmail({ ayah: null, unsubscribeHref });
    expect(without.html + without.text).not.toMatch(/undefined|null/);
    expect(without.text).toContain(unsubscribeHref);
  });
});
