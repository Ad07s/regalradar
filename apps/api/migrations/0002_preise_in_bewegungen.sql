-- Preise zum Buchungszeitpunkt festhalten.
-- Bisher wurde der Umsatz mit dem aktuellen Artikelpreis berechnet. Eine Preisänderung hätte damit
-- rückwirkend alle alten Umsätze verändert.

ALTER TABLE lagerbewegung ADD COLUMN einkaufspreis_cent INTEGER;
-- tatsächlich kassierter Stückpreis nach Rabatt, nur bei Verkäufen gesetzt
ALTER TABLE lagerbewegung ADD COLUMN erloes_cent INTEGER;

UPDATE lagerbewegung b
SET einkaufspreis_cent = a.einkaufspreis_cent,
    erloes_cent = CASE WHEN b.typ = 'VERKAUF'
                       THEN round(a.verkaufspreis_cent * (100 - b.rabatt_prozent) / 100.0) END
FROM artikel a
WHERE a.id = b.artikel_id;

ALTER TABLE lagerbewegung ALTER COLUMN einkaufspreis_cent SET NOT NULL;
ALTER TABLE lagerbewegung ADD CONSTRAINT lagerbewegung_erloes_check
    CHECK ((typ = 'VERKAUF') = (erloes_cent IS NOT NULL));

-- Auswertungen filtern fast immer nach Art und Zeitraum
DROP INDEX idx_bewegung_zeitpunkt;
CREATE INDEX idx_bewegung_typ_zeitpunkt ON lagerbewegung(typ, zeitpunkt);
DROP INDEX idx_bewegung_artikel;
CREATE INDEX idx_bewegung_artikel_zeitpunkt ON lagerbewegung(artikel_id, zeitpunkt DESC);
