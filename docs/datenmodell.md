# Datenmodell

```mermaid
erDiagram
    ARTIKEL ||--o{ CHARGE : "hat"
    ARTIKEL ||--o{ LAGERBEWEGUNG : "wird bewegt"
    CHARGE  ||--o{ LAGERBEWEGUNG : "betrifft"
    BESTELLUNG ||--|{ BESTELLPOSITION : "enthält"
    ARTIKEL ||--o{ BESTELLPOSITION : "wird bestellt"

    ARTIKEL {
        int id PK
        text ean UK
        text name
        text kategorie
        int einkaufspreis_cent
        int verkaufspreis_cent
        int sicherheitsbestand
        int lieferzeit_tage
        int haltbarkeit_tage "null = kein MHD"
        bool aktiv "false = ausgelistet"
        date angelegt_am
    }
    CHARGE {
        int id PK
        int artikel_id FK
        int menge "aktuelle Restmenge"
        date mhd "null bei Non-Food"
        date eingangsdatum
        int rabatt_prozent
    }
    LAGERBEWEGUNG {
        int id PK
        int artikel_id FK
        int charge_id FK
        text typ "EINGANG | VERKAUF | ABSCHRIFT | KORREKTUR"
        int menge "nur bei KORREKTUR auch negativ"
        int rabatt_prozent "beim Verkauf"
        int einkaufspreis_cent "zum Buchungszeitpunkt"
        int erloes_cent "kassierter Stückpreis, nur VERKAUF"
        text grund
        timestamp zeitpunkt
    }
    BESTELLUNG {
        int id PK
        text status "OFFEN | GELIEFERT | STORNIERT"
        timestamp erstellt_am
        timestamp geliefert_am
        timestamp storniert_am
    }
    BESTELLPOSITION {
        int id PK
        int bestellung_id FK
        int artikel_id FK
        int menge "bestellt"
        int gelieferte_menge "null = noch nicht geliefert"
    }
    RABATTREGEL {
        int id PK
        int max_rest_tage
        int rabatt_prozent
    }
```

## Wichtige Designentscheidungen

**Charge statt nur „Bestand“-Zahl.** Eine Zahl pro Artikel reicht für einen Lagerbestand – aber nicht für MHDs. Jede Lieferung wird deshalb als eigene *Charge* mit eigenem MHD gespeichert. Der Bestand eines Artikels ist die Summe seiner Chargen.

**Bewegungen werden nie gelöscht.** Jede Veränderung (Eingang, Verkauf, Abschrift, Inventurkorrektur) erzeugt eine Zeile in `lagerbewegung`. Daraus berechnen wir Verbrauch, ABC-Analyse und die Kennzahlen im Dashboard. Das ist das gleiche Prinzip wie ein Buchungsjournal in der Buchhaltung oder Materialbelege in SAP.

**Preise stehen zusätzlich in jeder Bewegung.** Würde man den Umsatz mit dem aktuellen Artikelpreis berechnen, würde jede Preisänderung rückwirkend alle alten Umsätze verändern. Deshalb hält jede Buchung den Einkaufspreis und den kassierten Preis fest, so wie ein Kassenbon.

**Storniert statt gelöscht.** Eine stornierte Bestellung bleibt mit eigenem Status erhalten. So lässt sich später nachvollziehen, was passiert ist.

**Preise in Cent (Integer).** Geldbeträge als Gleitkommazahl führen zu Rundungsfehlern (`0.1 + 0.2 !== 0.3`). Deshalb speichern wir Cent als Ganzzahl und formatieren erst im Frontend.

**Meldebestand wird berechnet, nicht gespeichert.** Er hängt vom tatsächlichen Verbrauch ab und ändert sich ständig. Gespeichert werden nur die Stellgrößen (Sicherheitsbestand, Lieferzeit). Die Formeln stehen in [fachlogik.md](fachlogik.md).

Das Schema entsteht aus den nummerierten SQL-Dateien in [`apps/api/migrations/`](../apps/api/migrations/). Beim Start führt das Backend alle aus, die in der Datenbank noch fehlen. Bestehende Daten bleiben erhalten; ein Test prüft das.
