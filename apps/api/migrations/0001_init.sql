-- RegalRadar – Initiales Schema
-- Geldbeträge in Cent (INTEGER), Datumswerte als DATE, Zeitpunkte als TIMESTAMPTZ.

CREATE TABLE artikel (
    id                  SERIAL PRIMARY KEY,
    ean                 TEXT    NOT NULL UNIQUE,
    name                TEXT    NOT NULL,
    kategorie           TEXT    NOT NULL,
    einkaufspreis_cent  INTEGER NOT NULL CHECK (einkaufspreis_cent >= 0),
    verkaufspreis_cent  INTEGER NOT NULL CHECK (verkaufspreis_cent >= 0),
    sicherheitsbestand  INTEGER NOT NULL DEFAULT 0 CHECK (sicherheitsbestand >= 0),
    lieferzeit_tage     INTEGER NOT NULL DEFAULT 2 CHECK (lieferzeit_tage >= 0),
    -- NULL = Artikel ohne Mindesthaltbarkeitsdatum (z. B. Zahnpasta)
    haltbarkeit_tage    INTEGER CHECK (haltbarkeit_tage > 0)
);

CREATE TABLE charge (
    id              SERIAL PRIMARY KEY,
    artikel_id      INTEGER NOT NULL REFERENCES artikel(id),
    menge           INTEGER NOT NULL CHECK (menge >= 0),
    mhd             DATE,
    eingangsdatum   DATE    NOT NULL,
    rabatt_prozent  INTEGER NOT NULL DEFAULT 0 CHECK (rabatt_prozent BETWEEN 0 AND 90)
);
CREATE INDEX idx_charge_artikel ON charge(artikel_id) WHERE menge > 0;

CREATE TABLE lagerbewegung (
    id              SERIAL PRIMARY KEY,
    artikel_id      INTEGER NOT NULL REFERENCES artikel(id),
    charge_id       INTEGER REFERENCES charge(id),
    typ             TEXT    NOT NULL CHECK (typ IN ('EINGANG', 'VERKAUF', 'ABSCHRIFT')),
    menge           INTEGER NOT NULL CHECK (menge > 0),
    rabatt_prozent  INTEGER NOT NULL DEFAULT 0,
    grund           TEXT,
    zeitpunkt       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_bewegung_zeitpunkt ON lagerbewegung(zeitpunkt);
CREATE INDEX idx_bewegung_artikel ON lagerbewegung(artikel_id);

CREATE TABLE bestellung (
    id            SERIAL PRIMARY KEY,
    status        TEXT NOT NULL DEFAULT 'OFFEN' CHECK (status IN ('OFFEN', 'GELIEFERT')),
    erstellt_am   TIMESTAMPTZ NOT NULL DEFAULT now(),
    geliefert_am  TIMESTAMPTZ
);

CREATE TABLE bestellposition (
    id             SERIAL PRIMARY KEY,
    bestellung_id  INTEGER NOT NULL REFERENCES bestellung(id) ON DELETE CASCADE,
    artikel_id     INTEGER NOT NULL REFERENCES artikel(id),
    menge          INTEGER NOT NULL CHECK (menge > 0)
);

CREATE TABLE rabattregel (
    id              SERIAL PRIMARY KEY,
    max_rest_tage   INTEGER NOT NULL UNIQUE CHECK (max_rest_tage >= 0),
    rabatt_prozent  INTEGER NOT NULL CHECK (rabatt_prozent BETWEEN 1 AND 90)
);
