// Lesende Auswertungen über den Bestand. Lädt die Rohdaten mit wenigen Abfragen
// und rechnet dann mit den reinen Funktionen aus src/domain.
import { asc, desc, eq, gt, sql } from 'drizzle-orm';
import type { Db } from '../db/migration.ts';
import type { Artikel, Charge } from '../db/schema.ts';
import { artikel, bestellposition, bestellung, charge, lagerbewegung, rabattregel } from '../db/schema.ts';
import { type AbcKlasse, abcAnalyse } from '../domain/abc.ts';
import {
  BETRACHTUNGSZEITRAUM_TAGE,
  beobachtungstage,
  berechneDisposition,
  tagesverbrauch,
} from '../domain/disposition.ts';
import { fefoReihenfolge } from '../domain/fefo.ts';
import {
  dringendsterStatus,
  mhdStatus,
  preisNachRabatt,
  type RegelEingabe,
  rabattVorschlag,
  restTage,
} from '../domain/mhd.ts';
import { prognostiziereRest } from '../domain/prognose.ts';
import { nichtGefunden } from './fehler.ts';
import { KEINE_BEWEGUNG, letzteTage, type Summen, summenJeArtikel, summenJeTag } from './umsatz.ts';

/** Ein Artikel mit allem, was die Auswertungen brauchen. */
interface Lagerposten {
  artikel: Artikel;
  /** nur Chargen mit Bestand, in Verkaufsreihenfolge */
  chargen: Charge[];
  verkauf: Summen;
  tagesverbrauch: number;
  offeneMenge: number;
  abc: AbcKlasse;
}

export async function ladeRegeln(db: Db): Promise<RegelEingabe[]> {
  return db
    .select({ maxRestTage: rabattregel.maxRestTage, rabattProzent: rabattregel.rabattProzent })
    .from(rabattregel)
    .orderBy(asc(rabattregel.maxRestTage));
}

async function ladeOffeneMengen(db: Db): Promise<Map<number, number>> {
  const zeilen = await db
    .select({ artikelId: bestellposition.artikelId, menge: sql<number>`sum(${bestellposition.menge})::int` })
    .from(bestellposition)
    .innerJoin(bestellung, eq(bestellung.id, bestellposition.bestellungId))
    .where(eq(bestellung.status, 'OFFEN'))
    .groupBy(bestellposition.artikelId);
  return new Map(zeilen.map((z) => [z.artikelId, z.menge]));
}

export async function ladeLager(db: Db, heute: string): Promise<Lagerposten[]> {
  const [alleArtikel, alleChargen, verkaeufe, offen] = await Promise.all([
    db.select().from(artikel).orderBy(asc(artikel.name)),
    db.select().from(charge).where(gt(charge.menge, 0)),
    summenJeArtikel(db, letzteTage(heute, BETRACHTUNGSZEITRAUM_TAGE)),
    ladeOffeneMengen(db),
  ]);
  const chargen = Map.groupBy(alleChargen, (c) => c.artikelId);
  const verkauf = (id: number) => verkaeufe.get(id) ?? KEINE_BEWEGUNG;
  const abc = abcAnalyse(alleArtikel.map((a) => ({ artikelId: a.id, umsatzCent: verkauf(a.id).umsatzCent })));

  return alleArtikel.map((a) => ({
    artikel: a,
    chargen: fefoReihenfolge(chargen.get(a.id) ?? []),
    verkauf: verkauf(a.id),
    tagesverbrauch: tagesverbrauch(verkauf(a.id).verkauft, beobachtungstage(a.angelegtAm, heute)),
    offeneMenge: offen.get(a.id) ?? 0,
    abc: abc.get(a.id)!,
  }));
}

const summeMenge = (chargen: { menge: number }[]) => chargen.reduce((s, c) => s + c.menge, 0);

