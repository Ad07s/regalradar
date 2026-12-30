// Simuliert mehrere Monate Filialbetrieb als Testdaten: Lieferungen, Verkäufe nach FEFO, Rabatte,
// Abschriften und Nachbestellungen. Dabei rechnen dieselben Fachfunktionen wie in der echten App,
// deshalb sind die Daten in sich stimmig.
//
// Damit es in der Demo etwas zu tun gibt, läuft die Filiale nicht perfekt: Frischware wurde nach Gefühl
// und damit oft zu großzügig bestellt, und in den letzten Tagen sind Rabatte, Abschriften und
// Nachbestellungen liegen geblieben.

import { isoDatum, plusTage, tagesbeginn, wochentag } from '../domain/datum.ts';
import { berechneDisposition } from '../domain/disposition.ts';
import { planeEntnahme } from '../domain/fefo.ts';
import { preisNachRabatt, rabattVorschlag, restTage, STANDARD_RABATTREGELN } from '../domain/mhd.ts';
import { prognostiziereRest } from '../domain/prognose.ts';
import { KATALOG } from './katalog.ts';
import type { bestellposition, bestellung, charge, lagerbewegung } from './schema.ts';

const SIMULATIONSTAGE = 90;
const LETZTER_RABATTTAG = -1;
const LETZTER_ABSCHRIFTTAG = -2;
const LETZTER_BESTELLTAG_HALTBAR = -2;
/** Artikel mit höchstens so vielen Tagen Haltbarkeit gelten als Frischware und werden täglich disponiert. */
const FRISCH_BIS_TAGE = 30;
const OEFFNUNG = { von: 8, bis: 20 };
const BRUCH_WAHRSCHEINLICHKEIT = 0.01;
/** Frischware wird in der Simulation um bis zu diesen Faktor zu großzügig bestellt. */
const MAX_UEBERBESTELLUNG = 2.6;

type Artikel = (typeof KATALOG)[number]['artikel'];
type Charge = Required<typeof charge.$inferInsert>;
type Bewegung = typeof lagerbewegung.$inferInsert;
type Bestellung = Omit<Required<typeof bestellung.$inferInsert>, 'storniertAm'>;
type Position = typeof bestellposition.$inferInsert;
interface OffenePosition {
  bestellungId: number;
  artikel: Artikel;
  menge: number;
  ankunft: string;
  position: Position;
}

/** Restposten, die unabhängig von der Simulation im Regal stehen */
const KURZES_MHD = [
  { name: 'Smoothie Mango 250 ml', menge: 6, restTage: -1, rabattProzent: 50 },
  { name: 'Hummus Klassik 200 g', menge: 11, restTage: 0, rabattProzent: 50 },
  { name: 'Skyr Vanille 450 g', menge: 24, restTage: 1, rabattProzent: 0 },
  { name: 'Frischkäse Kräuter 200 g', menge: 19, restTage: 2, rabattProzent: 30 },
  { name: 'Tofu Natur 400 g', menge: 22, restTage: 3, rabattProzent: 0 },
  { name: 'Bio-Joghurt Natur 500 g', menge: 64, restTage: 4, rabattProzent: 20 },
];

const istFrisch = (a: Artikel) => a.haltbarkeitTage !== null && a.haltbarkeitTage <= FRISCH_BIS_TAGE;
const FEIERTAGE = ['01-01', '01-06', '05-01', '10-03', '11-01', '12-25', '12-26'];
const istGeschlossen = (tag: string) => wochentag(tag) === 0 || FEIERTAGE.includes(tag.slice(5));
const uhrzeit = (tag: string, stunde: number, minute: number) =>
  new Date(tagesbeginn(tag).getTime() + (stunde * 60 + minute) * 60_000);

