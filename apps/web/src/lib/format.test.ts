import { describe, expect, it } from 'vitest';
import { datum, euro, euroZuCent, plusTageIso, restTageText } from './format.ts';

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
  });

  it('formatiert Datum und Resttage', () => {
    expect(datum('2026-03-10')).toBe('10.03.');
    expect(datum('2026-03-10', true)).toBe('10.03.2026');
    expect(restTageText(0)).toBe('läuft heute ab');
    expect(restTageText(-3)).toBe('seit 3 Tagen abgelaufen');
    expect(plusTageIso('2026-02-27', 2)).toBe('2026-03-01');
  });
});
