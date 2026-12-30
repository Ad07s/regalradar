// MHD-Logik: Resttage, Ampelstatus und Rabattvorschlag. Siehe docs/fachlogik.md §5–6.
import { tageZwischen } from './datum.ts';

export type MhdStatus = 'abgelaufen' | 'kritisch' | 'bald' | 'ok' | 'ohne';

export const MHD_GRENZE_KRITISCH = 2;
export const MHD_GRENZE_BALD = 5;

export interface RegelEingabe {
  maxRestTage: number;
  rabattProzent: number;
}

export const STANDARD_RABATTREGELN: RegelEingabe[] = [
  { maxRestTage: 1, rabattProzent: 50 },
  { maxRestTage: 3, rabattProzent: 30 },
  { maxRestTage: 5, rabattProzent: 20 },
];

export function restTage(mhd: string, heute: string): number {
  return tageZwischen(heute, mhd);
}

export function mhdStatus(mhd: string | null, heute: string): MhdStatus {
  if (mhd === null) return 'ohne';
  const rest = restTage(mhd, heute);
  if (rest < 0) return 'abgelaufen';
  if (rest <= MHD_GRENZE_KRITISCH) return 'kritisch';
  if (rest <= MHD_GRENZE_BALD) return 'bald';
  return 'ok';
}

/** Je kleiner der Rang, desto dringender. Praktisch zum Sortieren und um den „schlimmsten“ Status zu finden. */
export const STATUS_RANG: Record<MhdStatus, number> = {
  abgelaufen: 0,
  kritisch: 1,
  bald: 2,
  ok: 3,
  ohne: 4,
};

export function dringendsterStatus(status: MhdStatus[]): MhdStatus {
  return status.reduce<MhdStatus>((a, b) => (STATUS_RANG[b] < STATUS_RANG[a] ? b : a), 'ohne');
}

/**
 * Rabattvorschlag in Prozent für eine Charge. Es greift die Regel mit der kleinsten Grenze,
 * die die Resttage noch abdeckt. Abgelaufene Ware wird nicht rabattiert, sondern abgeschrieben → 0.
 */
export function rabattVorschlag(mhd: string | null, heute: string, regeln: RegelEingabe[]): number {
  if (mhd === null) return 0;
  const rest = restTage(mhd, heute);
  if (rest < 0) return 0;
  const passend = [...regeln].sort((a, b) => a.maxRestTage - b.maxRestTage).find((r) => rest <= r.maxRestTage);
  return passend?.rabattProzent ?? 0;
}

export function preisNachRabatt(preisCent: number, rabattProzent: number): number {
  return Math.round((preisCent * (100 - rabattProzent)) / 100);
}
