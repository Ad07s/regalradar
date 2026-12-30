// Gleichzeitige Buchungen. PGlite kennt nur eine Verbindung und kann das nicht prüfen, deshalb laufen
// diese Tests nur gegen echtes PostgreSQL (in der CI immer, lokal mit gesetzter TEST_DATABASE_URL).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Antwort, testApp } from './hilfen.ts';

const url = process.env.TEST_DATABASE_URL;

const gleichzeitig = (anzahl: number, aktion: () => Promise<Antwort>) =>
  Promise.all(Array.from({ length: anzahl }, aktion)).then((antworten) => antworten.map((a) => a.status).sort());

describe.skipIf(!url)('Gleichzeitige Buchungen', () => {
  let t: Awaited<ReturnType<typeof testApp>>;
  beforeAll(async () => {
    t = await testApp(url);
  });
  afterAll(() => t.schliessen());

  const bestand = async (id: number) => (await t.anfrage('GET', `/api/artikel/${id}`)).daten.artikel.bestand;

  it('verkaufen nie mehr, als da ist', async () => {
    const artikelId = await t.neuerArtikel();
    await t.anfrage('POST', '/api/lager/wareneingang', { artikelId, menge: 5, mhd: '2026-03-20' });
    const status = await gleichzeitig(8, () => t.anfrage('POST', '/api/lager/verkauf', { artikelId, menge: 1 }));
    const erfolgreich = status.filter((s) => s === 201).length;
    expect(await bestand(artikelId)).toBe(5 - erfolgreich);
    expect(erfolgreich).toBeLessThanOrEqual(5);
  });

  it('buchen eine Lieferung nur einmal ein', async () => {
    const artikelId = await t.neuerArtikel();
    const b = await t.anfrage('POST', '/api/bestellungen', { positionen: [{ artikelId, menge: 10 }] });
    const status = await gleichzeitig(4, () => t.anfrage('POST', `/api/bestellungen/${b.daten.id}/lieferung`));
    expect(status).toEqual([200, 409, 409, 409]);
    expect(await bestand(artikelId)).toBe(10);
  });

  it('schreiben eine Charge nur einmal ab', async () => {
    const artikelId = await t.neuerArtikel();
    const c = await t.anfrage('POST', '/api/lager/wareneingang', { artikelId, menge: 6, mhd: '2026-03-20' });
    await gleichzeitig(4, () => t.anfrage('POST', `/api/mhd/chargen/${c.daten.id}/abschrift`, { grund: 'Test' }));
    const detail = await t.anfrage('GET', `/api/artikel/${artikelId}`);
    const abgeschrieben = detail.daten.bewegungen
      .filter((b: { typ: string }) => b.typ === 'ABSCHRIFT')
      .reduce((s: number, b: { menge: number }) => s + b.menge, 0);
    expect(abgeschrieben).toBe(6);
  });

  it('legen eine EAN nur einmal an und melden den Rest als Konflikt', async () => {
    const daten = {
      ean: '9999999999999',
      name: 'Doppelt',
      kategorie: 'Test',
      einkaufspreisCent: 1,
      verkaufspreisCent: 2,
    };
    const rest = { sicherheitsbestand: 0, lieferzeitTage: 1, haltbarkeitTage: null };
    const status = await gleichzeitig(4, () => t.anfrage('POST', '/api/artikel', { ...daten, ...rest }));
    expect(status).toEqual([201, 409, 409, 409]);
  });
});
