// Verkäufe und Abschriften aus dem Bewegungsjournal, direkt in SQL zusammengefasst.
// Gerechnet wird mit den Preisen zum Buchungszeitpunkt, nicht mit den heutigen.
import { and, eq, gte, lt, ne, type SQL, sql } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { lagerbewegung as b } from '../db/schema.ts';
import { plusTage, tagesbeginn, ZEITZONE } from '../domain/datum.ts';

/** Kalendertage `von` bis `bis`, beide eingeschlossen. */
export interface Zeitraum {
  von: string;
  bis: string;
}

/** Zeitraum von `tage` Kalendertagen, der heute endet (heute zählt mit). */
export function letzteTage(heute: string, tage: number): Zeitraum {
  return { von: plusTage(heute, 1 - tage), bis: heute };
}

export function tageListe({ von, bis }: Zeitraum): string[] {
  const tage = [von];
  while (tage.at(-1)! < bis) tage.push(plusTage(tage.at(-1)!, 1));
  return tage;
}

export const imZeitraum = ({ von, bis }: Zeitraum) =>
  and(gte(b.zeitpunkt, tagesbeginn(von)), lt(b.zeitpunkt, tagesbeginn(plusTage(bis, 1))));

const summe = (ausdruck: SQL, bedingung: SQL) =>
  sql<number>`coalesce(sum(${ausdruck}) filter (where ${bedingung}), 0)::int`;

const istVerkauf = sql`${b.typ} = 'VERKAUF'`;
const istAbschrift = sql`${b.typ} = 'ABSCHRIFT'`;
const wareneinsatz = sql`${b.menge} * ${b.einkaufspreisCent}`;

/** Spalten, die in allen Auswertungen gleich berechnet werden (docs/fachlogik.md §8). */
export const summen = {
  verkauft: summe(sql`${b.menge}`, istVerkauf),
  umsatzCent: summe(sql`${b.menge} * ${b.erloesCent}`, istVerkauf),
  wareneinsatzCent: summe(wareneinsatz, istVerkauf),
  /** Einkaufswert der Ware, die mit MHD-Rabatt noch verkauft wurde */
  gerettetCent: summe(wareneinsatz, sql`${istVerkauf} and ${b.rabattProzent} > 0`),
  abgeschrieben: summe(sql`${b.menge}`, istAbschrift),
  abschriftCent: summe(wareneinsatz, istAbschrift),
};

export type Summen = { [K in keyof typeof summen]: number };

export async function summenGesamt(db: Db, zeitraum: Zeitraum): Promise<Summen> {
  const [zeile] = await db
    .select(summen)
    .from(b)
    .where(and(imZeitraum(zeitraum), ne(b.typ, 'EINGANG')));
  return zeile!;
}

export async function summenJeArtikel(db: Db, zeitraum: Zeitraum): Promise<Map<number, Summen>> {
  const zeilen = await db
    .select({ artikelId: b.artikelId, ...summen })
    .from(b)
    .where(and(imZeitraum(zeitraum), ne(b.typ, 'EINGANG')))
    .groupBy(b.artikelId);
  return new Map(zeilen.map(({ artikelId, ...rest }) => [artikelId, rest]));
}

/** Summen je Kalendertag (deutscher Zeit); Tage ohne Buchung sind mit 0 enthalten. */
export async function summenJeTag(db: Db, zeitraum: Zeitraum, artikelId?: number) {
  const tag = sql<string>`to_char(${b.zeitpunkt} at time zone ${sql.raw(`'${ZEITZONE}'`)}, 'YYYY-MM-DD')`;
  const zeilen = await db
    .select({ datum: tag, ...summen })
    .from(b)
    .where(
      and(imZeitraum(zeitraum), ne(b.typ, 'EINGANG'), artikelId === undefined ? undefined : eq(b.artikelId, artikelId)),
    )
    .groupBy(tag);
  const nachTag = new Map(zeilen.map((z) => [z.datum, z]));
  return tageListe(zeitraum).map((datum) => nachTag.get(datum) ?? { datum, ...KEINE_BEWEGUNG });
}

export const KEINE_BEWEGUNG: Summen = {
  verkauft: 0,
  umsatzCent: 0,
  wareneinsatzCent: 0,
  gerettetCent: 0,
  abgeschrieben: 0,
  abschriftCent: 0,
};
