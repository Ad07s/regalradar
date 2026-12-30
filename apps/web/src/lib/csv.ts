// CSV für deutsches Excel: Semikolon als Trennzeichen, Komma in Zahlen, UTF-8 mit BOM (sonst kaputte Umlaute).

type Zelle = string | number | null;

function formatiere(zelle: Zelle): string {
  if (zelle === null) return '';
  if (typeof zelle === 'number') return String(zelle).replace('.', ',');
  // Excel führt Zellen aus, die wie Formeln beginnen. Ein Apostroph davor macht sie zu harmlosem Text.
  const text = /^[=+\-@\t\r]/.test(zelle) ? `'${zelle}` : zelle;
  return /[";\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function alsCsv(kopf: string[], zeilen: Zelle[][]): string {
  return [kopf, ...zeilen].map((zeile) => zeile.map(formatiere).join(';')).join('\r\n');
}

export function ladeHerunter(dateiname: string, csv: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: dateiname });
  link.click();
  URL.revokeObjectURL(url);
}
