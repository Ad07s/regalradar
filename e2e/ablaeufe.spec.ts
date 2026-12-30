// Die wichtigsten Arbeitsabläufe einmal komplett durchgeklickt.
import { expect, type Page, test } from '@playwright/test';

const meldung = (page: Page, text: string | RegExp) => expect(page.locator('[aria-live]')).toContainText(text);

// Jeder Fehler in der Browserkonsole lässt den Test scheitern.
test.beforeEach(({ page }) => {
  page.on('pageerror', (fehler) => {
    throw fehler;
  });
});

test('Startseite zeigt Aufgaben und führt zum MHD-Monitor', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Heute im Regal' })).toBeVisible();
  await expect(page.getByRole('list').getByText('Restposten')).toHaveCount(0);
  await page.getByRole('link', { name: 'Reduzieren' }).click();
  await expect(page).toHaveURL('/mhd?filter=vorschlag');
  await expect(page.getByRole('button', { name: /^Rabatt empfohlen/ })).toHaveAttribute('aria-pressed', 'true');
});

test('Rabatte setzen, Etiketten ansehen, Abgelaufenes abschreiben', async ({ page }) => {
  await page.goto('/mhd');
  await page.getByRole('button', { name: /Rabatte? setzen$/ }).click();
  await meldung(page, 'reduziert');
  await expect(page.getByRole('button', { name: /^Rabatt empfohlen/ })).toContainText('0');

  await page.getByRole('link', { name: 'Etiketten drucken' }).click();
  await expect(page.getByRole('img', { name: /^Barcode \d{13}$/ }).first()).toBeVisible();

  await page.goto('/mhd?filter=abgelaufen');
  await page.getByRole('button', { name: 'Abgelaufenes abschreiben' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /abschreiben$/ })
    .click();
  await meldung(page, 'abgeschrieben');
  await expect(page.getByText('In dieser Ansicht ist nichts zu tun.')).toBeVisible();
});

