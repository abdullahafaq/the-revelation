/**
 * Puts Tilawa's listener files in public/listener/ so our own domain serves them (D-169). They are not in git.
 *
 *   pnpm listener:files            takes them from tilawa.dev
 *   pnpm listener:files <folder>   takes them from a folder first, whatever they are called there
 *   node scripts/listener-files.ts --check   only checks them; `pnpm run deploy` stops if this fails
 *
 * Every file is checked against the SHA-256 in Tilawa's own registry. Files already in place and right are
 * left alone, so a second run does nothing.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DEFAULTS, MODEL_REGISTRY, REFERENCE } from '@tilawa/core';
import { type ListenerPart, modelParts, referencePath } from '../lib/recite/listener-files.ts';

interface ListenerFile {
  name: string;
  bytes: number;
  sha256: string;
  url: string;
  parts: ListenerPart[];
}

const files: ListenerFile[] = [
  ...MODEL_REGISTRY.tiers.map((tier) => ({
    name: `${tier.id} (version ${tier.version})`,
    bytes: tier.bytes,
    sha256: tier.sha256,
    url: DEFAULTS.assetBase + tier.base + tier.manifest.file,
    parts: modelParts(tier),
  })),
  {
    name: REFERENCE.version,
    bytes: REFERENCE.bytes,
    sha256: REFERENCE.sha256,
    url: DEFAULTS.assetBase + REFERENCE.path,
    parts: [{ path: referencePath(REFERENCE), bytes: REFERENCE.bytes }],
  },
];

const mb = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`;
const onDisk = (path: string) => join('public', path);

function matches(bytes: Uint8Array, file: ListenerFile): boolean {
  return bytes.length === file.bytes && createHash('sha256').update(bytes).digest('hex') === file.sha256;
}

function inPlace(file: ListenerFile): boolean {
  try {
    return matches(Buffer.concat(file.parts.map(({ path }) => readFileSync(onDisk(path)))), file);
  } catch {
    return false;
  }
}

/** The file in a folder by its size and checksum, so its name there doesn't matter. */
function fromFolder(folder: string, file: ListenerFile): Uint8Array | null {
  for (const entry of readdirSync(folder, { recursive: true, encoding: 'utf8' })) {
    const path = join(folder, entry);
    const stat = statSync(path);
    if (!stat.isFile() || stat.size !== file.bytes) continue;
    const bytes = readFileSync(path);
    if (matches(bytes, file)) return bytes;
  }
  return null;
}

async function fromTilawa(file: ListenerFile): Promise<Uint8Array> {
  const response = await fetch(file.url);
  if (!response.ok || !response.body) throw new Error(`${response.status} fetching ${file.url}`);
  const pieces: Uint8Array[] = [];
  let size = 0;
  let told = 0;
  for await (const piece of response.body) {
    pieces.push(piece);
    size += piece.length;
    if (size - told < 10_000_000) continue;
    told = size;
    console.log(`     ${mb(size)} of ${mb(file.bytes)}`);
  }
  const bytes = Buffer.concat(pieces);
  if (!matches(bytes, file)) throw new Error(`${file.url} does not match Tilawa's checksum`);
  return bytes;
}

function write(file: ListenerFile, bytes: Uint8Array): void {
  let at = 0;
  for (const part of file.parts) {
    const path = onDisk(part.path);
    mkdirSync(dirname(path), { recursive: true });
    // Renamed into place, so a stopped run never leaves half a part that looks whole.
    writeFileSync(`${path}.tmp`, bytes.subarray(at, at + part.bytes));
    renameSync(`${path}.tmp`, path);
    at += part.bytes;
  }
}

const [argument] = process.argv.slice(2);

if (argument === '--check') {
  const wrong = files.filter((file) => !inPlace(file));
  if (wrong.length > 0) {
    console.error(`\nThe listener's files are missing or wrong in public/listener/:`);
    for (const file of wrong) console.error(`  ${file.name}, ${mb(file.bytes)}`);
    console.error('\nRun `pnpm listener:files`, then deploy again.\n');
    process.exit(1);
  }
  console.log('The listener files are in place and match their checksums.');
} else {
  for (const file of files) {
    if (inPlace(file)) {
      console.log(`ok   ${file.name}, already in place`);
      continue;
    }
    const local = argument ? fromFolder(argument, file) : null;
    if (!local) console.log(`get  ${file.name}, ${mb(file.bytes)} from tilawa.dev`);
    write(file, local ?? (await fromTilawa(file)));
    console.log(`ok   ${file.name}, ${file.parts.length} part(s) written`);
  }
}
