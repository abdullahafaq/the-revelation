import 'server-only';

const QURAN_REFLECT_ORIGIN = 'https://quranreflect.com';

const POST_ID = /^\d{1,20}$/;

/** True for ids safe to put in a URL: digits only. */
export function isReflectId(id: string): boolean {
  return POST_ID.test(id);
}

export function reflectPostUrl(id: string): string {
  if (!isReflectId(id)) throw new RangeError('invalid QuranReflect post id');
  return `${QURAN_REFLECT_ORIGIN}/posts/${id}`;
}

export function reflectVerseUrl(surah: number, ayah: number): string {
  return `${QURAN_REFLECT_ORIGIN}/${surah}/${ayah}?feed=true`;
}
