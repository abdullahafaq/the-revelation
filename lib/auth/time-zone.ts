import 'server-only';

const DEFAULT_ZONE = 'UTC';
const MAX_LENGTH = 64;

let listed: ReadonlySet<string> | undefined;

/**
 * The reader's IANA zone from `x-timezone` (QF counts goal and activity days in it), else UTC. The
 * runtime's list holds only canonical names, and omits UTC, while browsers send newer aliases
 * (Asia/Kolkata for the listed Asia/Calcutta): so the value is resolved first, then looked up.
 */
export function timeZoneFrom(header: string | null): string {
  if (!header || header.length > MAX_LENGTH) return DEFAULT_ZONE;
  let resolved: string;
  try {
    resolved = new Intl.DateTimeFormat('en', { timeZone: header }).resolvedOptions().timeZone;
  } catch {
    return DEFAULT_ZONE;
  }
  listed ??= new Set(Intl.supportedValuesOf('timeZone'));
  return listed.has(resolved) ? resolved : DEFAULT_ZONE;
}
