// Inventur: gezählte Mengen mit dem Buchbestand vergleichen und Differenzen buchen.
import { asc, eq, gt, inArray } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { artikel, charge, lagerbewegung } from '../db/schema.ts';
import { FachlicherFehler } from './fehler.ts';

/** Alle Chargen mit Bestand in der Reihenfolge, in der man durch den Laden geht: Kategorie, Artikel, MHD. */
export async function ladeInventurliste(db: Db) {
  return db
    .select({
      chargeId: charge.id,
      artikelId: artikel.id,
      name: artikel.name,
      ean: artikel.ean,
      kategorie: artikel.kategorie,
      mhd: charge.mhd,
      eingangsdatum: charge.eingangsdatum,
      menge: charge.menge,
      einkaufspreisCent: artikel.einkaufspreisCent,
    })
    .from(charge)
    .innerJoin(artikel, eq(artikel.id, charge.artikelId))
    .where(gt(charge.menge, 0))
    .orderBy(asc(artikel.kategorie), asc(artikel.name), asc(charge.mhd), asc(charge.id));
}

export interface Zaehlung {
  chargeId: number;
  /** Buchbestand, der beim Zählen angezeigt wurde */
  erwartet: number;
  gezaehlt: number;
}

export async function bucheInventur(db: Db, zaehlungen: Zaehlung[], jetzt: Date) {
  const ids = zaehlungen.map((z) => z.chargeId);
  if (new Set(ids).size !== ids.length) throw new FachlicherFehler('Jede Charge darf nur einmal gezählt werden');

  return db.transaction(async (tx) => {
    const zeilen = await tx
      .select({ c: charge, a: artikel })
      .from(charge)
      .innerJoin(artikel, eq(artikel.id, charge.artikelId))
      .where(inArray(charge.id, ids))
      .orderBy(asc(charge.id))
      .for('update', { of: charge });
    const nachId = new Map(zeilen.map((z) => [z.c.id, z]));

    let abweichungen = 0;
    let differenzCent = 0;
    for (const z of zaehlungen) {
      const zeile = nachId.get(z.chargeId);
      if (!zeile) throw new FachlicherFehler('Eine gezählte Charge existiert nicht', 404);
      const { c, a } = zeile;
      // Wurde seit dem Zählen verkauft oder eingebucht, wäre die Differenz falsch.
      if (c.menge !== z.erwartet) {
        throw new FachlicherFehler(`Der Bestand von „${a.name}“ hat sich geändert – bitte neu zählen`, 409);
      }
      const differenz = z.gezaehlt - c.menge;
      if (differenz === 0) continue;
      await tx.update(charge).set({ menge: z.gezaehlt }).where(eq(charge.id, c.id));
      await tx.insert(lagerbewegung).values({
        artikelId: a.id,
        chargeId: c.id,
        typ: 'KORREKTUR',
        menge: differenz,
        einkaufspreisCent: a.einkaufspreisCent,
        grund: differenz < 0 ? 'Inventur: Fehlbestand' : 'Inventur: Mehrbestand',
        zeitpunkt: jetzt,
      });
      abweichungen++;
      differenzCent += differenz * a.einkaufspreisCent;
    }
    return { gezaehlt: zaehlungen.length, abweichungen, differenzCent };
  });
}
