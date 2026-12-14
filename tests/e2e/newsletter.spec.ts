import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const { newsletter: copy } = JSON.parse(
  readFileSync(new URL('../../content/copy/en.json', import.meta.url), 'utf8'),
) as { newsletter: Record<'emailLabel' | 'submit' | 'invalid' | 'failed' | 'done', string> };

test('the footer signup refuses a bad address, reports a failure and thanks the reader', async ({ page }) => {
  let status = 502;
  const sent: unknown[] = [];
  await page.route('**/api/newsletter', (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status, json: {} });
  });
  await page.goto('/features');
  const footer = page.getByRole('contentinfo');
  const email = footer.getByLabel(copy.emailLabel);
  const answer = footer.getByRole('status');

  await email.fill('reader');
  await footer.getByRole('button', { name: copy.submit }).click();
  await expect(answer).toHaveText(copy.invalid);
  await expect(email).toBeFocused();
  expect(sent).toEqual([]);

  await email.fill('reader@example.com');
  await email.press('Enter');
  await expect(answer).toHaveText(copy.failed);

  const { violations } = await new AxeBuilder({ page }).include('footer').analyze();
  expect(violations).toEqual([]);

  status = 200;
  await email.press('Enter');
  await expect(answer).toHaveText(copy.done);
  expect(sent.at(-1)).toEqual({ email: 'reader@example.com', website: '' });
});

test('the signup route turns away other sites', async ({ request }) => {
  const response = await request.post('/api/newsletter', {
    headers: { origin: 'https://example.com' },
    data: { email: 'reader@example.com' },
  });
  expect(response.status()).toBe(403);
});
