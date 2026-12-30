// Bestellvorschläge, Bestellungen anlegen und Lieferungen einbuchen.
import { asc, desc, eq, inArray, ne } from 'drizzle-orm';
import type { Db } from '../db/migration.ts';
import { artikel, bestellposition, bestellung } from '../db/schema.ts';
import { plusTage } from '../domain/datum.ts';
import { ladeUebersicht } from './bestand.ts';
import { lagereEin } from './buchungen.ts';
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
      gelieferteMenge: bestellposition.gelieferteMenge,
      haltbarkeitTage: artikel.haltbarkeitTage,
      einkaufspreisCent: artikel.einkaufspreisCent,
    })
    .from(bestellposition)
    .innerJoin(artikel, eq(artikel.id, bestellposition.artikelId))
    .where(
      inArray(
        bestellposition.bestellungId,
        kopf.map((k) => k.id),
      ),
    )
    .orderBy(asc(bestellposition.id));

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
  const vorhanden = await db.select().from(artikel).where(inArray(artikel.id, ids));
  if (vorhanden.length !== ids.length) throw new FachlicherFehler('Mindestens ein Artikel existiert nicht', 404);
  const ausgelistet = vorhanden.find((a) => !a.aktiv);
  if (ausgelistet) throw new FachlicherFehler(`„${ausgelistet.name}“ ist ausgelistet und kann nicht bestellt werden`);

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

export interface LieferPosition {
  artikelId: number;
  menge: number;
  mhd?: string | null;
}

/**
 * Bucht die Lieferung einer Bestellung ein und legt je Position eine Charge an.
 * `abweichungen` enthält Positionen, bei denen Menge oder MHD anders sind als erwartet. Für alle anderen
 * gilt: bestellte Menge, MHD = heute + übliche Haltbarkeit.
 */
export async function liefereBestellung(
  db: Db,
  id: number,
  abweichungen: LieferPosition[],
  heute: string,
  jetzt: Date,
) {
  return db.transaction(async (tx) => {
    await sperreOffeneBestellung(tx, id);
    const positionen = await tx
      .select({ position: bestellposition, artikel })
      .from(bestellposition)
      .innerJoin(artikel, eq(artikel.id, bestellposition.artikelId))
      .where(eq(bestellposition.bestellungId, id));

    const abweichung = new Map(abweichungen.map((a) => [a.artikelId, a]));
    for (const artikelId of abweichung.keys()) {
      if (!positionen.some((p) => p.artikel.id === artikelId)) {
        throw new FachlicherFehler('Die Lieferung enthält einen Artikel, der nicht bestellt war');
      }
    }

    let eingebucht = 0;
    for (const { position, artikel: a } of positionen) {
      const geliefert = abweichung.get(a.id);
      const menge = geliefert?.menge ?? position.menge;
      await tx.update(bestellposition).set({ gelieferteMenge: menge }).where(eq(bestellposition.id, position.id));
      if (menge === 0) continue; // nicht mitgekommen
      const mhd = geliefert?.mhd ?? (a.haltbarkeitTage === null ? null : plusTage(heute, a.haltbarkeitTage));
      await lagereEin(tx, a, { menge, mhd, grund: `Lieferung zu Bestellung #${id}` }, heute, jetzt);
      eingebucht++;
    }
    await tx.update(bestellung).set({ status: 'GELIEFERT', geliefertAm: jetzt }).where(eq(bestellung.id, id));
    return { id, eingebuchtePositionen: eingebucht };
  });
}
