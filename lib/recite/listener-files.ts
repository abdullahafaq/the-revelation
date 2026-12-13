/**
 * Where the listener's files live on our own domain (D-169), shared by the browser and by
 * scripts/listener-files.ts, which writes them. A model is cut into parts because Workers refuses an asset
 * over 25 MiB; the parts are far smaller than that because Workers also ignores range requests, so a broken
 * connection sends only its own part again.
 */
const ROOT = '/listener/';
const PART_BYTES = 8_000_000;

export interface ListenerPart {
  path: string;
  bytes: number;
}

/** Tilawa's registry entry, as far as it matters here. */
export interface ModelFile {
  id: string;
  version: string;
  bytes: number;
}

export function modelParts({ id, version, bytes }: ModelFile): ListenerPart[] {
  return Array.from({ length: Math.ceil(bytes / PART_BYTES) }, (_, i) => ({
    path: `${ROOT}${id}/${version}/part-${i + 1}.bin`,
    bytes: Math.min(PART_BYTES, bytes - i * PART_BYTES),
  }));
}

/** Tilawa once changed its reference without a new name, so ours carries its checksum. */
export function referencePath({ version, sha256 }: { version: string; sha256: string }): string {
  return `${ROOT}${version}/${sha256.slice(0, 12)}/reference.json`;
}
