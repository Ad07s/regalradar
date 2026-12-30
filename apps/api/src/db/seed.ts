// Testdaten: Ein fiktives Sortiment und eine Simulation der letzten 30 Tage Filialbetrieb
// (Lieferungen, Verkäufe nach FEFO, Rabatte, Abschriften). Die Simulation nutzt dieselben
// Fachfunktionen wie die echte App – so sind die Daten in sich stimmig.
//
// Damit die Demo etwas zu tun bietet, hören automatische Bestellungen für haltbare Ware
// 5 Tage und Rabatte/Abschriften 3 Tage vor „heute“ auf. Dadurch gibt es beim Start
// offene MHD-Fälle, Bestellvorschläge und noch nicht eingebuchte Lieferungen.
import { sql } from 'drizzle-orm';
import { isoDatum, plusTage, tagesbeginn, wochentag } from '../domain/datum.ts';
import { berechneDisposition } from '../domain/disposition.ts';
import { planeEntnahme } from '../domain/fefo.ts';
import { preisNachRabatt, rabattVorschlag, restTage, STANDARD_RABATTREGELN } from '../domain/mhd.ts';
import type { Db } from './client.ts';
import { artikel, bestellposition, bestellung, charge, lagerbewegung, rabattregel } from './schema.ts';

type Katalogeintrag = [
  name: string,
  kategorie: string,
  ekCent: number,
  vkCent: number,
  verkaufProTag: number,
  sicherheitsbestand: number,
  lieferzeitTage: number,
  haltbarkeitTage: number | null,
];

// Fiktives Sortiment einer Drogerie-Filiale mit Frischeregal. Keine echten Marken.
export const KATALOG: Katalogeintrag[] = [
  ['Bio-Joghurt Natur 500 g', 'Kühlregal', 69, 119, 6, 4, 2, 14],
  ['Skyr Vanille 450 g', 'Kühlregal', 89, 149, 4, 3, 2, 18],
  ['Tofu Natur 400 g', 'Kühlregal', 99, 179, 3, 2, 2, 21],
  ['Hummus Klassik 200 g', 'Kühlregal', 79, 139, 4, 3, 2, 10],
  ['Frische Vollmilch 1 l', 'Kühlregal', 79, 119, 9, 6, 1, 8],
  ['Smoothie Mango 250 ml', 'Kühlregal', 99, 179, 5, 3, 2, 7],
  ['Frischkäse Kräuter 200 g', 'Kühlregal', 69, 115, 4, 3, 2, 20],
  ['Dinkel-Vollkornbrot 500 g', 'Backwaren', 99, 179, 5, 3, 1, 5],
  ['Bio-Haferdrink 1 l', 'Lebensmittel', 69, 119, 9, 8, 3, 180],
  ['Bio-Haferflocken 500 g', 'Lebensmittel', 49, 89, 7, 6, 3, 300],
  ['Nussmix geröstet 200 g', 'Lebensmittel', 159, 279, 3, 3, 3, 150],
  ['Bio-Zartbitterschokolade 100 g', 'Lebensmittel', 79, 139, 6, 5, 3, 240],
  ['Reiswaffeln Natur 100 g', 'Lebensmittel', 39, 69, 5, 4, 3, 270],
  ['Grüner Tee 20 Beutel', 'Lebensmittel', 99, 175, 2, 2, 3, 540],
  ['Bio-Kokosöl 250 ml', 'Lebensmittel', 249, 395, 0.6, 2, 3, 360],
  ['Bio-Babybrei Apfel-Banane 190 g', 'Baby', 59, 99, 8, 6, 3, 365],
  ['Quetschie Birne-Mango 100 g', 'Baby', 49, 85, 7, 6, 3, 240],
  ['Säuglingsmilch Pre 800 g', 'Baby', 990, 1595, 1.2, 2, 3, 400],
  ['Feuchttücher Sensitive 4×52', 'Baby', 129, 225, 4, 4, 4, null],
  ['Windeln Gr. 4 Jumbopack', 'Baby', 899, 1395, 2.5, 3, 4, null],
  ['Zahnpasta Sensitiv 75 ml', 'Mundpflege', 79, 145, 6, 5, 4, null],
  ['Aufsteckbürsten 4 Stück', 'Mundpflege', 549, 899, 0.6, 1, 5, null],
  ['Zahnseide gewachst 50 m', 'Mundpflege', 59, 109, 1.5, 2, 4, null],
  ['Duschgel Meeresbrise 250 ml', 'Körperpflege', 49, 95, 8, 6, 4, null],
  ['Shampoo Repair 300 ml', 'Körperpflege', 89, 165, 5, 4, 4, null],
  ['Deo-Roller Sensitive 50 ml', 'Körperpflege', 69, 125, 5, 4, 4, null],
  ['Handcreme Urea 75 ml', 'Körperpflege', 119, 225, 2, 2, 4, null],
  ['Sonnencreme LSF 50 200 ml', 'Körperpflege', 299, 495, 0.8, 2, 5, null],
  ['Wattepads 120 Stück', 'Kosmetik', 59, 105, 3, 3, 4, null],
  ['Wimperntusche Volume', 'Kosmetik', 249, 445, 0.8, 1, 5, null],
  ['Nagellackentferner 125 ml', 'Kosmetik', 79, 135, 0.4, 1, 5, null],
  ['Vollwaschmittel 20 WL', 'Haushalt', 299, 475, 2, 3, 5, null],
  ['Spülmittel Zitrone 500 ml', 'Haushalt', 49, 95, 4, 4, 5, null],
  ['Küchenrolle 4×64 Blatt', 'Haushalt', 159, 255, 4, 4, 5, null],
  ['Toilettenpapier 3-lagig 10 Rollen', 'Haushalt', 249, 395, 5, 5, 5, null],
  ['Müllbeutel 35 l, 40 Stück', 'Haushalt', 119, 199, 1.5, 2, 5, null],
  ['Vitamin D3 Tabletten 120 Stück', 'Gesundheit', 199, 345, 1.2, 2, 4, 720],
  ['Pflaster Sensitive 20 Stück', 'Gesundheit', 99, 175, 1, 2, 4, null],
];

