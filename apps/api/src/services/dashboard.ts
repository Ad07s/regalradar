// Kennzahlen für das Dashboard. Siehe docs/fachlogik.md §8.
import { eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { bestellung } from '../db/schema.ts';
import type { AbcKlasse } from '../domain/abc.ts';
import { BETRACHTUNGSZEITRAUM_TAGE } from '../domain/disposition.ts';
import { MHD_GRENZE_BALD, type MhdStatus } from '../domain/mhd.ts';
import { ladeMhdListe, ladeUebersicht } from './bestand.ts';
import { letzteTage, summenGesamt, summenJeTag } from './umsatz.ts';

export async function ladeDashboard(db: Db, heute: string) {
  const zeitraum = letzteTage(heute, BETRACHTUNGSZEITRAUM_TAGE);
  const [uebersicht, mhdListe, gesamt, verlauf, offeneBestellungen] = await Promise.all([
    ladeUebersicht(db, heute),
    ladeMhdListe(db, heute, MHD_GRENZE_BALD),
    summenGesamt(db, zeitraum),
    summenJeTag(db, zeitraum),
    db.$count(bestellung, eq(bestellung.status, 'OFFEN')),
  ]);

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
    dringend: mhdListe.filter((m) => m.status === 'abgelaufen' || m.status === 'kritisch').slice(0, 6),
  };
}
