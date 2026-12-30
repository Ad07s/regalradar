-- Offene Bestellungen können storniert werden. Sie bleiben gespeichert, damit nachvollziehbar ist, was passiert ist.

ALTER TABLE bestellung DROP CONSTRAINT bestellung_status_check;
ALTER TABLE bestellung ADD CONSTRAINT bestellung_status_check
    CHECK (status IN ('OFFEN', 'GELIEFERT', 'STORNIERT'));
ALTER TABLE bestellung ADD COLUMN storniert_am TIMESTAMPTZ;
CREATE INDEX idx_bestellposition_bestellung ON bestellposition(bestellung_id);
