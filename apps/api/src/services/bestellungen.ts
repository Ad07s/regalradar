// Bestellvorschläge, Bestellungen anlegen und Lieferungen einbuchen.
import { desc, eq, inArray, ne } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { artikel, bestellposition, bestellung, charge, lagerbewegung } from '../db/schema.ts';
import { plusTage } from '../domain/datum.ts';
import { ladeUebersicht } from './bestand.ts';
import { FachlicherFehler, nichtGefunden } from './fehler.ts';

export async function ladeBestellvorschlaege(db: Db, heute: string) {
  const uebersicht = await ladeUebersicht(db, heute);
  return uebersicht
    .filter((u) => u.disposition.bestellen)
    .map((u) => ({
      artikelId: u.id,
      name: u.name,
      kategorie: u.kategorie,
      abc: u.abc,
      bestand: u.bestand - u.davonAbgelaufen,
      offeneMenge: u.offeneMenge,
      tagesverbrauch: u.tagesverbrauch,
      meldebestand: u.disposition.meldebestand,
      zielbestand: u.disposition.zielbestand,
      reichweiteTage: u.disposition.reichweiteTage,
      vorschlag: u.disposition.bestellmenge,
      einkaufspreisCent: u.einkaufspreisCent,
    }))
    .sort(
      (a, b) => (a.reichweiteTage ?? Infinity) - (b.reichweiteTage ?? Infinity) || a.name.localeCompare(b.name, 'de'),
    );
}

const ANZAHL_ERLEDIGTE = 50;

/** Alle offenen Bestellungen und dazu die letzten erledigten, neueste zuerst. */
export async function ladeBestellungen(db: Db) {
  const [offene, erledigte] = await Promise.all([
    db.select().from(bestellung).where(eq(bestellung.status, 'OFFEN')).orderBy(desc(bestellung.id)),
    db
      .select()
      .from(bestellung)
      .where(ne(bestellung.status, 'OFFEN'))
      .orderBy(desc(bestellung.id))
      .limit(ANZAHL_ERLEDIGTE),
  ]);
  const kopf = [...offene, ...erledigte];
  if (kopf.length === 0) return [];

  const positionen = await db
    .select({
      bestellungId: bestellposition.bestellungId,
      artikelId: bestellposition.artikelId,
      name: artikel.name,
      menge: bestellposition.menge,
      einkaufspreisCent: artikel.einkaufspreisCent,
    })
    .from(bestellposition)
    .innerJoin(artikel, eq(artikel.id, bestellposition.artikelId))
    .where(
      inArray(
        bestellposition.bestellungId,
        kopf.map((k) => k.id),
      ),
    );

  return kopf.map((k) => {
    const pos = positionen.filter((p) => p.bestellungId === k.id);
    return {
      id: k.id,
      status: k.status,
      erstelltAm: k.erstelltAm.toISOString(),
      geliefertAm: k.geliefertAm?.toISOString() ?? null,
      storniertAm: k.storniertAm?.toISOString() ?? null,
      positionen: pos.map(({ bestellungId: _, ...p }) => p),
      summeCent: pos.reduce((s, p) => s + p.menge * p.einkaufspreisCent, 0),
    };
  });
}

export async function legeBestellungAn(db: Db, positionen: { artikelId: number; menge: number }[], jetzt: Date) {
  // gleiche Artikel zusammenfassen
  const zusammen = new Map<number, number>();
  for (const p of positionen) zusammen.set(p.artikelId, (zusammen.get(p.artikelId) ?? 0) + p.menge);

  const ids = [...zusammen.keys()];
  const vorhanden = await db.select({ id: artikel.id }).from(artikel).where(inArray(artikel.id, ids));
  if (vorhanden.length !== ids.length) throw new FachlicherFehler('Mindestens ein Artikel existiert nicht', 404);

  return db.transaction(async (tx) => {
    const [kopf] = await tx.insert(bestellung).values({ erstelltAm: jetzt }).returning();
    await tx
      .insert(bestellposition)
      .values([...zusammen].map(([artikelId, menge]) => ({ bestellungId: kopf!.id, artikelId, menge })));
    return { id: kopf!.id, anzahlPositionen: zusammen.size };
  });
}

/**
 * Lädt eine offene Bestellung und sperrt sie. Eine zweite, gleichzeitige Buchung (Doppelklick, zweites Gerät)
 * wartet hier und sieht danach den neuen Status.
 */
async function sperreOffeneBestellung(tx: Db, id: number) {
  const [kopf] = await tx.select().from(bestellung).where(eq(bestellung.id, id)).for('update');
  if (!kopf) throw nichtGefunden('Bestellung');
  if (kopf.status === 'GELIEFERT') throw new FachlicherFehler('Diese Bestellung wurde bereits geliefert', 409);
  if (kopf.status === 'STORNIERT') throw new FachlicherFehler('Diese Bestellung wurde storniert', 409);
}

export async function storniereBestellung(db: Db, id: number, jetzt: Date) {
  return db.transaction(async (tx) => {
    await sperreOffeneBestellung(tx, id);
    await tx.update(bestellung).set({ status: 'STORNIERT', storniertAm: jetzt }).where(eq(bestellung.id, id));
    return { id };
  });
}

/** Lieferung einer Bestellung: legt je Position eine Charge an (MHD = heute + Haltbarkeit). */
export async function liefereBestellung(db: Db, id: number, heute: string, jetzt: Date) {
  return db.transaction(async (tx) => {
    await sperreOffeneBestellung(tx, id);
    const positionen = await tx
      .select({
        artikelId: bestellposition.artikelId,
        menge: bestellposition.menge,
        haltbarkeitTage: artikel.haltbarkeitTage,
        einkaufspreisCent: artikel.einkaufspreisCent,
      })
      .from(bestellposition)
      .innerJoin(artikel, eq(artikel.id, bestellposition.artikelId))
      .where(eq(bestellposition.bestellungId, id));

    for (const p of positionen) {
      const [c] = await tx
        .insert(charge)
        .values({
          artikelId: p.artikelId,
          menge: p.menge,
          mhd: p.haltbarkeitTage === null ? null : plusTage(heute, p.haltbarkeitTage),
          eingangsdatum: heute,
        })
        .returning();
      await tx.insert(lagerbewegung).values({
        artikelId: p.artikelId,
        chargeId: c!.id,
        typ: 'EINGANG',
        menge: p.menge,
        einkaufspreisCent: p.einkaufspreisCent,
        grund: `Lieferung zu Bestellung #${id}`,
        zeitpunkt: jetzt,
      });
    }
    await tx.update(bestellung).set({ status: 'GELIEFERT', geliefertAm: jetzt }).where(eq(bestellung.id, id));
    return { id, eingebuchtePositionen: positionen.length };
  });
}
