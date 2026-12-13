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

/** The picture's shapes: a post, a phone story, and a wide screen. */
export const SHARE_SIZES = {
  '4:5': { width: 1080, height: 1350 },
  '9:16': { width: 1080, height: 1920 },
  '16:9': { width: 1920, height: 1080 },
} as const;
export type ShareSize = keyof typeof SHARE_SIZES;

/**
 * The largest scale (1 downwards) at which the words fit in `room`. Quran text is never cut, so a
 * long ayah gets smaller type rather than fewer lines.
 */
export function fitScale(heightAt: (scale: number) => number, room: number): number {
  let scale = 1;
  while (scale > MIN_SCALE && heightAt(scale) > room) scale -= 0.03;
  return scale;
}
const MIN_SCALE = 0.2;

export interface ShareCardInput {
  size: ShareSize;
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
 * Renders a verse card in one of SHARE_SIZES onto `canvas` using the surah's painting (softened),
 * QF Arabic in our Quran font, translation, reference, and logo mark + domain.
 */
export async function drawVerseShareCard(canvas: HTMLCanvasElement, input: ShareCardInput): Promise<void> {
  const { width: W, height: H } = SHARE_SIZES[input.size];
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

  // Dynamic sizing for longer verses, then smaller still until every line fits.
  const arLen = input.arabic.length;
  const arBase = arLen > 240 ? 44 : arLen > 140 ? 54 : 66;
  const trLen = input.translation.length;
  const trBase = trLen > 320 ? 28 : trLen > 180 ? 34 : 40;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const layout = (scale: number) => {
    const arSize = arBase * scale;
    const trSize = trBase * scale;
    ctx.font = `${arSize}px ${quranFont}`;
    ctx.direction = 'rtl';
    const arLines = wrapLines(input.arabic, maxW, (l) => ctx.measureText(l).width);
    ctx.font = `400 ${trSize}px ${displayFont}`;
    ctx.direction = 'ltr';
    const trLines = wrapLines(input.translation, maxW, (l) => ctx.measureText(l).width);
    const arLineH = arSize * 1.85;
    const trLineH = trSize * 1.5;
    const height = arLines.length * arLineH + 62 + trLines.length * trLineH + 60;
    return { arSize, trSize, arLines, trLines, arLineH, trLineH, height };
  };
  // The logo and site name keep the bottom of the card to themselves.
  const top = 70;
  const room = H - top - 210;
  const scale = fitScale((s) => layout(s).height, room);
  const { arSize, trSize, arLines, trLines, arLineH, trLineH, height } = layout(scale);
  let y = top + (room - height) / 2 + arLineH / 2;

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
