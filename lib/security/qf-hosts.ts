// QF hosts the browser loads directly. Not server-only: next.config.ts builds the CSP from this
// list, and lib/qf checks every audio URL against it, so a host change fails loudly in one place.

/** Whole-surah recitations. */
const QF_SURAH_AUDIO_HOST = 'https://download.quranicaudio.com';
/** Word-by-word clips; QF sends their paths relative to this host. */
export const QF_WORD_AUDIO_HOST = 'https://audio.qurancdn.com';

export const QF_AUDIO_HOSTS = [QF_SURAH_AUDIO_HOST, QF_WORD_AUDIO_HOST] as const;

/** True for an https URL on one of QF's audio hosts. */
export function isQfAudioUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && (QF_AUDIO_HOSTS as readonly string[]).includes(parsed.origin);
  } catch {
    return false;
  }
}
