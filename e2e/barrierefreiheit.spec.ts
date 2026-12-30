// Automatische Prüfung mit axe: Kontraste, Beschriftungen, Rollen. Ersetzt keinen Test mit echten Menschen,
// findet aber typische Fehler sofort.
import AxeBuilder from '@axe-core/playwright';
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

for (const schema of ['light', 'dark'] as const) {
  test.describe(schema, () => {
    test.use({ colorScheme: schema });
    for (const seite of SEITEN) {
      test(seite, async ({ page }) => {
        await page.goto(seite);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await page.waitForLoadState('networkidle');
        const { violations } = await new AxeBuilder({ page }).analyze();
        const funde = violations.map(
          (v) =>
            `${v.id}: ${v.nodes
              .map((n) => n.target.join(' '))
              .slice(0, 3)
              .join(' | ')}`,
        );
        expect(funde).toEqual([]);
      });
    }
  });
}
