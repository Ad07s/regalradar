// Lesende Auswertungen über den Bestand. Lädt die Rohdaten mit wenigen Abfragen
// und rechnet dann mit den reinen Funktionen aus src/domain.
import { and, asc, desc, eq, gt, gte, sql } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import type { Artikel, Charge } from '../db/schema.ts';
import { artikel, bestellposition, bestellung, charge, lagerbewegung, rabattregel } from '../db/schema.ts';
import { type AbcKlasse, abcAnalyse } from '../domain/abc.ts';
import { isoDatum, plusTage } from '../domain/datum.ts';
import {
  BETRACHTUNGSZEITRAUM_TAGE,
  berechneDisposition,
  type Disposition,
  tagesverbrauch,
} from '../domain/disposition.ts';
import { fefoReihenfolge } from '../domain/fefo.ts';
import {
  dringendsterStatus,
  type MhdStatus,
  mhdStatus,
  preisNachRabatt,
  type RegelEingabe,
  rabattVorschlag,
  restTage,
} from '../domain/mhd.ts';
import { nichtGefunden } from './fehler.ts';

export interface ArtikelUebersicht {
  id: number;
  ean: string;
  name: string;
  kategorie: string;
  einkaufspreisCent: number;
  verkaufspreisCent: number;
  haltbarkeitTage: number | null;
  lieferzeitTage: number;
  sicherheitsbestand: number;
  bestand: number;
  davonAbgelaufen: number;
  bestandswertCent: number;
  verkauft30: number;
  umsatz30Cent: number;
  tagesverbrauch: number;
  abc: AbcKlasse;
  naechstesMhd: string | null;
  mhdStatus: MhdStatus;
  offeneMenge: number;
  disposition: Disposition;
}

export async function ladeRegeln(db: Db): Promise<RegelEingabe[]> {
  return db
    .select({ maxRestTage: rabattregel.maxRestTage, rabattProzent: rabattregel.rabattProzent })
    .from(rabattregel)
    .orderBy(asc(rabattregel.maxRestTage));
}

/** Beginn des Betrachtungszeitraums (lokale Mitternacht vor 30 Tagen). */
export function zeitraumBeginn(heute: string, tage = BETRACHTUNGSZEITRAUM_TAGE): Date {
  return new Date(`${plusTage(heute, -tage)}T00:00:00`);
}

async function ladeOffeneMengen(db: Db): Promise<Map<number, number>> {
  const zeilen = await db
    .select({ artikelId: bestellposition.artikelId, menge: sql<number>`sum(${bestellposition.menge})::int` })
    .from(bestellposition)
    .innerJoin(bestellung, eq(bestellung.id, bestellposition.bestellungId))
    .where(eq(bestellung.status, 'OFFEN'))
    .groupBy(bestellposition.artikelId);
  return new Map(zeilen.map((z) => [z.artikelId, Number(z.menge)]));
}

function berechneUebersicht(
  a: Artikel,
  chargen: Charge[],
  verkaeufe: { menge: number; rabattProzent: number }[],
  offeneMenge: number,
  heute: string,
  abc: AbcKlasse,
): ArtikelUebersicht {
  const bestand = chargen.reduce((s, c) => s + c.menge, 0);
  const davonAbgelaufen = chargen
    .filter((c) => c.mhd !== null && restTage(c.mhd, heute) < 0)
    .reduce((s, c) => s + c.menge, 0);
  const verkauft30 = verkaeufe.reduce((s, v) => s + v.menge, 0);
  const umsatz30Cent = verkaeufe.reduce(
    (s, v) => s + v.menge * preisNachRabatt(a.verkaufspreisCent, v.rabattProzent),
    0,
  );
  const tv = tagesverbrauch(verkauft30);
  const mhds = chargen
    .map((c) => c.mhd)
    .filter((m): m is string => m !== null)
    .sort();

  return {
    id: a.id,
    ean: a.ean,
    name: a.name,
    kategorie: a.kategorie,
    einkaufspreisCent: a.einkaufspreisCent,
    verkaufspreisCent: a.verkaufspreisCent,
    haltbarkeitTage: a.haltbarkeitTage,
    lieferzeitTage: a.lieferzeitTage,
    sicherheitsbestand: a.sicherheitsbestand,
    bestand,
    davonAbgelaufen,
    bestandswertCent: bestand * a.einkaufspreisCent,
    verkauft30,
    umsatz30Cent,
    tagesverbrauch: Math.round(tv * 100) / 100,
    abc,
    naechstesMhd: mhds[0] ?? null,
    mhdStatus: dringendsterStatus(chargen.map((c) => mhdStatus(c.mhd, heute))),
    offeneMenge,
    disposition: berechneDisposition({
      tagesverbrauch: tv,
      lieferzeitTage: a.lieferzeitTage,
      sicherheitsbestand: a.sicherheitsbestand,
      haltbarkeitTage: a.haltbarkeitTage,
      bestand: bestand - davonAbgelaufen,
      offeneMenge,
    }),
  };
}

