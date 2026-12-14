import { describe, expect, it } from 'vitest';
import { getSite } from '../content/site.ts';
import { welcomeEmail } from './welcome-email.ts';

describe('welcomeEmail', () => {
  const { html, text } = welcomeEmail();

  it('links and loads pictures only from our own https site', () => {
    const urls = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1] ?? '');
    expect(urls.length).toBeGreaterThan(5);
    expect(urls.filter((url) => url !== getSite().url && !url.startsWith(`${getSite().url}/`))).toEqual([]);
  });

  it('leaves nothing unfilled, in the page or the plain text', () => {
    expect(html).not.toMatch(/undefined|\$\{|%20[A-Za-z]/);
    expect(text).not.toMatch(/undefined|<\w/);
  });
});
