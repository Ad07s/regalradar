// Kennzahlen für das Dashboard. Siehe docs/fachlogik.md §8.
import { eq, gte, sql } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { artikel, bestellung, lagerbewegung } from '../db/schema.ts';
import type { AbcKlasse } from '../domain/abc.ts';
import { isoDatum } from '../domain/datum.ts';
import { BETRACHTUNGSZEITRAUM_TAGE } from '../domain/disposition.ts';
import { preisNachRabatt } from '../domain/mhd.ts';
import { ladeMhdListe, ladeUebersicht, tageListe, zeitraumBeginn } from './bestand.ts';

export async function ladeDashboard(db: Db, heute: string) {
  const tage = BETRACHTUNGSZEITRAUM_TAGE;
  const [uebersicht, mhdListe, bewegungen, preise, offene] = await Promise.all([
    ladeUebersicht(db, heute),
    ladeMhdListe(db, heute, 5),
    db
      .select({
        artikelId: lagerbewegung.artikelId,
        typ: lagerbewegung.typ,
        menge: lagerbewegung.menge,
        rabattProzent: lagerbewegung.rabattProzent,
        zeitpunkt: lagerbewegung.zeitpunkt,
      })
      .from(lagerbewegung)
      .where(gte(lagerbewegung.zeitpunkt, zeitraumBeginn(heute, tage - 1))),
    db.select({ id: artikel.id, ek: artikel.einkaufspreisCent, vk: artikel.verkaufspreisCent }).from(artikel),
    db.select({ anzahl: sql<number>`count(*)::int` }).from(bestellung).where(eq(bestellung.status, 'OFFEN')),
  ]);

  const preis = new Map(preise.map((p) => [p.id, p]));
  const verlaufMap = new Map(
    tageListe(heute, tage).map((datum) => [datum, { datum, umsatzCent: 0, abschriftCent: 0, gerettetCent: 0 }]),
  );

  let umsatzCent = 0;
  let wareneinsatzCent = 0;
  let abschriftCent = 0;
  let gerettetCent = 0;

  for (const b of bewegungen) {
    const p = preis.get(b.artikelId);
    const tag = verlaufMap.get(isoDatum(b.zeitpunkt));
    if (!p) continue;
    if (b.typ === 'VERKAUF') {
      const umsatz = b.menge * preisNachRabatt(p.vk, b.rabattProzent);
      umsatzCent += umsatz;
      wareneinsatzCent += b.menge * p.ek;
      if (tag) tag.umsatzCent += umsatz;
      if (b.rabattProzent > 0) {
        gerettetCent += b.menge * p.ek;
        if (tag) tag.gerettetCent += b.menge * p.ek;
      }
    } else if (b.typ === 'ABSCHRIFT') {
      abschriftCent += b.menge * p.ek;
      if (tag) tag.abschriftCent += b.menge * p.ek;
    }
  }

  const abc: Record<AbcKlasse, { anzahl: number; umsatzCent: number }> = {
    A: { anzahl: 0, umsatzCent: 0 },
    B: { anzahl: 0, umsatzCent: 0 },
    C: { anzahl: 0, umsatzCent: 0 },
  };
  for (const u of uebersicht) {
    abc[u.abc].anzahl += 1;
    abc[u.abc].umsatzCent += u.umsatz30Cent;
  }

  const zaehle = (status: string) => mhdListe.filter((m) => m.status === status).length;

  return {
    stichtag: heute,
    zeitraumTage: tage,
    kennzahlen: {
      artikelAnzahl: uebersicht.length,
      bestandswertCent: uebersicht.reduce((s, u) => s + u.bestandswertCent, 0),
      nachbestellen: uebersicht.filter((u) => u.disposition.bestellen).length,
      offeneBestellungen: offene[0]?.anzahl ?? 0,
      chargenAbgelaufen: zaehle('abgelaufen'),
      chargenKritisch: zaehle('kritisch'),
      chargenBald: zaehle('bald'),
      umsatzCent,
      abschriftCent,
      gerettetCent,
      abschriftquote: abschriftCent + wareneinsatzCent > 0 ? abschriftCent / (abschriftCent + wareneinsatzCent) : 0,
    },
    verlauf: [...verlaufMap.values()],
    abc,
    dringend: mhdListe.filter((m) => m.status === 'abgelaufen' || m.status === 'kritisch').slice(0, 6),
  };
}
