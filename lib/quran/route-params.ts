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
