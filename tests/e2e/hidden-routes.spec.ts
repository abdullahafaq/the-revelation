import { expect, test } from '@playwright/test';

// /quran, /today, /journey, /story and /feelings are served by rewrites to hidden routes; those must not be second public URLs (D-036, D-037).
test('the hidden routes are not public URLs', async ({ request }) => {
  for (const path of [
    '/cached',
    '/cached/quran/all',
    '/cached/quran/all/',
    '/cached/quran/x',
    '/cached/today/all',
    '/cached/journey/all',
    '/cached/story/all',
    '/cached/feelings/all',
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(404);
    expect(response.headers()['cache-control'], path).toContain('no-store');
  }
});

test('/quran, /today, /journey, /story and /feelings are served through their rewrites', async ({
  request,
}) => {
  for (const path of ['/quran', '/today', '/journey', '/story', '/feelings']) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
  }
});
