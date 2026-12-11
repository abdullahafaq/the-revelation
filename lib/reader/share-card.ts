/** Wrap text into lines fitting within `maxWidth` using a caller-supplied measure function. */
export function wrapLines(text: string, maxWidth: number, measure: (line: string) => number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0] ?? '';
  for (let i = 1; i < words.length; i++) {
    const word = words[i] ?? '';
    const candidate = `${current} ${word}`;
    if (measure(candidate) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  lines.push(current);
  return lines;
}

export interface ShareCardInput {
  arabic: string;
  translation: string;
  surahName: string;
  verseKey: string;
  sceneSrc: string;
  domainLabel: string;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Renders a 1080x1350 verse card onto `canvas` using the surah's painting (softened),
 * QF Arabic in our Quran font, translation, reference, and logo mark + domain.
 */
export async function drawVerseShareCard(canvas: HTMLCanvasElement, input: ShareCardInput): Promise<void> {
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const [scene, logo] = await Promise.all([loadImage(input.sceneSrc), loadImage('/brand/logo-mark.svg')]);

  // Base navy fill
  ctx.fillStyle = '#12142b';
  ctx.fillRect(0, 0, W, H);

  // Softened surah painting (cover crop)
  if (scene) {
    const scale = Math.max(W / scene.naturalWidth, H / scene.naturalHeight);
    const dw = scene.naturalWidth * scale;
    const dh = scene.naturalHeight * scale;
    const dx = (W - dw) / 2;
    const dy = (H - dh) / 2;
    ctx.save();
    ctx.filter = 'blur(6px) brightness(0.62)';
    ctx.drawImage(scene, dx - 12, dy - 12, dw + 24, dh + 24);
    ctx.restore();
  }

  // Soft navy veil so typography always has high contrast
  const grad = ctx.createRadialGradient(W / 2, H * 0.45, 80, W / 2, H * 0.45, H * 0.72);
  grad.addColorStop(0, 'rgba(18, 20, 43, 0.56)');
  grad.addColorStop(1, 'rgba(11, 13, 30, 0.86)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const rootStyle = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
  const quranFont = rootStyle?.getPropertyValue('--font-quran').trim() || 'serif';
  const displayFont = rootStyle?.getPropertyValue('--font-display').trim() || 'Georgia, serif';
  const sansFont = rootStyle?.getPropertyValue('--font-sans').trim() || 'sans-serif';

  const padX = 110;
  const maxW = W - padX * 2;

  // Dynamic sizing for longer verses
  const arLen = input.arabic.length;
  const arSize = arLen > 240 ? 44 : arLen > 140 ? 54 : 66;
  const trLen = input.translation.length;
  const trSize = trLen > 320 ? 28 : trLen > 180 ? 34 : 40;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Arabic lines
  ctx.font = `${arSize}px ${quranFont}`;
  ctx.direction = 'rtl';
  const arLines = wrapLines(input.arabic, maxW, (l) => ctx.measureText(l).width).slice(0, 7);
  const arLineH = arSize * 1.85;

  // Translation lines
  ctx.font = `400 ${trSize}px ${displayFont}`;
  ctx.direction = 'ltr';
  const trLines = wrapLines(input.translation, maxW, (l) => ctx.measureText(l).width).slice(0, 8);
  const trLineH = trSize * 1.5;

  const blockH = arLines.length * arLineH + 54 + trLines.length * trLineH + 72;
  let y = Math.max(200, (H - 180 - blockH) / 2 + arLineH / 2);

  // Draw Arabic
  ctx.fillStyle = '#fbf6ec';
  ctx.font = `${arSize}px ${quranFont}`;
  ctx.direction = 'rtl';
  for (const line of arLines) {
    ctx.fillText(line, W / 2, y);
    y += arLineH;
  }

  // Subtle gold divider
  y += 14;
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(W / 2 - 48, y, 96, 2);
  y += 48;

  // Draw translation
  ctx.fillStyle = 'rgba(251, 246, 236, 0.9)';
  ctx.font = `400 ${trSize}px ${displayFont}`;
  ctx.direction = 'ltr';
  for (const line of trLines) {
    ctx.fillText(line, W / 2, y);
    y += trLineH;
  }

  // Reference: "Al-Kahf · 18:10"
  y += 32;
  ctx.fillStyle = '#f0c97a';
  ctx.font = `600 28px ${sansFont}`;
  ctx.fillText(`${input.surahName} · ${input.verseKey}`, W / 2, y);

  // Footer brand mark + domain
  const footY = H - 110;
  if (logo) {
    ctx.drawImage(logo, W / 2 - 30, footY - 64, 60, 60);
  }
  ctx.fillStyle = 'rgba(245, 239, 228, 0.72)';
  ctx.font = `500 24px ${sansFont}`;
  ctx.fillText(input.domainLabel, W / 2, footY + 24);
}
