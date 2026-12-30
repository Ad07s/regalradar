const euroFormat = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const euroGanz = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const zahlFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const prozentFormat = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 1 });
const zeitFormat = new Intl.DateTimeFormat('de-DE', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Europe/Berlin',
});
const heuteFormat = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'Europe/Berlin' });

export const euro = (cent: number) => euroFormat.format(cent / 100);
export const euroGerundet = (cent: number) => euroGanz.format(cent / 100);
export const zahl = (n: number) => zahlFormat.format(n);
export const prozent = (anteil: number) => prozentFormat.format(anteil);
export const zeitpunkt = (iso: string) => zeitFormat.format(new Date(iso));

/** '2026-03-10' → '10.03.' (mit Jahr: '10.03.2026') */
export function datum(iso: string, mitJahr = false): string {
  const [jahr, monat, tag] = iso.split('-');
  return mitJahr ? `${tag}.${monat}.${jahr}` : `${tag}.${monat}.`;
}

/** '2026-03-10' → 'Dienstag, 10. März' */
export function datumLang(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** 'Heute', 'Morgen' oder der Wochentag */
export function tagName(iso: string, restTage: number): string {
  if (restTage === 0) return 'Heute';
  if (restTage === 1) return 'Morgen';
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('de-DE', { weekday: 'long' });
}

export function restTageText(rest: number): string {
  if (rest < -1) return `seit ${-rest} Tagen abgelaufen`;
  if (rest === -1) return 'seit gestern abgelaufen';
  if (rest === 0) return 'läuft heute ab';
  if (rest === 1) return 'noch 1 Tag';
  return `noch ${rest} Tage`;
}

export const anzahl = (n: number, einzahl: string, mehrzahl: string) => `${zahl(n)} ${n === 1 ? einzahl : mehrzahl}`;

/** Euro-Eingabe ('1,29' oder '1.29') → Cent; null bei ungültiger Eingabe. */
export function euroZuCent(eingabe: string): number | null {
  const normal = eingabe.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return null;
  return Math.round(Number(normal) * 100);
}

/** 129 → '1,29' für Eingabefelder */
export const centZuEingabe = (cent: number) => (cent / 100).toFixed(2).replace('.', ',');

export const heuteIso = () => heuteFormat.format(new Date());

export function plusTageIso(iso: string, tage: number): string {
  const tag = new Date(`${iso}T00:00:00Z`);
  tag.setUTCDate(tag.getUTCDate() + tage);
  return tag.toISOString().slice(0, 10);
}