const SIMULATIONSTAGE = 30;
const LETZTER_BESTELLTAG_HALTBAR = -5;
const LETZTER_BESTELLTAG_FRISCH = -1;
const FRISCH_BIS_TAGE = 30;
const LETZTER_PFLEGETAG = -3;

/** Deterministischer Zufallsgenerator (mulberry32) – gleiche Daten bei jedem Lauf. */
function zufall(startwert: number) {
  let a = startwert >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function poisson(lambda: number, r: () => number): number {
  const grenze = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= r();
  } while (p > grenze);
  return k - 1;
}

/** Interne Artikelnummer im EAN-13-Format (Präfix 2 = für den Handel reserviert) mit gültiger Prüfziffer. */
export function eanMitPruefziffer(zwoelfStellen: string): string {
  const summe = [...zwoelfStellen].reduce((s, z, i) => s + Number(z) * (i % 2 === 0 ? 1 : 3), 0);
  return zwoelfStellen + ((10 - (summe % 10)) % 10);
}

const istSonntag = (iso: string) => wochentag(iso) === 0;
const FEIERTAGE = ['01-01', '05-01', '10-03', '12-25', '12-26'];
const istGeschlossen = (iso: string) => istSonntag(iso) || FEIERTAGE.includes(iso.slice(5));
const zeitpunkt = (iso: string, stunde: number, minute: number) =>
  new Date(tagesbeginn(iso).getTime() + (stunde * 60 + minute) * 60_000);

export async function istLeer(db: Db): Promise<boolean> {
  const [z] = await db.select({ anzahl: sql<number>`count(*)::int` }).from(artikel);
  return Number(z?.anzahl ?? 0) === 0;
}

interface SimCharge {
  id: number;
  artikelId: number;
  menge: number;
  mhd: string | null;
  eingangsdatum: string;
  rabattProzent: number;
}