test('Artikel anlegen, Ware einbuchen, verkaufen und bearbeiten', async ({ page }) => {
  await page.goto('/bestand');
  await page.getByRole('button', { name: 'Neuer Artikel' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Bezeichnung').fill('Testkekse 200 g');
  await dialog.getByLabel('EAN').fill('4006381333932'); // falsche Prüfziffer
  await dialog.getByLabel('Kategorie').fill('Lebensmittel');
  await dialog.getByLabel('Einkaufspreis').fill('0,80');
  await dialog.getByLabel('Verkaufspreis').fill('1,49');
  await dialog.getByLabel('Hat ein Mindesthaltbarkeitsdatum').check();
  await dialog.getByRole('button', { name: 'Artikel anlegen' }).click();
  await meldung(page, 'Prüfziffer');

  await dialog.getByLabel('EAN').fill('4006381333931');
  await dialog.getByRole('button', { name: 'Artikel anlegen' }).click();
  await expect(page.getByRole('heading', { name: 'Testkekse 200 g' })).toBeVisible();

  await page.getByLabel('Eingang', { exact: true }).fill('20');
  await page.getByRole('button', { name: 'Einbuchen' }).click();
  await meldung(page, '20 Stück eingebucht');
  await page.getByLabel('Verkauf', { exact: true }).fill('3');
  await page.getByRole('button', { name: 'Verkaufen' }).click();
  await meldung(page, '3 Stück verkauft');
  await expect(page.getByRole('row', { name: /noch 14 Tage/ })).toContainText('17');

  await page.getByLabel('Verkauf', { exact: true }).fill('99');
  await page.getByRole('button', { name: 'Verkaufen' }).click();
  await meldung(page, 'nur 17 Stück verfügbar');

  await page.getByRole('button', { name: 'Bearbeiten' }).click();
  await dialog.getByLabel('Verkaufspreis').fill('1,99');
  await dialog.getByLabel('Ausgelistet').check();
  await dialog.getByRole('button', { name: 'Änderungen speichern' }).click();
  await meldung(page, 'gespeichert');
  await expect(page.getByText('ausgelistet', { exact: false }).first()).toBeVisible();
});

test('Bestellen, stornieren und eine Teillieferung einbuchen', async ({ page }) => {
  await page.goto('/bestellen');
  const hinzufuegen = page.getByLabel('Weiteren Artikel hinzufügen');
  await hinzufuegen.selectOption({ label: 'Bio-Kokosöl 250 ml' });
  await page.getByLabel('Bestellmenge Bio-Kokosöl 250 ml').fill('8');
  await page.getByRole('button', { name: /Artikel bestellen$/ }).click();
  await meldung(page, /Bestellung #\d+ mit/);

  const karte = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: /^Bestellung #/ }) });
  const neueste = karte.filter({ hasText: 'Bio-Kokosöl' });
  const nummer = await neueste.getByRole('heading').textContent();
  await neueste.getByRole('button', { name: 'Stornieren' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Bestellung stornieren' }).click();
  await meldung(page, `${nummer} storniert`);
  await expect(page.getByRole('row', { name: new RegExp(`${nummer!.replace('Bestellung ', '')} `) })).toContainText(
    'Storniert',
  );

  const vorher = await karte.count();
  await karte.first().getByRole('button', { name: 'Lieferung einbuchen' }).click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByLabel(/^Gelieferte Menge/)
    .first()
    .fill('0');
  await dialog.getByRole('button', { name: 'Lieferung einbuchen' }).click();
  await meldung(page, 'eingebucht');
  await expect(karte).toHaveCount(vorher - 1);
  await expect(page.getByText('Teilweise geliefert')).toBeVisible();
});

test('eine geänderte Bestellmenge überlebt das Nachladen der Daten', async ({ page }) => {
  await page.goto('/bestellen');
  await page.getByLabel('Weiteren Artikel hinzufügen').selectOption({ label: 'Bio-Kokosöl 250 ml' });
  const menge = page.getByLabel('Bestellmenge Bio-Kokosöl 250 ml');
  await menge.fill('42');
  await page.request.post('/api/lager/verkauf', { data: { artikelId: 9, menge: 1 } });
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(500);
  await expect(menge).toHaveValue('42');
});

test('Wareneingang mit dem Barcode-Scanner', async ({ page }) => {
  const [artikel] = await (await page.request.get('/api/artikel')).json();
  await page.goto('/wareneingang');
  // Ein Handscanner verhält sich wie eine schnelle Tastatur mit Enter am Ende.
  await page.getByLabel('Barcode scannen').fill(artikel.ean);
  await page.keyboard.press('Enter');
  await page.getByLabel('Menge').fill('5');
  await page.getByRole('button', { name: 'Einbuchen' }).click();
  await meldung(page, `5 × ${artikel.name} eingebucht`);
  await expect(page.getByRole('link', { name: `5 × ${artikel.name}` })).toBeVisible();
});

test('Inventur mit Fehlbestand', async ({ page }) => {
  await page.goto('/inventur');
  await page.getByRole('button', { name: /^Mundpflege/ }).click();
  const zeile = page.getByRole('row', { name: /Zahnseide/ });
  const soll = Number(await zeile.getByRole('cell').nth(2).textContent());
  await zeile.getByRole('textbox').fill(String(soll - 2));
  await expect(zeile).toContainText('−2');
  await page.getByRole('button', { name: 'Zählung buchen' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Abweichungen buchen' }).click();
  await meldung(page, '1 Abweichung');
  await expect(zeile.getByRole('cell').nth(2)).toHaveText(String(soll - 2));
});

test('Bestand suchen, sortieren und als CSV exportieren', async ({ page }) => {
  await page.goto('/bestand');
  await page.getByPlaceholder('Name oder EAN').fill('bio-');
  await page.getByRole('button', { name: 'Warenwert' }).click();
  await page.getByRole('button', { name: 'Warenwert' }).click();
  await expect(page.getByRole('columnheader', { name: 'Warenwert' })).toHaveAttribute('aria-sort', 'descending');

  // Zurück aus der Detailseite: Suche und Sortierung sind noch da
  await page.getByRole('link', { name: 'Bio-Haferdrink 1 l' }).click();
  await expect(page.getByRole('heading', { name: 'Bio-Haferdrink 1 l' })).toBeVisible();
  await page.goBack();
  await expect(page.getByPlaceholder('Name oder EAN')).toHaveValue('bio-');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Als CSV' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^bestand-\d{4}-\d{2}-\d{2}\.csv$/);
});

test('Auswertung wechselt Zeitraum und Kennzahl', async ({ page }) => {
  await page.goto('/auswertung');
  await expect(page.getByText('zu den 30 Tagen davor').first()).toBeVisible();
  await page.getByRole('button', { name: '90 Tage' }).click();
  await expect(page.getByText('Tagen davor')).toHaveCount(0); // davor gibt es keine Daten
  await page.getByRole('button', { name: 'Rohertrag' }).click();
  await expect(page.getByRole('table', { name: 'Rohertrag pro Tag' })).toBeAttached();
});

test('Farbschema bleibt nach dem Neuladen erhalten', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Dunkel' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-thema', 'dunkel');
});

test('unbekannte Adresse und unbekannter Artikel', async ({ page }) => {
  await page.goto('/gibt-es-nicht');
  await expect(page.getByRole('heading', { name: 'Diese Seite gibt es nicht' })).toBeVisible();
  await page.goto('/artikel/99999');
  await expect(page.getByRole('alert')).toContainText('Artikel nicht gefunden');
});
