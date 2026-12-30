import { describe, expect, it } from 'vitest';
import { abcAnalyse } from '../src/domain/abc.ts';
import { isoDatum, plusTage, tagesbeginn, tageZwischen, wochentag } from '../src/domain/datum.ts';
import { beobachtungstage, berechneDisposition, bestellzyklus, tagesverbrauch } from '../src/domain/disposition.ts';
import { eanMitPruefziffer, istGueltigeEan } from '../src/domain/ean.ts';
import { fefoReihenfolge, planeEntnahme } from '../src/domain/fefo.ts';
import { verteileDifferenz } from '../src/domain/inventur.ts';
import {
  dringendsterStatus,
  mhdStatus,
  preisNachRabatt,
  rabattVorschlag,
  STANDARD_RABATTREGELN,
} from '../src/domain/mhd.ts';
import { prognostiziereRest } from '../src/domain/prognose.ts';

const HEUTE = '2026-03-10';

describe('Datum', () => {
  it('rechnet über Monatsgrenzen und Sommerzeit hinweg', () => {
    expect(plusTage('2026-03-28', 3)).toBe('2026-03-31');
    expect(plusTage('2026-03-31', 1)).toBe('2026-04-01');
    expect(tageZwischen('2026-03-28', '2026-04-02')).toBe(5);
    expect(tageZwischen('2026-04-02', '2026-03-28')).toBe(-5);
  });

  it('bestimmt „heute“ in deutscher Zeit, egal wo der Server steht', () => {
    expect(isoDatum(new Date('2026-03-09T23:30:00Z'))).toBe('2026-03-10'); // 00:30 Uhr Winterzeit
    expect(isoDatum(new Date('2026-07-09T22:30:00Z'))).toBe('2026-07-10'); // 00:30 Uhr Sommerzeit
  });

  it.each([
    ['2026-01-15', '2026-01-14T23:00:00.000Z'],
    ['2026-07-15', '2026-07-14T22:00:00.000Z'],
    ['2026-03-29', '2026-03-28T23:00:00.000Z'], // Tag der Umstellung auf Sommerzeit
    ['2026-10-25', '2026-10-24T22:00:00.000Z'], // Tag der Umstellung auf Winterzeit
  ])('kennt den Tagesbeginn von %s', (tag, erwartet) => {
    expect(tagesbeginn(tag).toISOString()).toBe(erwartet);
  });

  it('kennt Wochentage', () => {
    expect(wochentag('2026-03-08')).toBe(0);
    expect(wochentag('2026-03-14')).toBe(6);
  });
});

describe('EAN', () => {
  it('berechnet die Prüfziffer', () => {
    expect(eanMitPruefziffer('400638133393')).toBe('4006381333931');
    expect(eanMitPruefziffer('9638507')).toBe('96385074');
  });

  it('erkennt Tippfehler und falsche Längen', () => {
    expect(istGueltigeEan('4006381333931')).toBe(true);
    expect(istGueltigeEan('96385074')).toBe(true);
    expect(istGueltigeEan('4006381333932')).toBe(false);
    expect(istGueltigeEan('4006381333')).toBe(false);
  });
});

describe('MHD-Status', () => {
  it.each([
    [plusTage(HEUTE, -1), 'abgelaufen'],
    [HEUTE, 'kritisch'],
    [plusTage(HEUTE, 2), 'kritisch'],
    [plusTage(HEUTE, 3), 'bald'],
    [plusTage(HEUTE, 5), 'bald'],
    [plusTage(HEUTE, 6), 'ok'],
  ])('MHD %s → %s', (mhd, erwartet) => {
    expect(mhdStatus(mhd, HEUTE)).toBe(erwartet);
  });

  it('kennt Artikel ohne MHD', () => {
    expect(mhdStatus(null, HEUTE)).toBe('ohne');
  });

  it('findet den dringendsten Status', () => {
    expect(dringendsterStatus(['ok', 'bald', 'ohne'])).toBe('bald');
    expect(dringendsterStatus(['ok', 'abgelaufen', 'kritisch'])).toBe('abgelaufen');
    expect(dringendsterStatus([])).toBe('ohne');
  });
});

