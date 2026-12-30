// Inventur: gezählte Mengen mit dem Buchbestand vergleichen und Differenzen buchen.
// Eine Zeile ist, was man im Regal unterscheiden kann: Artikel und MHD. Dahinter können mehrere Chargen stecken.
import { and, asc, eq, gt, inArray, sql } from 'drizzle-orm';
import type { Db } from '../db/migration.ts';
import { artikel, charge, lagerbewegung } from '../db/schema.ts';
import { verteileDifferenz } from '../domain/inventur.ts';
import { FachlicherFehler } from './fehler.ts';

/** Zählliste in der Reihenfolge, in der man durch den Laden geht: Kategorie, Artikel, MHD. */
export async function ladeInventurliste(db: Db) {
  return db
    .select({
      artikelId: artikel.id,
      name: artikel.name,
      kategorie: artikel.kategorie,
      mhd: charge.mhd,
      menge: sql<number>`sum(${charge.menge})::int`,
      einkaufspreisCent: artikel.einkaufspreisCent,
    })
    .from(charge)
    .innerJoin(artikel, eq(artikel.id, charge.artikelId))
    .where(gt(charge.menge, 0))
    .groupBy(artikel.id, charge.mhd)
    .orderBy(asc(artikel.kategorie), asc(artikel.name), asc(charge.mhd));
}

export interface Zaehlung {
  artikelId: number;
  mhd: string | null;
  /** Buchbestand, der beim Zählen angezeigt wurde */
  erwartet: number;
  gezaehlt: number;
}

const zeile = (z: { artikelId: number; mhd: string | null }) => `${z.artikelId}/${z.mhd}`;

export async function bucheInventur(db: Db, zaehlungen: Zaehlung[], jetzt: Date) {
  if (new Set(zaehlungen.map(zeile)).size !== zaehlungen.length) {
    throw new FachlicherFehler('Jeder Artikel darf je MHD nur einmal gezählt werden');
  }

  return db.transaction(async (tx) => {
    const ids = [...new Set(zaehlungen.map((z) => z.artikelId))];
    const artikelNachId = new Map(
      (await tx.select().from(artikel).where(inArray(artikel.id, ids))).map((a) => [a.id, a]),
    );
    const chargen = await tx
      .select()
      .from(charge)
      .where(and(inArray(charge.artikelId, ids), gt(charge.menge, 0)))
      .orderBy(asc(charge.id))
      .for('update');
    const chargenJeZeile = Map.groupBy(chargen, zeile);

    let abweichungen = 0;
    let differenzCent = 0;
    for (const z of zaehlungen) {
      const a = artikelNachId.get(z.artikelId);
      if (!a) throw new FachlicherFehler('Ein gezählter Artikel existiert nicht', 404);
      const gruppe = chargenJeZeile.get(zeile(z)) ?? [];
      const bestand = gruppe.reduce((s, c) => s + c.menge, 0);
      // Wurde seit dem Zählen verkauft oder eingebucht, wäre die Differenz falsch.
      if (bestand === 0 || bestand !== z.erwartet) {
        throw new FachlicherFehler(`Der Bestand von „${a.name}“ hat sich geändert – bitte neu zählen`, 409);
      }
      const differenz = z.gezaehlt - bestand;
      if (differenz === 0) continue;

      for (const [chargeId, aenderung] of verteileDifferenz(gruppe, differenz)) {
        await tx
          .update(charge)
          .set({ menge: sql`${charge.menge} + ${aenderung}` })
          .where(eq(charge.id, chargeId));
        await tx.insert(lagerbewegung).values({
          artikelId: a.id,
          chargeId,
          typ: 'KORREKTUR',
          menge: aenderung,
          einkaufspreisCent: a.einkaufspreisCent,
          grund: differenz < 0 ? 'Inventur: Fehlbestand' : 'Inventur: Mehrbestand',
          zeitpunkt: jetzt,
        });
      }
      abweichungen++;
      differenzCent += differenz * a.einkaufspreisCent;
    }
    return { gezaehlt: zaehlungen.length, abweichungen, differenzCent };
  });
}
