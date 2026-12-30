// Schreibende Vorgänge im Lager: Wareneingang, Verkauf, Rabatt, Abschrift.
// Jede Bestandsänderung erzeugt zusätzlich eine Lagerbewegung (Buchungsjournal).
import { and, asc, eq, gt, lt, sql } from 'drizzle-orm';
import type { Db } from '../db/migration.ts';
import type { Artikel, Charge } from '../db/schema.ts';
import { artikel, charge, lagerbewegung, rabattregel } from '../db/schema.ts';
import { planeEntnahme } from '../domain/fefo.ts';
import { preisNachRabatt, type RegelEingabe, restTage } from '../domain/mhd.ts';
import { ladeMhdListe } from './bestand.ts';
import { FachlicherFehler, istDoppelt, nichtGefunden } from './fehler.ts';

/** Rabattregeln dürfen höchstens so viele Tage vor dem MHD greifen. */
export const MAX_VORSCHAU_TAGE = 30;

async function holeArtikel(db: Db, id: number) {
  const [a] = await db.select().from(artikel).where(eq(artikel.id, id));
  if (!a) throw nichtGefunden('Artikel');
  return a;
}

/** Alles, was man an einem Artikel eingeben kann. */
export type Artikeldaten = Omit<Artikel, 'id' | 'aktiv' | 'angelegtAm'>;

export async function legeArtikelAn(db: Db, daten: Artikeldaten, heute: string) {
  const [neu] = await mitEindeutigerEan(
    daten.ean,
    db
      .insert(artikel)
      .values({ ...daten, angelegtAm: heute })
      .returning(),
  );
  return neu!;
}

export async function aendereArtikel(db: Db, id: number, daten: Artikeldaten & { aktiv: boolean }) {
  const [geaendert] = await mitEindeutigerEan(
    daten.ean,
    db.update(artikel).set(daten).where(eq(artikel.id, id)).returning(),
  );
  if (!geaendert) throw nichtGefunden('Artikel');
  return geaendert;
}

async function mitEindeutigerEan<T>(ean: string, abfrage: PromiseLike<T>): Promise<T> {
  try {
    return await abfrage;
  } catch (fehler) {
    if (istDoppelt(fehler)) throw new FachlicherFehler(`Ein Artikel mit EAN ${ean} existiert bereits`, 409);
    throw fehler;
  }
}

export async function bucheWareneingang(
  db: Db,
  e: { artikelId: number; menge: number; mhd?: string | null },
  heute: string,
  jetzt: Date,
) {
  return db.transaction(async (tx) => {
    const a = await holeArtikel(tx, e.artikelId);
    return lagereEin(tx, a, { menge: e.menge, mhd: e.mhd ?? null, grund: 'Wareneingang' }, heute, jetzt);
  });
}

/** Legt eine Charge an und schreibt den Eingang ins Journal. Muss in einer Transaktion laufen. */
export async function lagereEin(
  tx: Db,
  a: Artikel,
  { menge, mhd, grund }: { menge: number; mhd: string | null; grund: string },
  heute: string,
  jetzt: Date,
) {
  if (a.haltbarkeitTage !== null && mhd === null) {
    throw new FachlicherFehler(`Für „${a.name}“ ist ein MHD erforderlich`);
  }
  if (mhd !== null && restTage(mhd, heute) < 0) {
    throw new FachlicherFehler(`Das MHD von „${a.name}“ liegt in der Vergangenheit`);
  }
  const [neu] = await tx.insert(charge).values({ artikelId: a.id, menge, mhd, eingangsdatum: heute }).returning();
  await tx.insert(lagerbewegung).values({
    artikelId: a.id,
    chargeId: neu!.id,
    typ: 'EINGANG',
    menge,
    einkaufspreisCent: a.einkaufspreisCent,
    grund,
    zeitpunkt: jetzt,
  });
  return neu!;
}

/** Verkauf nach FEFO: bucht die Menge von den Chargen mit dem frühesten MHD ab. */
export async function bucheVerkauf(db: Db, e: { artikelId: number; menge: number }, heute: string, jetzt: Date) {
  const a = await holeArtikel(db, e.artikelId);

  return db.transaction(async (tx) => {
    // Chargen sperren: Parallele Verkäufe desselben Artikels warten und rechnen dann mit dem neuen Bestand.
    const chargen = await tx
      .select()
      .from(charge)
      .where(and(eq(charge.artikelId, a.id), gt(charge.menge, 0)))
      .orderBy(asc(charge.id))
      .for('update');
    const plan = planeEntnahme(chargen, e.menge, heute);
    if (!plan.ok) {
      throw new FachlicherFehler(`Nicht genug verkaufbare Ware: nur ${plan.verfuegbar} Stück verfügbar`, 409);
    }

    const ergebnis = [];
    for (const { chargeId, menge } of plan.entnahmen) {
      const { rabattProzent } = chargen.find((c) => c.id === chargeId)!;
      await tx
        .update(charge)
        .set({ menge: sql`${charge.menge} - ${menge}` })
        .where(eq(charge.id, chargeId));
      await tx.insert(lagerbewegung).values({
        artikelId: a.id,
        chargeId,
        typ: 'VERKAUF',
        menge,
        rabattProzent,
        einkaufspreisCent: a.einkaufspreisCent,
        erloesCent: preisNachRabatt(a.verkaufspreisCent, rabattProzent),
        zeitpunkt: jetzt,
      });
      ergebnis.push({ chargeId, menge, rabattProzent });
    }
    return ergebnis;
  });
}

export async function setzeRabatt(db: Db, chargeId: number, rabattProzent: number, heute: string) {
  const [c] = await db.select().from(charge).where(eq(charge.id, chargeId));
  if (!c) throw nichtGefunden('Charge');
  if (c.mhd !== null && restTage(c.mhd, heute) < 0) {
    throw new FachlicherFehler('Abgelaufene Ware darf nicht mehr verkauft werden – bitte abschreiben', 409);
  }
  const [aktualisiert] = await db.update(charge).set({ rabattProzent }).where(eq(charge.id, chargeId)).returning();
  return aktualisiert!;
}

/** Übernimmt alle Rabattvorschläge, die höher sind als der aktuelle Rabatt. */
export async function uebernehmeRabattvorschlaege(db: Db, heute: string) {
  return db.transaction(async (tx) => {
    const offen = (await ladeMhdListe(tx, heute, MAX_VORSCHAU_TAGE)).filter((m) => m.rabattVorschlag > m.rabattProzent);
    for (const m of offen) {
      await tx.update(charge).set({ rabattProzent: m.rabattVorschlag }).where(eq(charge.id, m.chargeId));
    }
    return { anzahl: offen.length };
  });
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
  const { einkaufspreisCent } = await holeArtikel(tx, c.artikelId);
  await tx
    .update(charge)
    .set({ menge: c.menge - menge })
    .where(eq(charge.id, c.id));
  await tx.insert(lagerbewegung).values({
    artikelId: c.artikelId,
    chargeId: c.id,
    typ: 'ABSCHRIFT',
    menge,
    einkaufspreisCent,
    grund,
    zeitpunkt: jetzt,
  });
}

export async function ersetzeRabattregeln(db: Db, regeln: RegelEingabe[]) {
  const grenzen = new Set(regeln.map((r) => r.maxRestTage));
  if (grenzen.size !== regeln.length) throw new FachlicherFehler('Jede Tagesgrenze darf nur einmal vorkommen');
  await db.transaction(async (tx) => {
    await tx.delete(rabattregel);
    if (regeln.length > 0) await tx.insert(rabattregel).values(regeln);
  });
}
