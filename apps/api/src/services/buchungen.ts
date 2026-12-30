// Schreibende Vorgänge im Lager: Wareneingang, Verkauf, Rabatt, Abschrift.
// Jede Bestandsänderung erzeugt zusätzlich eine Lagerbewegung (Buchungsjournal).
import { and, asc, eq, gt, gte, lt, sql } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import type { Charge, NeuerArtikel } from '../db/schema.ts';
import { artikel, charge, lagerbewegung, rabattregel } from '../db/schema.ts';
import { planeEntnahme } from '../domain/fefo.ts';
import { type RegelEingabe, restTage } from '../domain/mhd.ts';
import { FachlicherFehler, nichtGefunden } from './fehler.ts';

async function holeArtikel(db: Db, id: number) {
  const [a] = await db.select().from(artikel).where(eq(artikel.id, id));
  if (!a) throw nichtGefunden('Artikel');
  return a;
}

export async function legeArtikelAn(db: Db, daten: Omit<NeuerArtikel, 'id'>) {
  const [vorhanden] = await db.select({ id: artikel.id }).from(artikel).where(eq(artikel.ean, daten.ean));
  if (vorhanden) throw new FachlicherFehler(`Ein Artikel mit EAN ${daten.ean} existiert bereits`, 409);
  const [neu] = await db.insert(artikel).values(daten).returning();
  return neu!;
}

export interface WareneingangEingabe {
  artikelId: number;
  menge: number;
  mhd?: string | null;
  grund?: string;
}

export async function bucheWareneingang(db: Db, e: WareneingangEingabe, heute: string, jetzt: Date) {
  const a = await holeArtikel(db, e.artikelId);
  const mhd = e.mhd ?? null;
  if (a.haltbarkeitTage !== null && mhd === null) {
    throw new FachlicherFehler(`Für „${a.name}“ ist ein MHD erforderlich`);
  }
  if (mhd !== null && restTage(mhd, heute) < 0) {
    throw new FachlicherFehler('Das MHD liegt in der Vergangenheit');
  }

  return db.transaction(async (tx) => {
    const [neueCharge] = await tx
      .insert(charge)
      .values({ artikelId: a.id, menge: e.menge, mhd, eingangsdatum: heute })
      .returning();
    await tx.insert(lagerbewegung).values({
      artikelId: a.id,
      chargeId: neueCharge!.id,
      typ: 'EINGANG',
      menge: e.menge,
      grund: e.grund ?? 'Wareneingang',
      zeitpunkt: jetzt,
    });
    return neueCharge!;
  });
}

/** Verkauf nach FEFO: bucht die Menge von den Chargen mit dem frühesten MHD ab. */
export async function bucheVerkauf(db: Db, e: { artikelId: number; menge: number }, heute: string, jetzt: Date) {
  const a = await holeArtikel(db, e.artikelId);

  return db.transaction(async (tx) => {
    const chargen = await tx
      .select()
      .from(charge)
      .where(and(eq(charge.artikelId, a.id), gt(charge.menge, 0)));
    const plan = planeEntnahme(chargen, e.menge, heute);
    if (!plan.ok) {
      throw new FachlicherFehler(`Nicht genug verkaufbare Ware: nur ${plan.verfuegbar} Stück verfügbar`, 409);
    }

    const ergebnis = [];
    for (const { chargeId, menge } of plan.entnahmen) {
      // Bedingtes Update: schützt vor negativem Bestand, falls parallel gebucht wird.
      const [aktualisiert] = await tx
        .update(charge)
        .set({ menge: sql`${charge.menge} - ${menge}` })
        .where(and(eq(charge.id, chargeId), gte(charge.menge, menge)))
        .returning();
      if (!aktualisiert)
        throw new FachlicherFehler('Bestand wurde zwischenzeitlich geändert – bitte erneut versuchen', 409);

      await tx.insert(lagerbewegung).values({
        artikelId: a.id,
        chargeId,
        typ: 'VERKAUF',
        menge,
        rabattProzent: aktualisiert.rabattProzent,
        zeitpunkt: jetzt,
      });
      ergebnis.push({ chargeId, menge, rabattProzent: aktualisiert.rabattProzent });
    }
    return ergebnis;
  });
}

export async function setzeRabatt(db: Db, chargeId: number, rabattProzent: number) {
  const [aktualisiert] = await db.update(charge).set({ rabattProzent }).where(eq(charge.id, chargeId)).returning();
  if (!aktualisiert) throw nichtGefunden('Charge');
  return aktualisiert;
}

/** Schreibt eine Charge ganz oder teilweise ab (z. B. MHD abgelaufen, beschädigt). */
export async function schreibeAb(db: Db, chargeId: number, e: { menge?: number; grund: string }, jetzt: Date) {
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(charge).where(eq(charge.id, chargeId)).for('update');
    if (!c) throw nichtGefunden('Charge');
    if (c.menge === 0) throw new FachlicherFehler('Diese Charge ist bereits leer', 409);
    const menge = e.menge ?? c.menge;
    if (menge > c.menge) throw new FachlicherFehler(`Abschriftmenge muss zwischen 1 und ${c.menge} liegen`);
    await bucheAbschrift(tx, c, menge, e.grund, jetzt);
    return { chargeId, menge };
  });
}

/** Schreibt alle abgelaufenen Chargen in einer Transaktion ab: entweder alle oder keine. */
export async function schreibeAbgelaufeneAb(db: Db, heute: string, jetzt: Date) {
  return db.transaction(async (tx) => {
    const abgelaufen = await tx
      .select()
      .from(charge)
      .where(and(gt(charge.menge, 0), lt(charge.mhd, heute)))
      .orderBy(asc(charge.id))
      .for('update');
    for (const c of abgelaufen) await bucheAbschrift(tx, c, c.menge, 'MHD abgelaufen', jetzt);
    return { anzahlChargen: abgelaufen.length, menge: abgelaufen.reduce((s, c) => s + c.menge, 0) };
  });
}

/** Verringert eine (gesperrte) Charge und schreibt die Abschrift ins Journal. */
async function bucheAbschrift(tx: Db, c: Charge, menge: number, grund: string, jetzt: Date) {
  await tx
    .update(charge)
    .set({ menge: c.menge - menge })
    .where(eq(charge.id, c.id));
  await tx
    .insert(lagerbewegung)
    .values({ artikelId: c.artikelId, chargeId: c.id, typ: 'ABSCHRIFT', menge, grund, zeitpunkt: jetzt });
}

export async function ersetzeRabattregeln(db: Db, regeln: RegelEingabe[]) {
  const grenzen = new Set(regeln.map((r) => r.maxRestTage));
  if (grenzen.size !== regeln.length) throw new FachlicherFehler('Jede Tagesgrenze darf nur einmal vorkommen');
  await db.transaction(async (tx) => {
    await tx.delete(rabattregel);
    if (regeln.length > 0) await tx.insert(rabattregel).values(regeln);
  });
}