export async function seed(db: Db, jetzt: Date) {
  const heute = isoDatum(jetzt);
  const r = zufall(20260330);

  const artikelZeilen = KATALOG.map(([name, kategorie, ek, vk, , sicherheit, lieferzeit, haltbarkeit], i) => ({
    id: i + 1,
    ean: eanMitPruefziffer(
      `2${String(1000 + i).padStart(5, '0')}${String((i * 7919 + 4711) % 1_000_000).padStart(6, '0')}`,
    ),
    name,
    kategorie,
    einkaufspreisCent: ek,
    verkaufspreisCent: vk,
    sicherheitsbestand: sicherheit,
    lieferzeitTage: lieferzeit,
    haltbarkeitTage: haltbarkeit,
  }));
  const rate = new Map(KATALOG.map((k, i) => [i + 1, k[4]]));

  const chargen: SimCharge[] = [];
  const bewegungen: Omit<typeof lagerbewegung.$inferInsert, 'einkaufspreisCent' | 'erloesCent'>[] = [];
  const bestellungen: { id: number; status: 'OFFEN' | 'GELIEFERT'; erstelltAm: Date; geliefertAm: Date | null }[] = [];
  const positionen: { bestellungId: number; artikelId: number; menge: number; ankunft: string }[] = [];

  const neueCharge = (artikelId: number, menge: number, mhd: string | null, eingang: string) => {
    const c = { id: chargen.length + 1, artikelId, menge, mhd, eingangsdatum: eingang, rabattProzent: 0 };
    chargen.push(c);
    return c;
  };

  // Anfangsbestand vor Beginn der Simulation
  const start = plusTage(heute, -SIMULATIONSTAGE);
  for (const a of artikelZeilen) {
    const tv = rate.get(a.id)!;
    const ziel = berechneDisposition({ ...a, tagesverbrauch: tv, bestand: 0, offeneMenge: 0 }).zielbestand;
    const mhd =
      a.haltbarkeitTage === null
        ? null
        : plusTage(start, Math.max(2, Math.round(a.haltbarkeitTage * (0.4 + r() * 0.5))));
    const c = neueCharge(a.id, Math.max(ziel, 3), mhd, plusTage(start, -2));
    bewegungen.push({
      artikelId: a.id,
      chargeId: c.id,
      typ: 'EINGANG',
      menge: c.menge,
      grund: 'Anfangsbestand',
      zeitpunkt: zeitpunkt(c.eingangsdatum, 7, 0),
    });
  }

  for (let offset = -SIMULATIONSTAGE; offset <= -1; offset++) {
    const tag = plusTage(heute, offset);
    if (istGeschlossen(tag)) continue; // Sonn- und Feiertage geschlossen

    // 1. Lieferungen, die heute ankommen
    for (const p of positionen.filter((p) => p.ankunft === tag)) {
      const a = artikelZeilen[p.artikelId - 1]!;
      // Lieferanten liefern mit 55–100 % Restlaufzeit
      const mhd =
        a.haltbarkeitTage === null
          ? null
          : plusTage(tag, Math.max(2, Math.round(a.haltbarkeitTage * (0.55 + r() * 0.45))));
      const c = neueCharge(a.id, p.menge, mhd, tag);
      bewegungen.push({
        artikelId: a.id,
        chargeId: c.id,
        typ: 'EINGANG',
        menge: p.menge,
        grund: `Lieferung zu Bestellung #${p.bestellungId}`,
        zeitpunkt: zeitpunkt(tag, 7, 15),
      });
      const b = bestellungen.find((b) => b.id === p.bestellungId)!;
      b.status = 'GELIEFERT';
      b.geliefertAm = zeitpunkt(tag, 7, 15);
    }

    // 2. Rabatte nach Regeln setzen (morgens)
    if (offset <= LETZTER_PFLEGETAG) {
      for (const c of chargen) {
        if (c.menge > 0)
          c.rabattProzent = Math.max(c.rabattProzent, rabattVorschlag(c.mhd, tag, STANDARD_RABATTREGELN));
      }
    }

    // 3. Verkäufe (FEFO); samstags mehr Kundschaft
    const faktor = (7 / 6) * (wochentag(tag) === 6 ? 1.3 : 0.94);
    for (const a of artikelZeilen) {
      const nachfrage = poisson(rate.get(a.id)! * faktor, r);
      for (let kunde = 0; kunde < nachfrage; kunde++) {
        const eigene = chargen.filter((c) => c.artikelId === a.id);
        const plan = planeEntnahme(eigene, 1, tag);
        if (!plan.ok) break; // ausverkauft
        const { chargeId } = plan.entnahmen[0]!;
        const c = chargen[chargeId - 1]!;
        c.menge -= 1;
        bewegungen.push({
          artikelId: a.id,
          chargeId,
          typ: 'VERKAUF',
          menge: 1,
          rabattProzent: c.rabattProzent,
          zeitpunkt: zeitpunkt(tag, 8 + Math.floor(r() * 12), Math.floor(r() * 60)),
        });
      }
    }

    // 4. Abends: Abgelaufenes abschreiben, gelegentlich Bruch
    if (offset <= LETZTER_PFLEGETAG) {
      for (const c of chargen) {
        if (c.menge > 0 && c.mhd !== null && restTage(c.mhd, tag) <= 0) {
          bewegungen.push({
            artikelId: c.artikelId,
            chargeId: c.id,
            typ: 'ABSCHRIFT',
            menge: c.menge,
            grund: 'MHD abgelaufen',
            zeitpunkt: zeitpunkt(tag, 20, 10),
          });
          c.menge = 0;
        } else if (c.menge > 0 && r() < 0.004) {
          bewegungen.push({
            artikelId: c.artikelId,
            chargeId: c.id,
            typ: 'ABSCHRIFT',
            menge: 1,
            grund: 'Beschädigt',
            zeitpunkt: zeitpunkt(tag, 17, 30),
          });
          c.menge -= 1;
        }
      }
    }

    // 5. Nachbestellen (Bestellpunktverfahren)
    {
      const heuteBestellt: { artikelId: number; menge: number; ankunft: string }[] = [];
      for (const a of artikelZeilen) {
        const frisch = a.haltbarkeitTage !== null && a.haltbarkeitTage <= FRISCH_BIS_TAGE;
        if (offset > (frisch ? LETZTER_BESTELLTAG_FRISCH : LETZTER_BESTELLTAG_HALTBAR)) continue;
        const verkaufbar = chargen
          .filter((c) => c.artikelId === a.id && c.menge > 0 && (c.mhd === null || restTage(c.mhd, tag) > 0))
          .reduce((s, c) => s + c.menge, 0);
        const offen = positionen
          .filter((p) => p.artikelId === a.id && bestellungen.find((b) => b.id === p.bestellungId)!.status === 'OFFEN')
          .reduce((s, p) => s + p.menge, 0);
        const d = berechneDisposition({
          ...a,
          tagesverbrauch: rate.get(a.id)!,
          bestand: verkaufbar,
          offeneMenge: offen,
        });
        if (d.bestellen) {
          let ankunft = plusTage(tag, Math.max(1, a.lieferzeitTage));
          while (istGeschlossen(ankunft)) ankunft = plusTage(ankunft, 1);
          heuteBestellt.push({ artikelId: a.id, menge: d.bestellmenge, ankunft });
        }
      }
      if (heuteBestellt.length > 0) {
        const id = bestellungen.length + 1;
        bestellungen.push({ id, status: 'OFFEN', erstelltAm: zeitpunkt(tag, 19, 0), geliefertAm: null });
        positionen.push(...heuteBestellt.map((p) => ({ ...p, bestellungId: id })));
      }
    }
  }

  // ---------- In die Datenbank schreiben ----------
  await db.transaction(async (tx) => {
    await tx.insert(artikel).values(artikelZeilen);
    for (const teil of stuecke(chargen, 500)) await tx.insert(charge).values(teil);
    const mitPreisen = bewegungen.map((b) => {
      const a = artikelZeilen[b.artikelId - 1]!;
      const erloesCent = b.typ === 'VERKAUF' ? preisNachRabatt(a.verkaufspreisCent, b.rabattProzent ?? 0) : null;
      return { ...b, einkaufspreisCent: a.einkaufspreisCent, erloesCent };
    });
    for (const teil of stuecke(mitPreisen, 500)) await tx.insert(lagerbewegung).values(teil);
    if (bestellungen.length > 0) await tx.insert(bestellung).values(bestellungen);
    if (positionen.length > 0) {
      await tx.insert(bestellposition).values(positionen.map(({ ankunft: _, ...p }) => p));
    }
    await tx.insert(rabattregel).values(STANDARD_RABATTREGELN);
    // Sequenzen hinter die explizit vergebenen IDs setzen
    for (const tabelle of ['artikel', 'charge', 'bestellung']) {
      await tx.execute(
        sql.raw(
          `SELECT setval(pg_get_serial_sequence('${tabelle}', 'id'), COALESCE((SELECT MAX(id) FROM ${tabelle}), 1))`,
        ),
      );
    }
  });

  return {
    artikel: artikelZeilen.length,
    chargen: chargen.length,
    bewegungen: bewegungen.length,
    bestellungen: bestellungen.length,
  };
}

/** Leert alle Tabellen (für `npm run seed`). */
export async function leereDatenbank(db: Db) {
  await db.execute(
    sql`TRUNCATE lagerbewegung, bestellposition, bestellung, charge, artikel, rabattregel RESTART IDENTITY CASCADE`,
  );
}

function stuecke<T>(liste: T[], groesse: number): T[][] {
  const ergebnis: T[][] = [];
  for (let i = 0; i < liste.length; i += groesse) ergebnis.push(liste.slice(i, i + groesse));
  return ergebnis;
}
