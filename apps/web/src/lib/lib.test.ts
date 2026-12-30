import { describe, expect, it } from 'vitest';
import { ean13Muster } from './barcode.ts';
import { alsCsv } from './csv.ts';
import { centZuEingabe, datum, euro, euroZuCent, plusTageIso, restTageText, tagName } from './format.ts';

describe('Formatierung', () => {
  it('formatiert Cent als Euro', () => {
    expect(euro(129).replace(/\s/g, ' ')).toBe('1,29 €');
  });

  it('liest Euro-Eingaben mit Komma oder Punkt', () => {
    expect(euroZuCent('1,29')).toBe(129);
    expect(euroZuCent('2.5')).toBe(250);
    expect(euroZuCent('3')).toBe(300);
    expect(euroZuCent('1,299')).toBeNull();
    expect(euroZuCent('abc')).toBeNull();
    expect(euroZuCent(centZuEingabe(1995))).toBe(1995);
  });

  it('formatiert Datum und Resttage', () => {
    expect(datum('2026-03-10')).toBe('10.03.');
    expect(datum('2026-03-10', true)).toBe('10.03.2026');
    expect(restTageText(0)).toBe('läuft heute ab');
    expect(restTageText(-3)).toBe('seit 3 Tagen abgelaufen');
    expect(tagName('2026-03-10', 0)).toBe('Heute');
    expect(tagName('2026-03-13', 3)).toBe('Freitag');
    expect(plusTageIso('2026-02-27', 2)).toBe('2026-03-01');
  });
});

describe('Barcode', () => {
  it('erzeugt das Strichmuster der EAN 4003994155486', () => {
    expect(ean13Muster('4003994155486')).toBe(
      '101' +
        '0001101' + // 0
        '0100111' + // 0
        '0111101' + // 3
        '0001011' + // 9
        '0010111' + // 9
        '0011101' + // 4
        '01010' +
        '1100110' + // 1
        '1001110' + // 5
        '1001110' + // 5
        '1011100' + // 4
        '1001000' + // 8
        '1010000' + // 6
        '101',
    );
  });

  it('kennt nur 12- und 13-stellige Nummern', () => {
    expect(ean13Muster('96385074')).toBeNull();
    expect(ean13Muster('036000291452')).toHaveLength(95);
  });
});

describe('CSV', () => {
  it('schreibt Zahlen mit Komma und maskiert Sonderzeichen', () => {
    expect(alsCsv(['Name', 'Preis'], [['Tuch; "weich"', 1.5]])).toBe('Name;Preis\r\n"Tuch; ""weich""";1,5');
  });

  it('entschärft Zellen, die Excel als Formel ausführen würde', () => {
    expect(alsCsv(['Name'], [['=1+1']])).toBe("Name\r\n'=1+1");
  });
});
