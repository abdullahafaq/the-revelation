const FLASH_COOKIE = 'rv_flash';
const RESULTS = ['signed-in', 'failed'] as const;

type Flash = (typeof RESULTS)[number];

function isFlash(value: string): value is Flash {
  return (RESULTS as readonly string[]).includes(value);
}

/**
 * The sign-in result `/callback` left in `rv_flash`, read once: the cookie is cleared as soon as it
 * is seen, so a reload or the next page never shows the toast again.
 */
export function takeFlash(doc: { cookie: string }): Flash | null {
  for (const part of doc.cookie.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1 || part.slice(0, eq).trim() !== FLASH_COOKIE) continue;
    doc.cookie = `${FLASH_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
    const value = part.slice(eq + 1).trim();
    return isFlash(value) ? value : null;
  }
  return null;
}
