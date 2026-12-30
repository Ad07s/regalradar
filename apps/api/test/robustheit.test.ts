// Regressionstests für Fehler, die beim Audit gefunden wurden.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
