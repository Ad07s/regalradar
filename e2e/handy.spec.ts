import { expect, test } from '@playwright/test';

const SEITEN = [
  '/',
  '/mhd',
  '/etiketten',
  '/bestand',
  '/artikel/8',
  '/bestellen',
  '/wareneingang',
  '/inventur',
  '/auswertung',
];

for (const seite of SEITEN) {
  test(`${seite} passt auf den Handybildschirm`, async ({ page }) => {
    await page.goto(seite);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const ueberstand = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(ueberstand).toBeLessThanOrEqual(0);
  });
}

test('„Mehr“ öffnet die übrigen Seiten', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Mehr' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Inventur' }).click();
  await expect(page.getByRole('heading', { name: 'Inventur' })).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});
