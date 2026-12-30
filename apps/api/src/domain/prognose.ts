// Absatzprognose: Wie viel Stück einer Charge bleiben voraussichtlich übrig, wenn das MHD erreicht ist?
// Siehe docs/fachlogik.md §7.
import type { ChargeFuerEntnahme } from './fefo.ts';
import { fefoReihenfolge } from './fefo.ts';
import { restTage } from './mhd.ts';

/**
 * Spielt den Abverkauf in FEFO-Reihenfolge durch: Eine Charge wird erst verkauft, wenn alle mit früherem MHD
 * leer sind. Liefert je Charge die Menge, die bis zum MHD voraussichtlich nicht verkauft wird.
 */
export function prognostiziereRest(
  chargen: ChargeFuerEntnahme[],
  tagesverbrauch: number,
  heute: string,
): Map<number, number> {
  const ergebnis = new Map<number, number>();
  let verkauftDavor = 0;
  for (const c of fefoReihenfolge(chargen)) {
    if (c.mhd === null) {
      ergebnis.set(c.id, 0);
      continue;
    }
    const verkaufstage = Math.max(0, restTage(c.mhd, heute) + 1); // am MHD selbst darf noch verkauft werden
    const verkaufbar = Math.min(c.menge, Math.max(0, tagesverbrauch * verkaufstage - verkauftDavor));
    verkauftDavor += verkaufbar;
    ergebnis.set(c.id, Math.round(c.menge - verkaufbar));
  }
  return ergebnis;
}
