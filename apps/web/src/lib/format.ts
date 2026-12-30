const euroFormat = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const euroKurz = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const zahlFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const prozentFormat = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 1 });

export const euro = (cent: number) => euroFormat.format(cent / 100);
export const euroGerundet = (cent: number) => euroKurz.format(cent / 100);
export const zahl = (n: number) => zahlFormat.format(n);
export const prozent = (anteil: number) => prozentFormat.format(anteil);

/** '2026-03-10' → '10.03.' (mit Jahr: '10.03.2026') */
export function datum(iso: string, mitJahr = false): string {
  const [j, m, t] = iso.slice(0, 10).split('-');
  return mitJahr ? `${t}.${m}.${j}` : `${t}.${m}.`;
}

export function zeitpunkt(iso: string): string {
  return new Date(iso).toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function restTageText(rest: number): string {
  if (rest < -1) return `seit ${-rest} Tagen abgelaufen`;
  if (rest === -1) return 'seit gestern abgelaufen';
  if (rest === 0) return 'läuft heute ab';
  if (rest === 1) return 'noch 1 Tag';
  return `noch ${rest} Tage`;
}

/** Euro-Eingabe ('1,29' oder '1.29') → Cent; null bei ungültiger Eingabe. */
export function euroZuCent(eingabe: string): number | null {
  const normal = eingabe.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return null;
  return Math.round(Number(normal) * 100);
}

export function heuteIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function plusTageIso(iso: string, tage: number): string {
  const [j, m, t] = iso.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(j, m - 1, t + tage)).toISOString().slice(0, 10);
}
