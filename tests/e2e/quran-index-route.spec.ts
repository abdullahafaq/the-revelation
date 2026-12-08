import { expect, test } from '@playwright/test';

// /quran is served by a rewrite to a hidden route; that route must not be a second public URL (D-036).
test('the hidden index route is not a public URL', async ({ request }) => {
  for (const path of ['/quran-index/all', '/quran-index/all/', '/quran-index/x', '/quran-index']) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(404);
    expect(response.headers()['cache-control'], path).toContain('no-store');
  }
});

test('/quran is served through the rewrite', async ({ request }) => {
  const response = await request.get('/quran');
  expect(response.status()).toBe(200);
});
