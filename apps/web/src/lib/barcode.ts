// EAN-13 als Strichmuster: 95 Module, '1' = schwarzer Strich, '0' = Lücke.
//
// Jede Ziffer besteht aus 7 Modulen und hat drei Schreibweisen (L, G, R). Die erste Ziffer der EAN steht
// nirgends direkt: Sie steckt darin, welche der linken sechs Ziffern als L und welche als G geschrieben sind.

const L = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
];
const R = L.map((muster) => [...muster].map((bit) => (bit === '1' ? '0' : '1')).join(''));
const G = R.map((muster) => [...muster].reverse().join(''));
const ERSTE_ZIFFER = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
];

/** Liefert null, wenn die Nummer keine 13-stellige (oder 12-stellige US-) EAN ist. */
export function ean13Muster(ean: string): string | null {
  if (!/^\d{12,13}$/.test(ean)) return null;
  const ziffern = [...ean.padStart(13, '0')].map(Number);
  const schreibweise = ERSTE_ZIFFER[ziffern[0]!]!;
  const links = ziffern.slice(1, 7).map((z, i) => (schreibweise[i] === 'L' ? L : G)[z]);
  const rechts = ziffern.slice(7).map((z) => R[z]);
  return ['101', ...links, '01010', ...rechts, '101'].join('');
}
