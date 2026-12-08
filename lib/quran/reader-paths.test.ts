import { describe, expect, it } from 'vitest';
import { isReaderPath } from './reader-paths.ts';

describe('isReaderPath', () => {
  it('accepts every real surah page', () => {
    expect(isReaderPath('/quran/1')).toBe(true);
    expect(isReaderPath('/quran/114')).toBe(true);
    expect(isReaderPath('/quran/68/')).toBe(true);
  });

  it('refuses surahs that do not exist and non-canonical numbers', () => {
    for (const path of [
      '/quran/0',
      '/quran/115',
      '/quran/068',
      '/quran/abc',
      '/quran/2.5',
      '/quran/1/extra',
    ]) {
      expect(isReaderPath(path)).toBe(false);
    }
  });

  it('accepts verse pages up to the surah’s last page only', () => {
    expect(isReaderPath('/api/verses/2/6')).toBe(true);
    expect(isReaderPath('/api/verses/2/7')).toBe(false);
    expect(isReaderPath('/api/verses/1/1')).toBe(true);
    expect(isReaderPath('/api/verses/1/2')).toBe(false);
    expect(isReaderPath('/api/verses/999/1')).toBe(false);
    expect(isReaderPath('/api/verses/2/0')).toBe(false);
  });

  it('accepts audio paths with a canonical reciter id and a real surah', () => {
    expect(isReaderPath('/api/audio/174/68')).toBe(true);
    expect(isReaderPath('/api/audio/0174/68')).toBe(false);
    expect(isReaderPath('/api/audio/174/115')).toBe(false);
    expect(isReaderPath('/api/audio/x/1')).toBe(false);
  });

  it('refuses anything else it is asked about', () => {
    expect(isReaderPath('/api/verses/2')).toBe(false);
    expect(isReaderPath('/quran')).toBe(false);
  });
});
