-- Artikel können ausgelistet werden (nicht mehr nachbestellen), ohne ihre Historie zu verlieren.
ALTER TABLE artikel ADD COLUMN aktiv BOOLEAN NOT NULL DEFAULT TRUE;

-- Seit wann es den Artikel gibt. Ohne diese Angabe würde der Verbrauch neuer Artikel unterschätzt,
-- weil ihre wenigen Verkaufstage auf 30 Tage verteilt werden.
ALTER TABLE artikel ADD COLUMN angelegt_am DATE;
UPDATE artikel a
SET angelegt_am = coalesce((SELECT min(zeitpunkt)::date FROM lagerbewegung b WHERE b.artikel_id = a.id), CURRENT_DATE);
ALTER TABLE artikel ALTER COLUMN angelegt_am SET NOT NULL;
