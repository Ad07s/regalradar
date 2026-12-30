// Kennzahlen für das Dashboard. Siehe docs/fachlogik.md §8.
import { eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { bestellung } from '../db/schema.ts';
import type { AbcKlasse } from '../domain/abc.ts';
import { BETRACHTUNGSZEITRAUM_TAGE } from '../domain/disposition.ts';
import type { MhdStatus } from '../domain/mhd.ts';
import { erstelleMhdListe, erstelleUebersicht, ladeLager, ladeRegeln } from './bestand.ts';
import { letzteTage, summenGesamt, summenJeTag } from './umsatz.ts';

/** So viele Tage zeigt die MHD-Schiene auf der Startseite im Voraus. */
const VORSCHAU_TAGE = 6;

export async function ladeDashboard(db: Db, heute: string) {
  const zeitraum = letzteTage(heute, BETRACHTUNGSZEITRAUM_TAGE);
  const [lager, regeln, gesamt, verlauf, offeneBestellungen] = await Promise.all([
    ladeLager(db, heute),
    ladeRegeln(db),
    summenGesamt(db, zeitraum),
    summenJeTag(db, zeitraum),
    db.$count(bestellung, eq(bestellung.status, 'OFFEN')),
  ]);

  const uebersicht = lager.map((posten) => erstelleUebersicht(posten, heute));
  const mhdListe = erstelleMhdListe(lager, regeln, heute, VORSCHAU_TAGE);

  const abc: Record<AbcKlasse, { anzahl: number; umsatzCent: number }> = {
    A: { anzahl: 0, umsatzCent: 0 },
    B: { anzahl: 0, umsatzCent: 0 },
    C: { anzahl: 0, umsatzCent: 0 },
  };
  for (const u of uebersicht) {
    abc[u.abc].anzahl += 1;
    abc[u.abc].umsatzCent += u.umsatz30Cent;
  }

  const mitStatus = (status: MhdStatus) => mhdListe.filter((m) => m.status === status).length;
  const { umsatzCent, wareneinsatzCent, abschriftCent, gerettetCent } = gesamt;

  return {
    stichtag: heute,
    zeitraumTage: BETRACHTUNGSZEITRAUM_TAGE,
    kennzahlen: {
      artikelAnzahl: uebersicht.length,
      bestandswertCent: uebersicht.reduce((s, u) => s + u.bestandswertCent, 0),
      nachbestellen: uebersicht.filter((u) => u.disposition.bestellen).length,
      offeneBestellungen,
      /** Einkaufswert der Ware, die ohne Eingreifen voraussichtlich weggeworfen wird */
      risikoCent: mhdListe.reduce((s, m) => s + m.risikoCent, 0),
      rabattOffen: mhdListe.filter((m) => m.rabattVorschlag > m.rabattProzent).length,
      chargenAbgelaufen: mitStatus('abgelaufen'),
      chargenKritisch: mitStatus('kritisch'),
      chargenBald: mitStatus('bald'),
      umsatzCent,
      abschriftCent,
      gerettetCent,
      abschriftquote: abschriftCent > 0 ? abschriftCent / (abschriftCent + wareneinsatzCent) : 0,
    },
    verlauf: verlauf.map(({ datum, umsatzCent, abschriftCent, gerettetCent }) => ({
      datum,
      umsatzCent,
      abschriftCent,
      gerettetCent,
    })),
    abc,
    schiene: mhdListe,
  };
}