describe('Rabattvorschlag', () => {
  it.each([
    [0, 50],
    [1, 50],
    [2, 30],
    [3, 30],
    [5, 20],
    [6, 0],
  ])('%i Resttage → %i %%', (rest, prozent) => {
    expect(rabattVorschlag(plusTage(HEUTE, rest), HEUTE, STANDARD_RABATTREGELN)).toBe(prozent);
  });

  it('rabattiert abgelaufene Ware und Non-Food nicht', () => {
    expect(rabattVorschlag(plusTage(HEUTE, -1), HEUTE, STANDARD_RABATTREGELN)).toBe(0);
    expect(rabattVorschlag(null, HEUTE, STANDARD_RABATTREGELN)).toBe(0);
  });

  it('ist unabhängig von der Reihenfolge der Regeln', () => {
    const umgedreht = [...STANDARD_RABATTREGELN].reverse();
    expect(rabattVorschlag(plusTage(HEUTE, 1), HEUTE, umgedreht)).toBe(50);
  });

  it('rundet Preise auf ganze Cent', () => {
    expect(preisNachRabatt(199, 30)).toBe(139);
    expect(preisNachRabatt(195, 50)).toBe(98);
  });
});

describe('FEFO', () => {
  const chargen = [
    { id: 1, menge: 5, mhd: plusTage(HEUTE, 10), eingangsdatum: '2026-03-01' },
    { id: 2, menge: 3, mhd: plusTage(HEUTE, 2), eingangsdatum: '2026-03-05' },
    { id: 3, menge: 4, mhd: plusTage(HEUTE, -1), eingangsdatum: '2026-02-20' },
  ];

  it('entnimmt zuerst die Charge mit dem frühesten MHD', () => {
    const ergebnis = planeEntnahme(chargen, 4, HEUTE);
    expect(ergebnis).toEqual({
      ok: true,
      entnahmen: [
        { chargeId: 2, menge: 3 },
        { chargeId: 1, menge: 1 },
      ],
    });
  });

  it('verkauft keine abgelaufene Ware', () => {
    expect(planeEntnahme(chargen, 9, HEUTE)).toEqual({ ok: false, verfuegbar: 8 });
  });

  it('lehnt Mengen ≤ 0 ab', () => {
    expect(planeEntnahme(chargen, 0, HEUTE).ok).toBe(false);
  });

  it('behandelt Chargen ohne MHD nach Eingangsdatum (FIFO) und zuletzt', () => {
    const gemischt = [
      { id: 10, menge: 1, mhd: null, eingangsdatum: '2026-03-02' },
      { id: 11, menge: 1, mhd: null, eingangsdatum: '2026-03-01' },
      { id: 12, menge: 1, mhd: '2026-12-01', eingangsdatum: '2026-03-09' },
    ];
    expect(fefoReihenfolge(gemischt).map((c) => c.id)).toEqual([12, 11, 10]);
  });
});

describe('Disposition', () => {
  const basis = {
    tagesverbrauch: 4,
    lieferzeitTage: 3,
    sicherheitsbestand: 6,
    haltbarkeitTage: null,
    offeneMenge: 0,
  };

  it('berechnet Meldebestand und Zielbestand (Beispiel aus docs/fachlogik.md)', () => {
    const d = berechneDisposition({ ...basis, bestand: 30 });
    expect(d.meldebestand).toBe(18);
    expect(d.zielbestand).toBe(46); // 4 × (3 + 7) + 6
    expect(d.bestellen).toBe(false);
    expect(d.reichweiteTage).toBe(7);
  });

  it('schlägt die Differenz zum Zielbestand vor, sobald der Meldebestand erreicht ist', () => {
    const d = berechneDisposition({ ...basis, bestand: 18 });
    expect(d.bestellen).toBe(true);
    expect(d.bestellmenge).toBe(28);
  });

  it('berücksichtigt bereits bestellte Ware', () => {
    const d = berechneDisposition({ ...basis, bestand: 10, offeneMenge: 20 });
    expect(d.verfuegbar).toBe(30);
    expect(d.bestellen).toBe(false);
  });

  it.each([
    [null, 7],
    [300, 7],
    [14, 4],
    [5, 1],
    [1, 1],
  ])('bestellt Ware mit %s Tagen Haltbarkeit alle %i Tage', (haltbarkeit, zyklus) => {
    expect(bestellzyklus(haltbarkeit)).toBe(zyklus);
  });

  it('bestellt bei MHD-Ware nicht mehr, als in der Haltbarkeit verkauft werden kann', () => {
    const d = berechneDisposition({ ...basis, sicherheitsbestand: 30, bestand: 0, haltbarkeitTage: 5 });
    expect(d.zielbestand).toBe(46); // 4 × (3 + 1) + 30
    expect(d.bestellmenge).toBe(20); // höchstens 4 × 5
  });

  it('zieht bei MHD-Ware den Restbestand ab, der wegen FEFO zuerst verkauft wird', () => {
    // 14 verfügbar, bis zur Lieferung gehen 4 weg → 10 ältere Stück werden vor der neuen Ware verkauft
    const d = berechneDisposition({
      tagesverbrauch: 4,
      lieferzeitTage: 1,
      sicherheitsbestand: 30,
      haltbarkeitTage: 5,
      bestand: 14,
      offeneMenge: 0,
    });
    expect(d.bestellmenge).toBe(10); // 4 × 5 − 10
  });

  it('schlägt auch neue MHD-Artikel ohne Verkäufe vor (bis zum Sicherheitsbestand)', () => {
    const d = berechneDisposition({ ...basis, tagesverbrauch: 0, bestand: 0, haltbarkeitTage: 5 });
    expect(d.bestellen).toBe(true);
    expect(d.bestellmenge).toBe(6);
  });

  it('kommt mit Artikeln ohne Verkäufe zurecht', () => {
    const d = berechneDisposition({ ...basis, tagesverbrauch: tagesverbrauch(0, 30), bestand: 2 });
    expect(d.meldebestand).toBe(6);
    expect(d.bestellmenge).toBe(4);
    expect(d.reichweiteTage).toBeNull();
  });
});

