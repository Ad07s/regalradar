// Fiktives Sortiment einer Drogeriefiliale mit Frischeregal. Keine echten Marken.
// Wenige Artikel bringen viel Umsatz, viele wenig – so sieht auch die ABC-Analyse echter Filialen aus.
import { eanMitPruefziffer } from '../domain/ean.ts';

type Zeile = [
  name: string,
  einkaufCent: number,
  verkaufCent: number,
  verkaufProTag: number,
  sicherheitsbestand: number,
  lieferzeitTage: number,
  haltbarkeitTage: number | null,
];

const SORTIMENT: Record<string, Zeile[]> = {
  Kühlregal: [
    ['Bio-Joghurt Natur 500 g', 69, 119, 8, 4, 1, 14],
    ['Skyr Vanille 450 g', 89, 149, 5, 3, 1, 18],
    ['Tofu Natur 400 g', 99, 179, 3, 2, 2, 21],
    ['Hummus Klassik 200 g', 79, 139, 4, 3, 1, 10],
    ['Frische Vollmilch 1 l', 79, 119, 14, 8, 1, 8],
    ['Smoothie Mango 250 ml', 99, 179, 7, 4, 1, 7],
    ['Frischkäse Kräuter 200 g', 69, 115, 4, 3, 1, 20],
  ],
  Backwaren: [['Dinkel-Vollkornbrot 500 g', 99, 179, 8, 4, 1, 5]],
  Lebensmittel: [
    ['Bio-Haferdrink 1 l', 69, 119, 14, 10, 3, 180],
    ['Bio-Haferflocken 500 g', 49, 89, 7, 6, 3, 300],
    ['Nussmix geröstet 200 g', 159, 279, 3, 3, 3, 150],
    ['Bio-Zartbitterschokolade 100 g', 79, 139, 5, 5, 3, 240],
    ['Reiswaffeln Natur 100 g', 39, 69, 5, 4, 3, 270],
    ['Grüner Tee 20 Beutel', 99, 175, 1.5, 2, 3, 540],
    ['Bio-Kokosöl 250 ml', 249, 395, 0.6, 2, 3, 360],
  ],
  Baby: [
    ['Bio-Babybrei Apfel-Banane 190 g', 59, 99, 12, 8, 3, 365],
    ['Quetschie Birne-Mango 100 g', 49, 85, 9, 6, 3, 240],
    ['Säuglingsmilch Pre 800 g', 990, 1595, 4, 4, 3, 400],
    ['Feuchttücher Sensitive 4 x 52', 129, 225, 8, 6, 4, null],
    ['Windeln Größe 4 Jumbopack', 899, 1395, 7, 6, 4, null],
  ],
  Mundpflege: [
    ['Zahnpasta Sensitiv 75 ml', 79, 145, 5, 5, 4, null],
    ['Aufsteckbürsten 4 Stück', 549, 899, 0.5, 1, 5, null],
    ['Zahnseide gewachst 50 m', 59, 109, 1.5, 2, 4, null],
  ],
  Körperpflege: [
    ['Duschgel Meeresbrise 250 ml', 49, 95, 7, 6, 4, null],
    ['Shampoo Repair 300 ml', 89, 165, 4, 4, 4, null],
    ['Deo-Roller Sensitive 50 ml', 69, 125, 4, 4, 4, null],
    ['Handcreme Urea 75 ml', 119, 225, 2, 2, 4, null],
    ['Sonnencreme LSF 50 200 ml', 299, 495, 0.4, 2, 5, null],
  ],
  Kosmetik: [
    ['Wattepads 120 Stück', 59, 105, 3, 3, 4, null],
    ['Wimperntusche Volume', 249, 445, 0.7, 1, 5, null],
    ['Nagellackentferner 125 ml', 79, 135, 0.4, 1, 5, null],
  ],
  Haushalt: [
    ['Vollwaschmittel 20 WL', 299, 475, 8, 6, 5, null],
    ['Spülmittel Zitrone 500 ml', 49, 95, 4, 4, 5, null],
    ['Küchenrolle 4 x 64 Blatt', 159, 255, 6, 5, 5, null],
    ['Toilettenpapier 3-lagig 10 Rollen', 249, 395, 14, 10, 5, null],
    ['Müllbeutel 35 l, 40 Stück', 119, 199, 1.5, 2, 5, null],
  ],
  Gesundheit: [
    ['Vitamin D3 Tabletten 120 Stück', 199, 345, 1, 2, 4, 720],
    ['Pflaster Sensitive 20 Stück', 99, 175, 1, 2, 4, null],
  ],
};

/** Interne Artikelnummer: Das Präfix 2 ist im EAN-System für den Handel selbst reserviert. */
const interneEan = (nr: number) =>
  eanMitPruefziffer(`2${String(1000 + nr).padStart(5, '0')}${String((nr * 7919 + 4711) % 1_000_000).padStart(6, '0')}`);

export const KATALOG = Object.entries(SORTIMENT)
  .flatMap(([kategorie, zeilen]) => zeilen.map((zeile) => ({ kategorie, zeile })))
  .map(
    ({ kategorie, zeile: [name, ek, vk, verkaufProTag, sicherheitsbestand, lieferzeitTage, haltbarkeitTage] }, i) => ({
      artikel: {
        id: i + 1,
        ean: interneEan(i),
        name,
        kategorie,
        einkaufspreisCent: ek,
        verkaufspreisCent: vk,
        sicherheitsbestand,
        lieferzeitTage,
        haltbarkeitTage,
      },
      verkaufProTag,
    }),
  );
