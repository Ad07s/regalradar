// Datumshilfen. Kalendertage werden als ISO-Strings 'YYYY-MM-DD' behandelt –
// so gibt es keine Probleme mit Uhrzeiten, Zeitzonen oder Sommerzeit.

const MS_PRO_TAG = 86_400_000;

/** Die Filiale steht in Deutschland – „heute“ richtet sich nach ihr, nicht nach der Zeitzone des Servers. */
export const ZEITZONE = 'Europe/Berlin';

// 'sv-SE' formatiert Datumsangaben als 'YYYY-MM-DD HH:mm:ss'
const datumFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: ZEITZONE, dateStyle: 'short' });
const zeitFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: ZEITZONE, dateStyle: 'short', timeStyle: 'medium' });

/** Kalenderdatum eines Zeitpunkts in der Filiale als 'YYYY-MM-DD'. */
export function isoDatum(zeitpunkt: Date): string {
  return datumFormat.format(zeitpunkt);
}

/** Zeitpunkt, an dem ein Kalendertag in der Filiale beginnt (Mitternacht deutscher Zeit). */
export function tagesbeginn(iso: string): Date {
  const utcMitternacht = alsUtcMs(iso);
  const ortszeit = zeitFormat.format(utcMitternacht);
  const versatz = Date.parse(`${ortszeit.replace(' ', 'T')}Z`) - utcMitternacht;
  return new Date(utcMitternacht - versatz);
}

/** Wochentag eines Kalendertags: 0 = Sonntag … 6 = Samstag */
export function wochentag(iso: string): number {
  return new Date(alsUtcMs(iso)).getUTCDay();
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
