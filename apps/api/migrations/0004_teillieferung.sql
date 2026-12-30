-- Geliefert wird nicht immer genau das, was bestellt war. NULL = noch nicht geliefert.

ALTER TABLE bestellposition ADD COLUMN gelieferte_menge INTEGER CHECK (gelieferte_menge >= 0);

UPDATE bestellposition p
SET gelieferte_menge = p.menge
FROM bestellung b
WHERE b.id = p.bestellung_id AND b.status = 'GELIEFERT';
