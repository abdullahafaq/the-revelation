// Dev-only script to generate 1200x630 OG preview JPGs (<= 200 KB) for all 114 surahs (D-144).
// Uses each surah's painting, the gold logo mark on a soft blurred halo (no frame), and the surah title.
// Run: node --conditions=react-server scripts/build-og.ts
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import imagesJson from '../content/images.json' with { type: 'json' };
import { getChapters } from '../lib/qf/content.ts';
import { setQfCredentials } from '../lib/qf/env.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
process.loadEnvFile(join(root, '.dev.vars'));
const { QF_CLIENT_ID: clientId, QF_CLIENT_SECRET: clientSecret } = process.env;
if (!clientId || !clientSecret) throw new Error('QF_CLIENT_ID and QF_CLIENT_SECRET must be in .dev.vars');
setQfCredentials({ clientId, clientSecret });

const require = createRequire(join(root, 'package.json'));
const { chromium } = require('@playwright/test') as typeof import('@playwright/test');

const outDir = join(root, 'public/og');
mkdirSync(outDir, { recursive: true });

const logoSvg = readFileSync(join(root, 'public/brand/logo-mark.svg'), 'utf8');
const logoDataUri = `data:image/svg+xml;base64,${Buffer.from(logoSvg).toString('base64')}`;

const images = imagesJson as Record<string, { src: string; focal?: string }>;
const sceneCache = new Map<string, string>();

function sceneDataUri(imageKey: string): { uri: string; focal: string } {
  const entry = images[imageKey] ?? images['scene.safa-sunrise'];
  const src = entry?.src ?? '/images/scenes/safa-sunrise.webp';
  let uri = sceneCache.get(src);
  if (!uri) {
    const file = join(root, 'public', src.replace(/^\//, ''));
    const ext = extname(file).slice(1).toLowerCase();
    const mime = ext === 'webp' ? 'image/webp' : ext === 'png' ? 'image/png' : 'image/jpeg';
    uri = `data:${mime};base64,${readFileSync(file).toString('base64')}`;
    sceneCache.set(src, uri);
  }
  return { uri, focal: entry?.focal ?? '50% 50%' };
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const chapters = await getChapters();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });

let maxBytes = 0;

for (const chapter of chapters) {
  const surahFile = join(root, 'content/surahs', `${String(chapter.number).padStart(3, '0')}.json`);
  const surahJson = JSON.parse(readFileSync(surahFile, 'utf8')) as { image?: string };
  const { uri, focal } = sceneDataUri(surahJson.image ?? 'scene.safa-sunrise');

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1200px;
    height: 630px;
    overflow: hidden;
    position: relative;
    background: #12142b;
    font-family: "Iowan Old Style", "Palatino Linotype", Georgia, serif;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }
  .bg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: ${focal};
  }
  .halo {
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 50% 50%, rgba(18, 20, 43, 0.62) 0%, rgba(18, 20, 43, 0.34) 38%, rgba(18, 20, 43, 0.08) 74%);
    backdrop-filter: blur(2px);
  }
  .center {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
    text-align: center;
    padding: 0 72px;
  }
  .logo {
    width: 184px;
    height: 184px;
    filter: drop-shadow(0 12px 32px rgba(8, 10, 24, 0.45));
  }
  .title {
    color: #fbf6ec;
    font-size: 64px;
    font-weight: 400;
    letter-spacing: -0.02em;
    line-height: 1.05;
    text-shadow: 0 4px 24px rgba(8, 10, 24, 0.65);
  }
  .sub {
    color: #f0c97a;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    font-size: 20px;
    font-weight: 600;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    text-shadow: 0 2px 12px rgba(8, 10, 24, 0.65);
  }
</style>
</head>
<body>
  <img class="bg" src="${uri}" alt="" />
  <div class="halo"></div>
  <div class="center">
    <img class="logo" src="${logoDataUri}" alt="" />
    <h1 class="title">${escapeHtml(chapter.nameSimple)}</h1>
    <p class="sub">Surah ${chapter.number} · The Revelation</p>
  </div>
</body>
</html>`;

  await page.setContent(html, { waitUntil: 'load' });
  const outPath = join(outDir, `surah-${chapter.number}.jpg`);
  await page.screenshot({ path: outPath, type: 'jpeg', quality: 80 });
  const size = statSync(outPath).size;
  if (size > maxBytes) maxBytes = size;
}

await browser.close();
console.log(`Generated ${chapters.length} OG images in ${outDir} (max ${(maxBytes / 1024).toFixed(1)} KB)`);
