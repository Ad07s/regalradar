-- Inventur: Weicht die gezählte Menge vom Buchbestand ab, wird die Differenz als KORREKTUR gebucht.
-- Nur Korrekturen dürfen negativ sein (Fehlbestand), alle anderen Mengen bleiben positiv.

ALTER TABLE lagerbewegung DROP CONSTRAINT lagerbewegung_typ_check;
ALTER TABLE lagerbewegung ADD CONSTRAINT lagerbewegung_typ_check
    CHECK (typ IN ('EINGANG', 'VERKAUF', 'ABSCHRIFT', 'KORREKTUR'));

ALTER TABLE lagerbewegung DROP CONSTRAINT lagerbewegung_menge_check;
ALTER TABLE lagerbewegung ADD CONSTRAINT lagerbewegung_menge_check
    CHECK (menge > 0 OR (typ = 'KORREKTUR' AND menge < 0));
