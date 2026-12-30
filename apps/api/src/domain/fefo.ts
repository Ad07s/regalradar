// FEFO – First Expired, First Out. Siehe docs/fachlogik.md §4.
import { restTage } from './mhd.ts';

export interface ChargeFuerEntnahme {
  id: number;
  menge: number;
  mhd: string | null;
  eingangsdatum: string;
}

export interface Entnahme {
  chargeId: number;
  menge: number;
}

export type EntnahmeErgebnis =
  | { ok: true; entnahmen: Entnahme[] }
  | { ok: false; verfuegbar: number };

/** Sortiert Chargen in Entnahmereihenfolge: frühestes MHD zuerst, ohne MHD zuletzt, dann ältester Eingang. */
export function fefoReihenfolge<T extends ChargeFuerEntnahme>(chargen: T[]): T[] {
  return [...chargen].sort((a, b) => {
    if (a.mhd !== b.mhd) {
      if (a.mhd === null) return 1;
      if (b.mhd === null) return -1;
      return a.mhd < b.mhd ? -1 : 1;
    }
    if (a.eingangsdatum !== b.eingangsdatum) return a.eingangsdatum < b.eingangsdatum ? -1 : 1;
    return a.id - b.id;
  });
}

/**
 * Plant, aus welchen Chargen `menge` Stück entnommen werden.
 * Abgelaufene Chargen werden nie verkauft – sie müssen abgeschrieben werden.
 */
export function planeEntnahme(chargen: ChargeFuerEntnahme[], menge: number, heute: string): EntnahmeErgebnis {
  const verkaufbar = fefoReihenfolge(
    chargen.filter((c) => c.menge > 0 && (c.mhd === null || restTage(c.mhd, heute) >= 0)),
  );
  const verfuegbar = verkaufbar.reduce((summe, c) => summe + c.menge, 0);
  if (menge <= 0 || verfuegbar < menge) return { ok: false, verfuegbar };

  const entnahmen: Entnahme[] = [];
  let offen = menge;
  for (const c of verkaufbar) {
    if (offen === 0) break;
    const teil = Math.min(c.menge, offen);
    entnahmen.push({ chargeId: c.id, menge: teil });
    offen -= teil;
  }
  return { ok: true, entnahmen };
}