export async function ladeUebersicht(db: Db, heute: string): Promise<ArtikelUebersicht[]> {
  const [alleArtikel, alleChargen, verkaeufe, offen] = await Promise.all([
    db.select().from(artikel).orderBy(asc(artikel.name)),
    db.select().from(charge).where(gt(charge.menge, 0)),
    db
      .select({
        artikelId: lagerbewegung.artikelId,
        menge: lagerbewegung.menge,
        rabattProzent: lagerbewegung.rabattProzent,
      })
      .from(lagerbewegung)
      .where(and(eq(lagerbewegung.typ, 'VERKAUF'), gte(lagerbewegung.zeitpunkt, zeitraumBeginn(heute)))),
    ladeOffeneMengen(db),
  ]);

  const chargenJeArtikel = gruppiere(alleChargen, (c) => c.artikelId);
  const verkaeufeJeArtikel = gruppiere(verkaeufe, (v) => v.artikelId);

  const preis = new Map(alleArtikel.map((a) => [a.id, a.verkaufspreisCent]));
  const klassen = abcAnalyse(
    alleArtikel.map((a) => ({
      artikelId: a.id,
      umsatzCent: (verkaeufeJeArtikel.get(a.id) ?? []).reduce(
        (s, v) => s + v.menge * preisNachRabatt(preis.get(a.id) ?? 0, v.rabattProzent),
        0,
      ),
    })),
  );

  return alleArtikel.map((a) =>
    berechneUebersicht(
      a,
      chargenJeArtikel.get(a.id) ?? [],
      verkaeufeJeArtikel.get(a.id) ?? [],
      offen.get(a.id) ?? 0,
      heute,
      klassen.get(a.id) ?? 'C',
    ),
  );
}

export async function ladeArtikelDetail(db: Db, id: number, heute: string) {
  const uebersicht = (await ladeUebersicht(db, heute)).find((u) => u.id === id);
  if (!uebersicht) throw nichtGefunden('Artikel');

  const [chargen, bewegungen, verkaeufe, regeln] = await Promise.all([
    db
      .select()
      .from(charge)
      .where(and(eq(charge.artikelId, id), gt(charge.menge, 0))),
    db
      .select()
      .from(lagerbewegung)
      .where(eq(lagerbewegung.artikelId, id))
      .orderBy(desc(lagerbewegung.zeitpunkt), desc(lagerbewegung.id))
      .limit(50),
    db
      .select({ menge: lagerbewegung.menge, zeitpunkt: lagerbewegung.zeitpunkt })
      .from(lagerbewegung)
      .where(
        and(
          eq(lagerbewegung.artikelId, id),
          eq(lagerbewegung.typ, 'VERKAUF'),
          gte(lagerbewegung.zeitpunkt, zeitraumBeginn(heute, BETRACHTUNGSZEITRAUM_TAGE - 1)),
        ),
      ),
    ladeRegeln(db),
  ]);

  const proTag = new Map<string, number>();
  for (const v of verkaeufe) {
    const tag = isoDatum(v.zeitpunkt);
    proTag.set(tag, (proTag.get(tag) ?? 0) + v.menge);
  }

  return {
    artikel: uebersicht,
    chargen: fefoReihenfolge(chargen).map((c) => ({
      ...c,
      restTage: c.mhd === null ? null : restTage(c.mhd, heute),
      status: mhdStatus(c.mhd, heute),
      rabattVorschlag: rabattVorschlag(c.mhd, heute, regeln),
    })),
    bewegungen: bewegungen.map((b) => ({ ...b, zeitpunkt: b.zeitpunkt.toISOString() })),
    verlauf: tageListe(heute, BETRACHTUNGSZEITRAUM_TAGE).map((datum) => ({ datum, verkauft: proTag.get(datum) ?? 0 })),
  };
}

export interface MhdEintrag {
  chargeId: number;
  artikelId: number;
  artikelName: string;
  kategorie: string;
  menge: number;
  mhd: string;
  restTage: number;
  status: MhdStatus;
  rabattProzent: number;
  rabattVorschlag: number;
  verkaufspreisCent: number;
  preisNachRabattCent: number;
  warenwertCent: number;
}

/** Alle Chargen mit MHD, die innerhalb von `maxTage` ablaufen (oder schon abgelaufen sind). */
export async function ladeMhdListe(db: Db, heute: string, maxTage: number): Promise<MhdEintrag[]> {
  const [zeilen, regeln] = await Promise.all([
    db
      .select({ c: charge, a: artikel })
      .from(charge)
      .innerJoin(artikel, eq(artikel.id, charge.artikelId))
      .where(
        and(gt(charge.menge, 0), sql`${charge.mhd} IS NOT NULL`, sql`${charge.mhd} <= ${plusTage(heute, maxTage)}`),
      ),
    ladeRegeln(db),
  ]);

  return zeilen
    .map(({ c, a }) => {
      const mhd = c.mhd as string;
      return {
        chargeId: c.id,
        artikelId: a.id,
        artikelName: a.name,
        kategorie: a.kategorie,
        menge: c.menge,
        mhd,
        restTage: restTage(mhd, heute),
        status: mhdStatus(mhd, heute),
        rabattProzent: c.rabattProzent,
        rabattVorschlag: rabattVorschlag(mhd, heute, regeln),
        verkaufspreisCent: a.verkaufspreisCent,
        preisNachRabattCent: preisNachRabatt(a.verkaufspreisCent, c.rabattProzent),
        warenwertCent: c.menge * a.einkaufspreisCent,
      };
    })
    .sort((x, y) => x.restTage - y.restTage || x.artikelName.localeCompare(y.artikelName, 'de'));
}

export function tageListe(heute: string, anzahl: number): string[] {
  return Array.from({ length: anzahl }, (_, i) => plusTage(heute, i - anzahl + 1));
}

export function gruppiere<T, K>(liste: T[], schluessel: (t: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const el of liste) {
    const k = schluessel(el);
    const gruppe = map.get(k);
    if (gruppe) gruppe.push(el);
    else map.set(k, [el]);
  }
  return map;
}
