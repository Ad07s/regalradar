// Betriebswirtschaftliche Auswertung eines Zeitraums, mit Vergleich zum Zeitraum davor.
import { and, desc, eq, min, sql } from 'drizzle-orm';
import type { Db } from '../db/migration.ts';
import { artikel, lagerbewegung } from '../db/schema.ts';
import { abcAnalyse } from '../domain/abc.ts';
import { isoDatum, plusTage } from '../domain/datum.ts';
import { imZeitraum, letzteTage, type Summen, summenGesamt, summenJeArtikel, summenJeTag } from './umsatz.ts';

function mitRohertrag<T extends Pick<Summen, 'umsatzCent' | 'wareneinsatzCent' | 'abschriftCent'>>(s: T) {
  const rohertragCent = s.umsatzCent - s.wareneinsatzCent - s.abschriftCent;
  return { ...s, rohertragCent };
}

export async function ladeAuswertung(db: Db, heute: string, tage: number) {
  const zeitraum = letzteTage(heute, tage);
  const davor = letzteTage(plusTage(zeitraum.von, -1), tage);

  const [gesamt, gesamtDavor, verlauf, jeArtikel, sortiment, abschriftGruende, [erste]] = await Promise.all([
    summenGesamt(db, zeitraum),
    summenGesamt(db, davor),
    summenJeTag(db, zeitraum),
    summenJeArtikel(db, zeitraum),
    db.select({ id: artikel.id, name: artikel.name, kategorie: artikel.kategorie }).from(artikel),
    ladeAbschriftGruende(db, zeitraum),
    db.select({ zeitpunkt: min(lagerbewegung.zeitpunkt) }).from(lagerbewegung),
  ]);

  // Nur vergleichen, wenn der Zeitraum davor vollständig erfasst ist – sonst sähe jedes Wachstum riesig aus.
  const istVergleichbar = erste?.zeitpunkt != null && isoDatum(erste.zeitpunkt) <= davor.von;

  const klassen = abcAnalyse([...jeArtikel].map(([artikelId, s]) => ({ artikelId, umsatzCent: s.umsatzCent })));
  const artikelliste = sortiment
    .flatMap((a) => {
      const s = jeArtikel.get(a.id);
      return s ? { ...a, ...mitRohertrag(s), abc: klassen.get(a.id)! } : [];
    })
    .sort((x, y) => y.umsatzCent - x.umsatzCent);

  const kategorien = [...Map.groupBy(artikelliste, (a) => a.kategorie)]
    .map(([kategorie, liste]) => ({
      kategorie,
      umsatzCent: summe(liste, 'umsatzCent'),
      rohertragCent: summe(liste, 'rohertragCent'),
      abschriftCent: summe(liste, 'abschriftCent'),
    }))
    .sort((x, y) => y.umsatzCent - x.umsatzCent);

  return {
    zeitraum,
    gesamt: mitRohertrag(gesamt),
    davor: istVergleichbar ? mitRohertrag(gesamtDavor) : null,
    verlauf: verlauf.map((tag) => {
      const { datum, umsatzCent, rohertragCent } = mitRohertrag(tag);
      return { datum, umsatzCent, rohertragCent };
    }),
    kategorien,
    artikel: artikelliste.map(({ id, name, abc, verkauft, umsatzCent, rohertragCent }) => ({
      id,
      name,
      abc,
      verkauft,
      umsatzCent,
      rohertragCent,
    })),
    abschriftGruende,
  };
}

async function ladeAbschriftGruende(db: Db, zeitraum: Parameters<typeof imZeitraum>[0]) {
  const b = lagerbewegung;
  const wertCent = sql<number>`sum(${b.menge} * ${b.einkaufspreisCent})::int`;
  return db
    .select({
      grund: sql<string>`coalesce(${b.grund}, 'Ohne Angabe')`,
      menge: sql<number>`sum(${b.menge})::int`,
      wertCent,
    })
    .from(b)
    .where(and(eq(b.typ, 'ABSCHRIFT'), imZeitraum(zeitraum)))
    .groupBy(b.grund)
    .orderBy(desc(wertCent));
}

function summe<K extends string>(liste: Record<K, number>[], feld: K): number {
  return liste.reduce((s, eintrag) => s + eintrag[feld], 0);
}
