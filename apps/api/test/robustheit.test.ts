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
});
