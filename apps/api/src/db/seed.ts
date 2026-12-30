// Schreibt die simulierten Testdaten in die Datenbank.
import { sql } from 'drizzle-orm';
import { STANDARD_RABATTREGELN } from '../domain/mhd.ts';
import type { Db } from './migration.ts';
import { artikel, bestellposition, bestellung, charge, lagerbewegung, rabattregel } from './schema.ts';
import { simuliere } from './simulation.ts';

export async function istLeer(db: Db): Promise<boolean> {
  return (await db.$count(artikel)) === 0;
}

export async function seed(db: Db, jetzt: Date) {
  const daten = simuliere(jetzt);

  await db.transaction(async (tx) => {
    await tx.insert(artikel).values(daten.artikel);
    for (const teil of stuecke(daten.chargen)) await tx.insert(charge).values(teil);
    for (const teil of stuecke(daten.bewegungen)) await tx.insert(lagerbewegung).values(teil);
    for (const teil of stuecke(daten.bestellungen)) await tx.insert(bestellung).values(teil);
    for (const teil of stuecke(daten.positionen)) await tx.insert(bestellposition).values(teil);
    await tx.insert(rabattregel).values(STANDARD_RABATTREGELN);
    // Die IDs oben sind fest vergeben – die Zähler der Datenbank müssen dahinter weitermachen.
    for (const tabelle of ['artikel', 'charge', 'bestellung']) {
      await tx.execute(
        sql.raw(`SELECT setval(pg_get_serial_sequence('${tabelle}', 'id'), (SELECT max(id) FROM ${tabelle}))`),
      );
    }
  });

  return {
    artikel: daten.artikel.length,
    chargen: daten.chargen.length,
    bewegungen: daten.bewegungen.length,
    bestellungen: daten.bestellungen.length,
  };
}

/** Leert alle Tabellen und setzt die Zähler zurück. */
export async function leereDatenbank(db: Db) {
  await db.execute(
    sql`TRUNCATE lagerbewegung, bestellposition, bestellung, charge, artikel, rabattregel RESTART IDENTITY CASCADE`,
  );
}

/** Teilt große Listen auf, weil PostgreSQL höchstens 65.535 Parameter pro Anweisung erlaubt. */
function* stuecke<T>(liste: T[], groesse = 1000) {
  for (let i = 0; i < liste.length; i += groesse) yield liste.slice(i, i + groesse);
}