describe('Beobachtungstage', () => {
  it.each([
    ['2025-01-01', 30], // lange im Sortiment
    ['2026-02-27', 12], // seit 12 Tagen, heute eingeschlossen
    ['2026-03-10', 7], // heute neu: mindestens eine Woche
  ])('Artikel vom %s → %i Tage', (angelegt, tage) => {
    expect(beobachtungstage(angelegt, HEUTE)).toBe(tage);
  });
});

describe('Absatzprognose', () => {
  const charge = (id: number, menge: number, tage: number | null) => ({
    id,
    menge,
    mhd: tage === null ? null : plusTage(HEUTE, tage),
    eingangsdatum: '2026-03-01',
  });
  const prognose = (chargen: ReturnType<typeof charge>[], proTag: number) =>
    Object.fromEntries(prognostiziereRest(chargen, proTag, HEUTE));

  it('zählt den heutigen Tag und den MHD-Tag als Verkaufstage', () => {
    expect(prognose([charge(1, 20, 2)], 5)).toEqual({ 1: 5 }); // 3 Tage × 5 = 15 verkauft
  });

  it('verkauft spätere Chargen erst, wenn frühere leer sind', () => {
    // 5 Tage × 4 = 20 Stück insgesamt bis zum zweiten MHD, davon gehen 8 auf die erste Charge
    expect(prognose([charge(2, 15, 4), charge(1, 8, 2)], 4)).toEqual({ 1: 0, 2: 3 });
  });

  it('rechnet abgelaufene Ware komplett als Rest und Ware ohne MHD nie', () => {
    expect(prognose([charge(1, 6, -1), charge(2, 9, null)], 10)).toEqual({ 1: 6, 2: 0 });
  });

  it('rechnet ohne Verkäufe mit der ganzen Menge', () => {
    expect(prognose([charge(1, 6, 10)], 0)).toEqual({ 1: 6 });
  });
});

describe('Inventurdifferenz', () => {
  const alt = { id: 1, menge: 5, mhd: null, eingangsdatum: '2026-03-01' };
  const neu = { id: 2, menge: 9, mhd: null, eingangsdatum: '2026-03-05' };

  it('zieht Fehlbestand von der ältesten Charge zuerst ab', () => {
    expect(Object.fromEntries(verteileDifferenz([neu, alt], -3))).toEqual({ 1: -3 });
    expect(Object.fromEntries(verteileDifferenz([neu, alt], -7))).toEqual({ 1: -5, 2: -2 });
  });

  it('schreibt Mehrbestand der neuesten Charge gut', () => {
    expect(Object.fromEntries(verteileDifferenz([neu, alt], 4))).toEqual({ 2: 4 });
  });
});

describe('ABC-Analyse', () => {
  it('teilt nach kumuliertem Umsatzanteil ein', () => {
    const klassen = abcAnalyse([
      { artikelId: 1, umsatzCent: 7000 },
      { artikelId: 2, umsatzCent: 1500 },
      { artikelId: 3, umsatzCent: 800 },
      { artikelId: 4, umsatzCent: 400 },
      { artikelId: 5, umsatzCent: 300 },
      { artikelId: 6, umsatzCent: 0 },
    ]);
    // Anteile davor: 0 %, 70 %, 85 %, 93 %, 97 %
    expect(Object.fromEntries(klassen)).toEqual({ 1: 'A', 2: 'A', 3: 'B', 4: 'B', 5: 'C', 6: 'C' });
  });

  it('gibt bei null Umsatz überall C', () => {
    const klassen = abcAnalyse([{ artikelId: 1, umsatzCent: 0 }]);
    expect(klassen.get(1)).toBe('C');
  });
});
