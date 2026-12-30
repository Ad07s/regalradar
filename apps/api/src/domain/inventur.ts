// Inventur: Eine gezählte Differenz auf die Chargen verteilen, die im Regal nicht zu unterscheiden sind.
import { type ChargeFuerEntnahme, fefoReihenfolge } from './fefo.ts';

/**
 * Gezählt wird pro Artikel und MHD, gebucht wird pro Charge. Fehlende Stücke werden von der ältesten Charge
 * abgezogen (die wird auch zuerst verkauft), überzählige der neuesten gutgeschrieben.
 * Liefert je betroffener Charge die Änderung.
 */
export function verteileDifferenz(chargen: ChargeFuerEntnahme[], differenz: number): Map<number, number> {
  const sortiert = fefoReihenfolge(chargen);
  const aenderungen = new Map<number, number>();
  if (differenz > 0) aenderungen.set(sortiert.at(-1)!.id, differenz);

  let fehlt = Math.max(0, -differenz);
  for (const c of sortiert) {
    if (fehlt === 0) break;
    const teil = Math.min(c.menge, fehlt);
    aenderungen.set(c.id, -teil);
    fehlt -= teil;
  }
  return aenderungen;
}
