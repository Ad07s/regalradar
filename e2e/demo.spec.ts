// Die Live-Demo läuft ohne Server: nur Dateien, das Backend steckt im Browser.
import { expect, test } from '@playwright/test';

test('Demo startet ohne Server und bucht im Browser', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Heute im Regal' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('link', { name: 'MHD-Monitor' }).click();
  await page.getByRole('button', { name: /Rabatte? setzen$/ }).click();
  await expect(page.locator('[aria-live]')).toContainText('reduziert');
  await page.getByRole('link', { name: 'Bestellen' }).click();
  await page.getByRole('button', { name: 'Stornieren' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Bestellung stornieren' }).click();
  await expect(page.locator('[aria-live]')).toContainText('storniert');
});
