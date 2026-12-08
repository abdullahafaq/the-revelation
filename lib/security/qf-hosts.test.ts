import { describe, expect, it } from 'vitest';
import { isQfAudioUrl } from './qf-hosts.ts';

describe('isQfAudioUrl', () => {
  it('accepts QF audio hosts over https', () => {
    expect(isQfAudioUrl('https://download.quranicaudio.com/qdc/x/68.mp3')).toBe(true);
    expect(isQfAudioUrl('https://audio.qurancdn.com/wbw/068_001_001.mp3')).toBe(true);
  });

  it.each(['http://audio.qurancdn.com/a.mp3', 'https://evil.test/a.mp3', 'javascript:alert(1)', '//x', ''])(
    'rejects %j',
    (url) => {
      expect(isQfAudioUrl(url)).toBe(false);
    },
  );
});
