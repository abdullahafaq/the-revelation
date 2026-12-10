import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { ACCOUNT_SEEN_KEY } from '../account/seen.ts';
import { PROGRESS_KEYS } from '../progress/local-store.ts';
import { PREPAINT_SCRIPT } from './script.ts';

function run(
  path: string,
  prefs: string | null,
  date = new Date(2026, 10, 4, 4, 30),
  seen: string | null = null,
  hash = '',
) {
  const attributes = new Map<string, string>();
  const properties = new Map<string, string>();
  const RealDate = Date;
  runInNewContext(PREPAINT_SCRIPT, {
    location: { pathname: path, search: '', hash },
    URLSearchParams,
    localStorage: {
      getItem: (key: string) =>
        key === PROGRESS_KEYS.prefs ? prefs : key === ACCOUNT_SEEN_KEY ? seen : null,
    },
    Date: class extends RealDate {
      constructor() {
        super(date.getTime());
      }
    },
    document: {
      documentElement: {
        setAttribute: (k: string, v: string) => attributes.set(k, v),
        style: { setProperty: (k: string, v: string) => properties.set(k, v) },
      },
    },
  });
  return { attributes, properties };
}

const night = JSON.stringify({ theme: 'night', arabicSize: 32 });

describe('PREPAINT_SCRIPT', () => {
  it('sets only the reader theme and sizes on a surah page', () => {
    const { attributes, properties } = run('/quran/2', night);
    expect([...attributes]).toEqual([['data-reader-theme', 'night']]);
    expect(properties.get('--reader-ar-size')).toBe('32px');
  });

  it('sets only the time of day on /today', () => {
    const { attributes, properties } = run('/today', night);
    expect([...attributes.keys()].sort()).toEqual(['data-today-greeting', 'data-today-period']);
    expect(attributes.get('data-today-period')).toBe('dawn');
    expect(properties.size).toBe(0);
  });

  it('marks a full load of /duas with a fragment as waiting for its dua, and only that', () => {
    const at = new Date(2026, 10, 4, 4, 30);
    expect(run('/duas', null, at, null, '#adam').attributes.has('data-dua-pending')).toBe(true);
    expect(run('/duas', null, at, null, '').attributes.has('data-dua-pending')).toBe(false);
    expect(run('/duas', null, at, null, '#').attributes.has('data-dua-pending')).toBe(false);
    expect(run('/feelings', null, at, null, '#adam').attributes.has('data-dua-pending')).toBe(false);
  });

  it('touches nothing on other pages', () => {
    const { attributes, properties } = run('/', night);
    expect(attributes.size + properties.size).toBe(0);
  });

  it('copies the last account state seen onto every page, and nothing else', () => {
    const at = new Date(2026, 10, 4, 4, 30);
    expect(run('/profile', null, at, 'in').attributes.get('data-account')).toBe('in');
    expect(run('/', null, at, 'out').attributes.get('data-account')).toBe('out');
    expect(run('/profile', null, at, 'admin').attributes.has('data-account')).toBe(false);
    expect(run('/profile', null, at, null).attributes.has('data-account')).toBe(false);
  });

  it('still sets the time of day when the saved prefs are broken', () => {
    const { attributes } = run('/today', '{not json');
    expect(attributes.get('data-today-period')).toBe('dawn');
    expect(() => run('/quran/2', '{not json')).not.toThrow();
  });
});
