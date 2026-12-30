# Fachlogik – die Formeln hinter der App

Alle Berechnungen sind *reine Funktionen* in [`apps/api/src/domain/`](../apps/api/src/domain/) und mit Unit-Tests abgesichert. Reine Funktion heißt: gleiche Eingabe → gleiche Ausgabe, kein Datenbankzugriff. Dadurch lassen sie sich leicht testen.

## 1. Durchschnittlicher Tagesverbrauch

```
Tagesverbrauch = verkaufte Menge im Beobachtungszeitraum / Tage im Beobachtungszeitraum
```

Der Beobachtungszeitraum sind die letzten 30 Tage, heute eingeschlossen. Bei neuen Artikeln zählen nur die Tage seit der Einführung, sonst würde ihr Verbrauch unterschätzt. Mindestens sind es 7 Tage, damit ein einzelner guter Tag nicht zu einer riesigen Bestellung führt.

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

## 6. Absatzprognose und Rabattvorschlag

Ein Rabatt kostet Marge. Er lohnt sich nur für Ware, die sonst übrig bliebe. Deshalb spielt die App den Abverkauf jeder Charge in FEFO-Reihenfolge durch:

```
Verkaufstage bis zum MHD = Resttage + 1        (am MHD selbst darf noch verkauft werden)
Verkaufbar               = Tagesverbrauch × Verkaufstage − was frühere Chargen davon beanspruchen
Bleibt übrig             = Menge − Verkaufbar  (mindestens 0)
```

Beispiel: 4 Verkäufe am Tag. Charge 1 hat 8 Stück und noch 2 Resttage, Charge 2 hat 15 Stück und noch 4 Resttage. Charge 1 wird leer (3 Tage × 4 = 12 ≥ 8). Bis zum MHD von Charge 2 gehen insgesamt 5 × 4 = 20 Stück weg, davon 8 aus Charge 1. Bleiben 12 für Charge 2, also bleiben dort **3 Stück übrig**.

Bleibt nichts übrig, schlägt die App keinen Rabatt vor. Sonst gelten die einstellbaren Regeln (Standard):

| Resttage ≤ | Rabatt |
|---|---|
| 1 | 50 % |
| 3 | 30 % |
| 5 | 20 % |

Es gilt die erste Regel, deren Grenze passt (kleinste Resttage zuerst). Dass ein Rabatt die Nachfrage steigert, rechnet die Prognose bewusst nicht ein: Dafür fehlen Erfahrungswerte.

## 7. ABC-Analyse

Artikel werden nach ihrem **Umsatz der letzten 30 Tage** absteigend sortiert und die Umsatzanteile kumuliert:

- **A**: die Artikel, die zusammen die ersten 80 % des Umsatzes bringen
- **B**: die nächsten 15 % (bis 95 %)
- **C**: der Rest

Typisches Ergebnis: Wenige A-Artikel bringen den Großteil des Umsatzes – um die muss man sich am meisten kümmern.

## 8. Kennzahlen

Alle Beträge werden mit den Preisen **zum Buchungszeitpunkt** gerechnet. Eine spätere Preisänderung verändert alte Umsätze nicht.

| Kennzahl | Berechnung |
|---|---|
| Umsatz | Σ (verkaufte Menge × kassierter Preis nach Rabatt) |
| Wareneinsatz | Σ (verkaufte Menge × Einkaufspreis) |
| Rohertrag | Umsatz − Wareneinsatz − Abschriften |
| Warenwert im Lager | Σ (Chargenmenge × Einkaufspreis) |
| Abgeschrieben | Σ (abgeschriebene Menge × Einkaufspreis) |
| Abschriftquote | Abschriften / (Abschriften + Wareneinsatz) |
| Mit Rabatt noch verkauft | Σ (rabattiert verkaufte Menge × Einkaufspreis) |
| Droht abzulaufen | Σ (voraussichtlich übrige Menge × Einkaufspreis) |

„Mit Rabatt noch verkauft“ ist eine Obergrenze für die vermiedene Abschrift: Ein Teil dieser Ware wäre vielleicht auch ohne Rabatt verkauft worden.

Die Auswertung vergleicht mit dem gleich langen Zeitraum davor, aber nur, wenn dieser vollständig erfasst ist.

## 9. Inventur

Gezählt wird, was man im Regal unterscheiden kann: Artikel und MHD. Dahinter können mehrere Lieferungen (Chargen) stecken. Die Differenz wird deshalb verteilt:

- **Fehlbestand** wird von der ältesten Charge zuerst abgezogen, denn die wird auch zuerst verkauft.
- **Mehrbestand** wird der neuesten Charge gutgeschrieben.

Ändert sich der Bestand zwischen Zählen und Buchen, lehnt der Server die Zählung ab. Sonst würde ein Verkauf in der Zwischenzeit als Fehlbestand gebucht.
