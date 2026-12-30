// ABC-Analyse nach Umsatzanteil. Siehe docs/fachlogik.md §7.

export type AbcKlasse = 'A' | 'B' | 'C';

export const GRENZE_A = 0.8;
export const GRENZE_B = 0.95;

export interface UmsatzPosten {
  artikelId: number;
  umsatzCent: number;
}

/**
 * Ordnet jedem Artikel eine Klasse zu. Ein Artikel gehört zu A, solange der kumulierte Anteil
 * *vor* ihm unter 80 % liegt – so landet auch der Artikel, der die 80 %-Grenze überschreitet, noch in A.
 */
export function abcAnalyse(posten: UmsatzPosten[]): Map<number, AbcKlasse> {
  const ergebnis = new Map<number, AbcKlasse>();
  const gesamt = posten.reduce((s, p) => s + Math.max(0, p.umsatzCent), 0);
  const sortiert = [...posten].sort((a, b) => b.umsatzCent - a.umsatzCent || a.artikelId - b.artikelId);

  let kumuliert = 0;
  for (const p of sortiert) {
    if (gesamt === 0 || p.umsatzCent <= 0) {
      ergebnis.set(p.artikelId, 'C');
      continue;
    }
    const anteilDavor = kumuliert / gesamt;
    ergebnis.set(p.artikelId, anteilDavor < GRENZE_A ? 'A' : anteilDavor < GRENZE_B ? 'B' : 'C');
    kumuliert += p.umsatzCent;
  }
  return ergebnis;
}
