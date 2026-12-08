const CANONICAL_INT = /^(0|[1-9]\d*)$/;

/**
 * A route segment as an integer in [min, max], or null. Only the canonical spelling is accepted
 * ("2", never "02" or "2.0"), so each cached URL has exactly one form and junk never reaches QF.
 */
export function parseRouteInt(raw: string, min: number, max: number): number | null {
  if (!CANONICAL_INT.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : null;
}

const AYAH_HASH_PREFIX = '#ayah-';

/** The fragment that opens a surah at an ayah (`/quran/2#ayah-142`); the verse rows carry that id. */
export function ayahHash(ayah: number): string {
  return `${AYAH_HASH_PREFIX}${ayah}`;
}

/** The ayah a `#ayah-N` fragment points at, or null when it isn't one or is past the surah's end. */
export function ayahFromHash(hash: string, versesCount: number): number | null {
  if (!hash.startsWith(AYAH_HASH_PREFIX)) return null;
  return parseRouteInt(hash.slice(AYAH_HASH_PREFIX.length), 1, versesCount);
}
