// Prüfziffer von EAN/GTIN-Nummern (8, 12, 13 oder 14 Stellen).

/** Gewichtete Quersumme: von rechts abwechselnd mit 1 und 3, die Prüfziffer selbst zählt einfach. */
function quersumme(ean: string): number {
  return [...ean.padStart(14, '0')].reduce((s, ziffer, i) => s + Number(ziffer) * (i % 2 === 0 ? 3 : 1), 0);
}

export function eanMitPruefziffer(ohnePruefziffer: string): string {
  return ohnePruefziffer + ((10 - (quersumme(`${ohnePruefziffer}0`) % 10)) % 10);
}

/** Erkennt Tippfehler: Eine einzelne falsche Ziffer verändert die Quersumme immer. */
export function istGueltigeEan(ean: string): boolean {
  return /^(\d{8}|\d{12,14})$/.test(ean) && quersumme(ean) % 10 === 0;
}
