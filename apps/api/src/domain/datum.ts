// Datumshilfen. Kalendertage werden als ISO-Strings 'YYYY-MM-DD' behandelt –
// so gibt es keine Probleme mit Uhrzeiten, Zeitzonen oder Sommerzeit.

const MS_PRO_TAG = 86_400_000;

/** Lokales Kalenderdatum eines Zeitpunkts als 'YYYY-MM-DD'. */
export function isoDatum(zeitpunkt: Date): string {
  const j = zeitpunkt.getFullYear();
  const m = String(zeitpunkt.getMonth() + 1).padStart(2, '0');
  const t = String(zeitpunkt.getDate()).padStart(2, '0');
  return `${j}-${m}-${t}`;
}

function alsUtcMs(iso: string): number {
  const [j, m, t] = iso.split('-').map(Number) as [number, number, number];
  return Date.UTC(j, m - 1, t);
}

export function plusTage(iso: string, tage: number): string {
  return new Date(alsUtcMs(iso) + tage * MS_PRO_TAG).toISOString().slice(0, 10);
}

/** Anzahl Tage von `von` bis `bis` (positiv, wenn `bis` später liegt). */
export function tageZwischen(von: string, bis: string): number {
  return Math.round((alsUtcMs(bis) - alsUtcMs(von)) / MS_PRO_TAG);
}
