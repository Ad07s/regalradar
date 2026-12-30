// Disposition: Meldebestand und Bestellvorschlag (Bestellpunktverfahren). Siehe docs/fachlogik.md §1–3.

import { tageZwischen } from './datum.ts';

export const BETRACHTUNGSZEITRAUM_TAGE = 30;
const BESTELLZYKLUS_TAGE = 7;

/**
 * Wie viele Tage eine Bestellung abdecken soll: normalerweise eine Woche. Frischware wird öfter und dafür
 * in kleineren Mengen bestellt, spätestens nach einem Drittel ihrer Haltbarkeit.
 */
export function bestellzyklus(haltbarkeitTage: number | null): number {
  if (haltbarkeitTage === null) return BESTELLZYKLUS_TAGE;
  return Math.min(BESTELLZYKLUS_TAGE, Math.max(1, Math.floor(haltbarkeitTage / 3)));
}

const MIN_BEOBACHTUNGSTAGE = 7;

/**
 * Auf wie viele Tage die Verkäufe verteilt werden: 30, bei neuen Artikeln nur die Tage seit der Einführung.
 * Mindestens eine Woche, damit ein einzelner guter Tag nicht zu einer riesigen Bestellung führt.
 */
export function beobachtungstage(angelegtAm: string, heute: string): number {
  const alter = tageZwischen(angelegtAm, heute) + 1;
  return Math.min(BETRACHTUNGSZEITRAUM_TAGE, Math.max(MIN_BEOBACHTUNGSTAGE, alter));
}

export function tagesverbrauch(verkaufteMenge: number, tage: number): number {
  return verkaufteMenge / tage;
}

export interface DispositionsEingabe {
  tagesverbrauch: number;
  lieferzeitTage: number;
  sicherheitsbestand: number;
  /** null = Artikel ohne MHD */
  haltbarkeitTage: number | null;
  /** false = ausgelistet, wird nicht nachbestellt */
  aktiv?: boolean;
  bestand: number;
  /** bereits bestellt, aber noch nicht geliefert */
  offeneMenge: number;
}

export interface Disposition {
  meldebestand: number;
  zielbestand: number;
  verfuegbar: number;
  /** true, wenn der verfügbare Bestand den Meldebestand erreicht oder unterschritten hat */
  bestellen: boolean;
  bestellmenge: number;
  /** Reichweite des Lagerbestands in Tagen (null, wenn nichts verkauft wird) */
  reichweiteTage: number | null;
}

export function berechneDisposition(e: DispositionsEingabe): Disposition {
  const zyklus = bestellzyklus(e.haltbarkeitTage);
  const meldebestand = Math.ceil(e.tagesverbrauch * e.lieferzeitTage) + e.sicherheitsbestand;
  const zielbestand = Math.ceil(e.tagesverbrauch * (e.lieferzeitTage + zyklus)) + e.sicherheitsbestand;
  const verfuegbar = e.bestand + e.offeneMenge;
  const bestellen = e.aktiv !== false && verfuegbar <= meldebestand;

  let bestellmenge = bestellen ? Math.max(0, zielbestand - verfuegbar) : 0;
  if (e.haltbarkeitTage !== null && e.tagesverbrauch > 0) {
    // Nur so viel bestellen, wie nach der Lieferung innerhalb der Haltbarkeit verkauft wird. Was dann noch
    // an älterer Ware im Regal steht, geht wegen FEFO zuerst weg und zählt deshalb mit.
    const restBeiLieferung = Math.max(0, verfuegbar - e.tagesverbrauch * e.lieferzeitTage);
    const verkaufbar = Math.ceil(e.tagesverbrauch * e.haltbarkeitTage - restBeiLieferung);
    bestellmenge = Math.min(bestellmenge, Math.max(0, verkaufbar));
  }

  const reichweiteTage = e.tagesverbrauch > 0 ? Math.floor(e.bestand / e.tagesverbrauch) : null;

  return {
    meldebestand,
    zielbestand,
    verfuegbar,
    bestellen: bestellen && bestellmenge > 0,
    bestellmenge,
    reichweiteTage,
  };
}
