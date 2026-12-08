import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { PROGRESS_KEYS } from '../progress/local-store.ts';
import { PREPAINT_SCRIPT } from './script.ts';

function run(path: string, prefs: string | null, date = new Date(2026, 10, 4, 4, 30)) {
  const attributes = new Map<string, string>();
  const properties = new Map<string, string>();
  const RealDate = Date;
  runInNewContext(PREPAINT_SCRIPT, {
    location: { pathname: path, search: '' },
    URLSearchParams,
    localStorage: { getItem: (key: string) => (key === PROGRESS_KEYS.prefs ? prefs : null) },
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

  it('touches nothing on other pages', () => {
    const { attributes, properties } = run('/', night);
    expect(attributes.size + properties.size).toBe(0);
  });

  it('still sets the time of day when the saved prefs are broken', () => {
    const { attributes } = run('/today', '{not json');
    expect(attributes.get('data-today-period')).toBe('dawn');
    expect(() => run('/quran/2', '{not json')).not.toThrow();
  });
});
