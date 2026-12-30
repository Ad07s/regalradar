// Gemeinsame Testhelfer: frische App mit In-Memory-Datenbank und fester Uhr.
import { erstelleApp } from '../src/app.ts';
import { migriere, verbinde } from '../src/db/client.ts';
import { rabattregel } from '../src/db/schema.ts';
import { leereDatenbank } from '../src/db/seed.ts';
import { eanMitPruefziffer } from '../src/domain/ean.ts';
import { STANDARD_RABATTREGELN } from '../src/domain/mhd.ts';

export const JETZT = new Date('2026-03-10T10:00:00+01:00');

export interface Antwort {
  status: number;
  // Tests greifen bewusst locker auf JSON-Antworten zu – die Typen prüft das Frontend.
  // biome-ignore lint/suspicious/noExplicitAny: siehe oben
  daten: any;
}

/** @param ziel Standard ist eine In-Memory-Datenbank; mit einer PostgreSQL-URL wird diese geleert und benutzt. */
export async function testApp(ziel = 'memory') {
  const datenbank = await verbinde(ziel);
  await migriere(datenbank);
  if (ziel !== 'memory') await leereDatenbank(datenbank.db);
  await datenbank.db.insert(rabattregel).values(STANDARD_RABATTREGELN);
  const app = erstelleApp({ db: datenbank.db, jetzt: () => JETZT });

  async function roh(methode: string, pfad: string, body?: string): Promise<Antwort> {
    const antwort = await app.request(pfad, { method: methode, headers: { 'content-type': 'application/json' }, body });
    return { status: antwort.status, daten: await antwort.json() };
  }
  const anfrage = (methode: string, pfad: string, body?: unknown) =>
    roh(methode, pfad, body === undefined ? undefined : JSON.stringify(body));

  let laufendeEan = 400_000_000_000;
  /** Legt einen Artikel an und liefert seine ID. */
  async function neuerArtikel(daten: Record<string, unknown> = {}): Promise<number> {
    const antwort = await anfrage('POST', '/api/artikel', {
      ean: eanMitPruefziffer(String(laufendeEan++)),
      name: 'Testartikel',
      kategorie: 'Kühlregal',
      einkaufspreisCent: 50,
      verkaufspreisCent: 100,
      sicherheitsbestand: 2,
      lieferzeitTage: 2,
      haltbarkeitTage: 14,
      ...daten,
    });
    if (antwort.status !== 201) throw new Error(JSON.stringify(antwort.daten));
    return antwort.daten.id;
  }

  return { anfrage, roh, neuerArtikel, db: datenbank.db, schliessen: datenbank.schliessen };
}
