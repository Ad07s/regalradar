// Regressionstests für Fehler, die beim Audit gefunden wurden.
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { artikel, charge } from '../src/db/schema.ts';
import { testApp } from './hilfen.ts';

let t: Awaited<ReturnType<typeof testApp>>;
beforeAll(async () => {
  t = await testApp();
});
afterAll(() => t.schliessen());

describe('Ungültige Anfragen', () => {
  it('beantwortet kaputtes JSON mit 400 statt 500', async () => {
    const r = await t.roh('POST', '/api/lager/verkauf', '{kaputt');
    expect(r.status).toBe(400);
    expect(r.daten.fehler).toContain('JSON');
  });

  it('lehnt Zahlen ab, die nicht in eine INTEGER-Spalte passen', async () => {
    expect((await t.anfrage('GET', '/api/artikel/99999999999')).status).toBe(400);
    expect((await t.anfrage('POST', '/api/lager/verkauf', { artikelId: 99_999_999_999, menge: 1 })).status).toBe(400);
    await expect(t.neuerArtikel({ verkaufspreisCent: 9e12 })).rejects.toThrow('verkaufspreisCent');
  });

  it('meldet Eingabefehler auf Deutsch', async () => {
    const r = await t.anfrage('PUT', '/api/rabattregeln', { regeln: [{ maxRestTage: 1, rabattProzent: 0 }] });
    expect(r.status).toBe(400);
    expect(r.daten.fehler).toMatch(/Zu klein/);
    expect(r.daten.fehler).not.toMatch(/expected|Invalid/);
  });
});

describe('Mengen', () => {
  // Ware gibt es nur in ganzen Stücken, und nie weniger als eins.
  it.each([88.2, 0, -5])('lehnt %d Stück bei jeder Buchung ab und lässt den Bestand unverändert', async (menge) => {
    const artikelId = await t.neuerArtikel();
    const mhd = '2026-03-20';
    const c = await t.anfrage('POST', '/api/lager/wareneingang', { artikelId, menge: 100, mhd });

    const antworten = [
      await t.anfrage('POST', '/api/lager/verkauf', { artikelId, menge }),
      await t.anfrage('POST', '/api/lager/wareneingang', { artikelId, menge, mhd }),
      await t.anfrage('POST', '/api/bestellungen', { positionen: [{ artikelId, menge }] }),
      await t.anfrage('POST', `/api/mhd/chargen/${c.daten.id}/abschrift`, { menge, grund: 'Beschädigt' }),
    ];
    // Bei der Inventur ist 0 erlaubt: Das Regal kann leer sein.
    if (menge !== 0) {
      const zaehlungen = [{ artikelId, mhd, erwartet: 100, gezaehlt: menge }];
      antworten.push(await t.anfrage('POST', '/api/inventur', { zaehlungen }));
    }

    expect(antworten.map((a) => a.status)).toEqual(antworten.map(() => 400));
    for (const a of antworten) expect(a.daten.fehler).toMatch(/menge|gezaehlt/);
    expect((await t.anfrage('GET', `/api/artikel/${artikelId}`)).daten.artikel.bestand).toBe(100);
  });

  it('erklärt verständlich, warum 88,2 Stück nicht gehen', async () => {
    const r = await t.anfrage('POST', '/api/lager/verkauf', { artikelId: 1, menge: 88.2 });
    expect(r.daten.fehler).toBe('Ungültige Eingabe bei „menge“: nur ganze Stückzahlen möglich');
  });
});

describe('Fachliche Sonderfälle', () => {
  it('setzt keinen Rabatt auf abgelaufene Ware', async () => {
    const artikelId = await t.neuerArtikel();
    const [c] = await t.db
      .insert(charge)
      .values({ artikelId, menge: 3, mhd: '2026-03-09', eingangsdatum: '2026-03-01' })
      .returning();
    const r = await t.anfrage('POST', `/api/mhd/chargen/${c!.id}/rabatt`, { rabattProzent: 50 });
    expect(r.status).toBe(409);
  });

  it('zeigt alle offenen Bestellungen, auch wenn es mehr als 50 sind', async () => {
    const artikelId = await t.neuerArtikel();
    for (let i = 0; i < 55; i++)
      await t.anfrage('POST', '/api/bestellungen', { positionen: [{ artikelId, menge: 1 }] });
    const { daten } = await t.anfrage('GET', '/api/bestellungen');
    expect(daten).toHaveLength(55);
  });

  it('rechnet alte Umsätze mit dem damaligen Preis, auch wenn sich der Artikelpreis ändert', async () => {
    const artikelId = await t.neuerArtikel({ verkaufspreisCent: 100 });
    await t.anfrage('POST', '/api/lager/wareneingang', { artikelId, menge: 5, mhd: '2026-03-20' });
    await t.anfrage('POST', '/api/lager/verkauf', { artikelId, menge: 2 });
    await t.db.update(artikel).set({ verkaufspreisCent: 999 }).where(eq(artikel.id, artikelId));
    const { daten } = await t.anfrage('GET', `/api/artikel/${artikelId}`);
    expect(daten.artikel.umsatz30Cent).toBe(200);
  });
});