export function erstelleUebersicht(posten: Lagerposten, heute: string) {
  const { artikel: a, chargen, verkauf, offeneMenge, abc } = posten;
  const bestand = summeMenge(chargen);
  const davonAbgelaufen = summeMenge(chargen.filter((c) => mhdStatus(c.mhd, heute) === 'abgelaufen'));
  return {
    ...a,
    bestand,
    davonAbgelaufen,
    bestandswertCent: bestand * a.einkaufspreisCent,
    verkauft30: verkauf.verkauft,
    umsatz30Cent: verkauf.umsatzCent,
    tagesverbrauch: Math.round(posten.tagesverbrauch * 100) / 100,
    abc,
    naechstesMhd: chargen[0]?.mhd ?? null,
    mhdStatus: dringendsterStatus(chargen.map((c) => mhdStatus(c.mhd, heute))),
    offeneMenge,
    disposition: berechneDisposition({
      ...a,
      tagesverbrauch: posten.tagesverbrauch,
      bestand: bestand - davonAbgelaufen,
      offeneMenge,
    }),
  };
}

export async function ladeUebersicht(db: Db, heute: string) {
  return (await ladeLager(db, heute)).map((posten) => erstelleUebersicht(posten, heute));
}

/** Eine Charge mit MHD-Status, Prognose und Rabattvorschlag. */
function bewerteChargen(posten: Lagerposten, regeln: RegelEingabe[], heute: string) {
  const prognose = prognostiziereRest(posten.chargen, posten.tagesverbrauch, heute);
  return posten.chargen.map((c) => {
    const prognoseRest = prognose.get(c.id)!;
    return {
      ...c,
      restTage: c.mhd === null ? null : restTage(c.mhd, heute),
      status: mhdStatus(c.mhd, heute),
      prognoseRest,
      // Was sich rechtzeitig verkauft, braucht keinen Rabatt.
      rabattVorschlag: prognoseRest > 0 ? rabattVorschlag(c.mhd, heute, regeln) : 0,
    };
  });
}

export async function ladeArtikelDetail(db: Db, id: number, heute: string) {
  const posten = (await ladeLager(db, heute)).find((p) => p.artikel.id === id);
  if (!posten) throw nichtGefunden('Artikel');

  const [bewegungen, verlauf, regeln] = await Promise.all([
    db
      .select()
      .from(lagerbewegung)
      .where(eq(lagerbewegung.artikelId, id))
      .orderBy(desc(lagerbewegung.zeitpunkt), desc(lagerbewegung.id))
      .limit(50),
    summenJeTag(db, letzteTage(heute, BETRACHTUNGSZEITRAUM_TAGE), id),
    ladeRegeln(db),
  ]);

  return {
    artikel: erstelleUebersicht(posten, heute),
    chargen: bewerteChargen(posten, regeln, heute),
    bewegungen: bewegungen.map((b) => ({ ...b, zeitpunkt: b.zeitpunkt.toISOString() })),
    verlauf: verlauf.map(({ datum, verkauft }) => ({ datum, verkauft })),
  };
}

/**
 * Alle Chargen, deren MHD in höchstens `maxTage` Tagen erreicht ist, dringendste zuerst.
 * Dazu alles, was schon reduziert ist oder reduziert werden sollte, auch wenn eine Rabattregel früher greift.
 */
export function erstelleMhdListe(lager: Lagerposten[], regeln: RegelEingabe[], heute: string, maxTage: number) {
  return lager
    .flatMap((posten) =>
      bewerteChargen(posten, regeln, heute).flatMap(({ id, mhd, restTage, menge, rabattProzent, ...c }) => {
        if (mhd === null || restTage === null) return [];
        if (restTage > maxTage && rabattProzent === 0 && c.rabattVorschlag === 0) return [];
        const { artikel: a } = posten;
        return {
          chargeId: id,
          artikelId: a.id,
          artikelName: a.name,
          ean: a.ean,
          kategorie: a.kategorie,
          menge,
          mhd,
          restTage,
          status: c.status,
          prognoseRest: c.prognoseRest,
          rabattProzent,
          rabattVorschlag: c.rabattVorschlag,
          verkaufspreisCent: a.verkaufspreisCent,
          preisNachRabattCent: preisNachRabatt(a.verkaufspreisCent, rabattProzent),
          warenwertCent: menge * a.einkaufspreisCent,
          risikoCent: c.prognoseRest * a.einkaufspreisCent,
        };
      }),
    )
    .sort((x, y) => x.restTage - y.restTage || x.artikelName.localeCompare(y.artikelName, 'de'));
}

export async function ladeMhdListe(db: Db, heute: string, maxTage: number) {
  const [lager, regeln] = await Promise.all([ladeLager(db, heute), ladeRegeln(db)]);
  return erstelleMhdListe(lager, regeln, heute, maxTage);
}
