# Fachlogik – die Formeln hinter der App

Alle Berechnungen sind *reine Funktionen* in [`apps/api/src/domain/`](../apps/api/src/domain/) und mit Unit-Tests abgesichert. Reine Funktion heißt: gleiche Eingabe → gleiche Ausgabe, kein Datenbankzugriff. Dadurch lassen sie sich leicht testen.

## 1. Durchschnittlicher Tagesverbrauch

```
Tagesverbrauch = verkaufte Menge der letzten 30 Tage / 30
```

## 2. Meldebestand (Bestellpunktverfahren)

Wann muss ich spätestens bestellen, damit die Ware ankommt, bevor das Regal leer ist?

```
Meldebestand = ⌈Tagesverbrauch × Lieferzeit⌉ + Sicherheitsbestand
```

Beispiel: 4 Stück/Tag, 3 Tage Lieferzeit, Sicherheitsbestand 6 → Meldebestand = 12 + 6 = **18**.

## 3. Bestellvorschlag

Ein Vorschlag entsteht, wenn der **verfügbare Bestand** (Lagerbestand + bereits bestellte, noch nicht gelieferte Menge) den Meldebestand erreicht oder unterschreitet.

```
Zielbestand  = ⌈Tagesverbrauch × (Lieferzeit + Bestellzyklus)⌉ + Sicherheitsbestand
Bestellmenge = Zielbestand − verfügbarer Bestand
```

Der Bestellzyklus ist normalerweise 7 Tage (einmal pro Woche wird bestellt). So reicht die Ware bis zur nächsten Lieferung. Frischware wird öfter und in kleineren Mengen bestellt: spätestens nach einem Drittel ihrer Haltbarkeit (Brot mit 5 Tagen täglich, Joghurt mit 14 Tagen alle 4 Tage).

**Bei MHD-Artikeln** wird die Bestellmenge zusätzlich begrenzt: Wir bestellen höchstens so viel, wie wir innerhalb der Haltbarkeit verkaufen können. Sonst bestellen wir uns die Abschrift von morgen.

```
Restbestand bei Lieferung = max(0, verfügbarer Bestand − Tagesverbrauch × Lieferzeit)
Obergrenze                = Tagesverbrauch × Haltbarkeit − Restbestand bei Lieferung
```

Der Restbestand wird abgezogen, weil ältere Ware wegen FEFO zuerst verkauft wird – die neue Ware muss so lange warten.

## 4. FEFO – First Expired, First Out

Beim Verkauf wird die Menge von der Charge mit dem **frühesten MHD** abgebucht. Ist sie leer, geht es mit der nächsten weiter. Chargen ohne MHD (Non-Food) werden nach Eingangsdatum behandelt (FIFO).

## 5. MHD-Status (Ampel)

| Resttage bis MHD | Status | Farbe |
|---|---|---|
| < 0 | abgelaufen | grau/rot – abschreiben |
| 0 – 2 | kritisch | rot |
| 3 – 5 | bald | gelb |
| > 5 | ok | grün |

## 6. Rabattvorschlag

Konfigurierbare Regeln (Standard):

| Resttage ≤ | Rabatt |
|---|---|
| 1 | 50 % |
| 3 | 30 % |
| 5 | 20 % |

Es gilt die erste Regel, deren Grenze passt (kleinste Resttage zuerst).

## 7. ABC-Analyse

Artikel werden nach ihrem **Umsatz der letzten 30 Tage** absteigend sortiert und die Umsatzanteile kumuliert:

- **A**: die Artikel, die zusammen die ersten 80 % des Umsatzes bringen
- **B**: die nächsten 15 % (bis 95 %)
- **C**: der Rest

Typisches Ergebnis: Wenige A-Artikel bringen den Großteil des Umsatzes – um die muss man sich am meisten kümmern.

## 8. Kennzahlen im Dashboard

| Kennzahl | Berechnung |
|---|---|
| Bestandswert | Σ (Chargenmenge × Einkaufspreis) |
| Abschrift (30 T.) | Σ (abgeschriebene Menge × Einkaufspreis) |
| **Vermiedene Abschrift (30 T.)** | Σ (rabattiert verkaufte Menge × Einkaufspreis) – diese Ware wäre sonst im Müll gelandet |
| Abschriftquote | Abschriftwert / (Abschriftwert + Wareneinsatz der Verkäufe) |