export function simuliere(jetzt: Date) {
  const heute = isoDatum(jetzt);
  const zufall = zufallsgenerator(20260330);

  const chargen: Charge[] = [];
  const chargenJeArtikel = new Map<number, Charge[]>(KATALOG.map(({ artikel }) => [artikel.id, []]));
  const bewegungen: Bewegung[] = [];
  const bestellungen: Bestellung[] = [];
  const positionen: Position[] = [];
  let unterwegs: OffenePosition[] = [];

  function lagereEin(a: Artikel, menge: number, mhd: string | null, tag: string, grund: string) {
    const c = { id: chargen.length + 1, artikelId: a.id, menge, mhd, eingangsdatum: tag, rabattProzent: 0 };
    chargen.push(c);
    chargenJeArtikel.get(a.id)!.push(c);
    const { einkaufspreisCent } = a;
    bewegungen.push({
      artikelId: a.id,
      chargeId: c.id,
      typ: 'EINGANG',
      menge,
      einkaufspreisCent,
      grund,
      zeitpunkt: uhrzeit(tag, 7, 15),
    });
  }

  function schreibeAb(a: Artikel, c: Charge, menge: number, grund: string, zeitpunkt: Date) {
    c.menge -= menge;
    const { einkaufspreisCent } = a;
    bewegungen.push({ artikelId: a.id, chargeId: c.id, typ: 'ABSCHRIFT', menge, einkaufspreisCent, grund, zeitpunkt });
  }

  function nimmLieferungenAn(tag: string) {
    for (const p of unterwegs.filter((p) => p.ankunft === tag)) {
      // Lieferanten liefern mit 60–100 % Restlaufzeit
      const laufzeit = p.artikel.haltbarkeitTage && Math.round(p.artikel.haltbarkeitTage * (0.6 + zufall() * 0.4));
      const mhd = laufzeit === null ? null : plusTage(tag, Math.max(2, laufzeit));
      lagereEin(p.artikel, p.menge, mhd, tag, `Lieferung zu Bestellung #${p.bestellungId}`);
      const b = bestellungen[p.bestellungId - 1]!;
      b.status = 'GELIEFERT';
      b.geliefertAm = uhrzeit(tag, 7, 15);
      p.position.gelieferteMenge = p.menge;
    }
    unterwegs = unterwegs.filter((p) => p.ankunft !== tag);
  }

  function setzeRabatte(tag: string) {
    for (const { artikel, verkaufProTag } of KATALOG) {
      const vorhanden = chargenJeArtikel.get(artikel.id)!.filter((c) => c.menge > 0);
      const rest = prognostiziereRest(vorhanden, verkaufProTag, tag);
      for (const c of vorhanden) {
        if (rest.get(c.id) === 0) continue; // verkauft sich ohne Rabatt
        c.rabattProzent = Math.max(c.rabattProzent, rabattVorschlag(c.mhd, tag, STANDARD_RABATTREGELN));
      }
    }
  }

  /** Kundschaft kauft einzeln, samstags mehr. Heute nur bis zur aktuellen Uhrzeit. */
  function verkaufe(tag: string) {
    const andrang = (7 / 6) * (wochentag(tag) === 6 ? 1.3 : 0.94);
    for (const { artikel: a, verkaufProTag } of KATALOG) {
      const nachfrage = poisson(verkaufProTag * andrang, zufall);
      for (let i = 0; i < nachfrage; i++) {
        const stunde = OEFFNUNG.von + Math.floor(zufall() * (OEFFNUNG.bis - OEFFNUNG.von));
        const zeitpunkt = uhrzeit(tag, stunde, Math.floor(zufall() * 60));
        if (zeitpunkt > jetzt) continue;
        const plan = planeEntnahme(chargenJeArtikel.get(a.id)!, 1, tag);
        if (!plan.ok) break; // ausverkauft
        const c = chargen[plan.entnahmen[0]!.chargeId - 1]!;
        c.menge -= 1;
        bewegungen.push({
          artikelId: a.id,
          chargeId: c.id,
          typ: 'VERKAUF',
          menge: 1,
          rabattProzent: c.rabattProzent,
          einkaufspreisCent: a.einkaufspreisCent,
          erloesCent: preisNachRabatt(a.verkaufspreisCent, c.rabattProzent),
          zeitpunkt,
        });
      }
    }
  }

  function raeumeAuf(tag: string) {
    for (const { artikel: a } of KATALOG) {
      for (const c of chargenJeArtikel.get(a.id)!) {
        if (c.menge === 0) continue;
        if (c.mhd !== null && restTage(c.mhd, tag) <= 0) {
          schreibeAb(a, c, c.menge, 'MHD abgelaufen', uhrzeit(tag, 20, 10));
        } else if (zufall() < BRUCH_WAHRSCHEINLICHKEIT) {
          schreibeAb(a, c, 1, zufall() < 0.7 ? 'Beschädigt' : 'Verdorben', uhrzeit(tag, 17, 30));
        }
      }
    }
  }

  function bestelleNach(tag: string, kommtInFrage: (a: Artikel) => boolean, hoechstens = KATALOG.length) {
    const bestellt: OffenePosition[] = [];
    const bestellungId = bestellungen.length + 1;
    for (const { artikel: a, verkaufProTag } of KATALOG) {
      if (bestellt.length === hoechstens || !kommtInFrage(a)) continue;
      const bestand = chargenJeArtikel
        .get(a.id)!
        .filter((c) => c.mhd === null || restTage(c.mhd, tag) > 0)
        .reduce((s, c) => s + c.menge, 0);
      const offeneMenge = unterwegs.filter((p) => p.artikel === a).reduce((s, p) => s + p.menge, 0);
      const d = berechneDisposition({ ...a, tagesverbrauch: verkaufProTag, bestand, offeneMenge });
      if (!d.bestellen) continue;
      let ankunft = plusTage(tag, a.lieferzeitTage);
      while (istGeschlossen(ankunft)) ankunft = plusTage(ankunft, 1);
      const faktor = istFrisch(a) ? 1 + zufall() * (MAX_UEBERBESTELLUNG - 1) : 1;
      const menge = Math.round(d.bestellmenge * faktor);
      const position = { bestellungId, artikelId: a.id, menge, gelieferteMenge: null };
      bestellt.push({ bestellungId, artikel: a, menge, ankunft, position });
    }
    if (bestellt.length === 0) return;
    bestellungen.push({ id: bestellungId, status: 'OFFEN', erstelltAm: uhrzeit(tag, 19, 0), geliefertAm: null });
    positionen.push(...bestellt.map((p) => p.position));
    unterwegs.push(...bestellt);
  }

  // Anfangsbestand
  const start = plusTage(heute, -SIMULATIONSTAGE);
  for (const { artikel: a, verkaufProTag } of KATALOG) {
    const { zielbestand } = berechneDisposition({ ...a, tagesverbrauch: verkaufProTag, bestand: 0, offeneMenge: 0 });
    const laufzeit = a.haltbarkeitTage && Math.max(2, Math.round(a.haltbarkeitTage * (0.4 + zufall() * 0.5)));
    const mhd = laufzeit === null ? null : plusTage(start, laufzeit);
    lagereEin(a, Math.max(zielbestand, 3), mhd, plusTage(start, -1), 'Anfangsbestand');
  }

  // Tag für Tag durchspielen; der heutige Tag läuft noch (keine Lieferung, kein Aufräumen)
  for (let offset = -SIMULATIONSTAGE; offset <= 0; offset++) {
    const tag = plusTage(heute, offset);
    if (istGeschlossen(tag)) continue;
    if (offset < 0) nimmLieferungenAn(tag);
    if (offset <= LETZTER_RABATTTAG) setzeRabatte(tag);
    verkaufe(tag);
    if (offset <= LETZTER_ABSCHRIFTTAG) raeumeAuf(tag);
    if (offset < 0) bestelleNach(tag, (a) => istFrisch(a) || offset <= LETZTER_BESTELLTAG_HALTBAR);
  }

  // Damit die Demo an jedem Tag des Jahres etwas zeigt: eine offene Bestellung und Ware mit kurzem MHD
  bestelleNach(plusTage(heute, -1), (a) => !istFrisch(a), 4);
  for (const { name, menge, restTage, rabattProzent } of KURZES_MHD) {
    const a = KATALOG.find((k) => k.artikel.name === name)!.artikel;
    lagereEin(a, menge, plusTage(heute, restTage), plusTage(heute, -4), 'Restposten aus dem Zentrallager');
    chargen.at(-1)!.rabattProzent = rabattProzent;
  }

  return {
    artikel: KATALOG.map((k) => ({ ...k.artikel, angelegtAm: start })),
    chargen,
    bewegungen,
    bestellungen,
    positionen,
  };
}

/** Deterministischer Zufallsgenerator (mulberry32) – gleiche Daten bei jedem Lauf. */
function zufallsgenerator(startwert: number) {
  let a = startwert >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Zufällige Anzahl von Käufen bei durchschnittlich `lambda` pro Tag. */
function poisson(lambda: number, zufall: () => number): number {
  const grenze = Math.exp(-lambda);
  let anzahl = 0;
  for (let p = zufall(); p > grenze; p *= zufall()) anzahl++;
  return anzahl;
}
