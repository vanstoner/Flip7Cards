import { expect, test } from '@playwright/test';

test('the app opens', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Flip7Cards', { exact: true })).toBeVisible();
});
