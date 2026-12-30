// EAN-13 (GTIN): Prüfziffer berechnen und prüfen.

/** Prüfziffer zu den ersten 12 Stellen: abwechselnd mit 1 und 3 gewichten, zur nächsten Zehn ergänzen. */
function pruefziffer(zwoelfStellen: string): number {
  const summe = [...zwoelfStellen].reduce((s, ziffer, i) => s + Number(ziffer) * (i % 2 === 0 ? 1 : 3), 0);
  return (10 - (summe % 10)) % 10;
}

export function eanMitPruefziffer(zwoelfStellen: string): string {
  return zwoelfStellen + pruefziffer(zwoelfStellen);
}

/** Erkennt Tippfehler: 13 Ziffern, letzte Stelle passt zu den ersten zwölf. */
export function istGueltigeEan13(ean: string): boolean {
  return /^\d{13}$/.test(ean) && Number(ean[12]) === pruefziffer(ean.slice(0, 12));
}
