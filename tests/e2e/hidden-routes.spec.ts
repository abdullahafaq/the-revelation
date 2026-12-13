import { expect, test } from '@playwright/test';

// /quran, /today, /journey, /story, /feelings and /duas are served by rewrites to hidden routes; those must not be second public URLs (D-036, D-037).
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
    '/cached/duas/all',
    '/cached/explore/all',
    '/cached/ambient/all',
    '/cached/they-ask/all',
    '/cached/profile/all',
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(404);
    expect(response.headers()['cache-control'], path).toContain('no-store');
  }
});

test('/quran, /today, /journey, /story, /feelings, /duas and /profile are served through their rewrites', async ({
  request,
}) => {
  // Each page compiles on its first request under `pnpm dev`; seven of them in a row outlast the default 30 s.
  test.slow();
  for (const path of [
    '/quran',
    '/today',
    '/journey',
    '/story',
    '/feelings',
    '/duas',
    '/explore',
    '/ambient',
    '/they-ask',
    '/profile',
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
  }
});
