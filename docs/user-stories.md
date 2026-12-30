# User Stories

Die App unterstützt eine (fiktive) Drogerie-/Lebensmittelfiliale bei der täglichen Lagerarbeit.
Es gibt zwei Rollen: **Mitarbeiter:in** (bucht Ware, kontrolliert MHDs) und **Filialleitung** (bestellt nach, wertet aus).

Priorität: **M** = Must (MVP), **S** = Should, **C** = Could (Ausbaustufe)

## Bestand

| # | Als … | möchte ich … | damit … | Prio | Status |
|---|---|---|---|---|---|
| B1 | Mitarbeiter:in | alle Artikel mit aktuellem Bestand in einer Tabelle sehen | ich schnell weiß, was da ist | M | ✅ |
| B2 | Mitarbeiter:in | nach Name/EAN suchen und nach Kategorie und Status filtern | ich einen Artikel in Sekunden finde | M | ✅ |
| B3 | Mitarbeiter:in | einen Wareneingang mit Menge und MHD buchen | der Bestand stimmt und das MHD bekannt ist | M | ✅ |
| B4 | Mitarbeiter:in | einen Verkauf buchen (Kassen-Simulation) | der Bestand automatisch sinkt – ältere Ware zuerst (FEFO) | M | ✅ |
| B5 | Mitarbeiter:in | auf der Detailseite alle Chargen und Bewegungen eines Artikels sehen | ich nachvollziehen kann, was passiert ist | M | ✅ |
| B6 | Filialleitung | neue Artikel anlegen, wobei Tippfehler in der EAN auffallen | das Sortiment gepflegt werden kann | S | ✅ |
| B7 | Filialleitung | Artikel bearbeiten und auslisten | Preise stimmen und alte Artikel nicht nachbestellt werden | S | ✅ |
| B8 | Filialleitung | die Bestandsliste sortieren und als CSV exportieren | ich in Excel weiterarbeiten kann | S | ✅ |
| B9 | Mitarbeiter:in | bei der Inventur zählen und Abweichungen gesammelt buchen | Buch- und Regalbestand übereinstimmen | S | ✅ |
| B10 | Mitarbeiter:in | Ware beim Eingang mit einem Handscanner erfassen | ich nicht tippen muss | S | ✅ |

## Nachbestellung

| # | Als … | möchte ich … | damit … | Prio | Status |
|---|---|---|---|---|---|
| N1 | Filialleitung | sehen, welche Artikel den Meldebestand erreicht haben | nichts ausverkauft wird | M | ✅ |
| N2 | Filialleitung | automatisch berechnete Bestellmengen vorgeschlagen bekommen | ich nicht rechnen muss | M | ✅ |
| N3 | Filialleitung | aus Vorschlägen mit einem Klick eine Bestellung erzeugen | es schnell geht | M | ✅ |
| N4 | Filialleitung | eine Bestellung als „geliefert“ markieren und dabei automatisch einen Wareneingang erzeugen | doppelte Arbeit entfällt | S | ✅ |
| N5 | Filialleitung | eine ABC-Analyse meines Sortiments sehen | ich weiß, welche Artikel den Umsatz tragen | S | ✅ |
| N6 | Filialleitung | einer Bestellung beliebige Artikel hinzufügen | ich auch ohne Vorschlag bestellen kann, z. B. für eine Aktion | S | ✅ |
| N7 | Filialleitung | eine offene Bestellung stornieren | Fehler korrigiert werden können | S | ✅ |
| N8 | Mitarbeiter:in | bei der Lieferung abweichende Mengen und das echte MHD erfassen | der Bestand auch bei Teillieferungen stimmt | S | ✅ |

## MHD & Food Waste

| # | Als … | möchte ich … | damit … | Prio | Status |
|---|---|---|---|---|---|
| M1 | Mitarbeiter:in | alle Chargen sehen, deren MHD bald abläuft – mit Ampel | ich weiß, was heute ins Regal mit rotem Preisschild muss | M | ✅ |
| M2 | Mitarbeiter:in | einen Rabatt-Vorschlag pro Charge bekommen | ich nicht raten muss, wie viel Rabatt sinnvoll ist | M | ✅ |
| M3 | Mitarbeiter:in | den Rabatt mit einem Klick übernehmen | die Ware schneller verkauft wird | M | ✅ |
| M4 | Mitarbeiter:in | abgelaufene Ware abschreiben (mit Grund) | der Bestand stimmt und Verluste dokumentiert sind | M | ✅ |
| M5 | Filialleitung | die Rabattregeln anpassen (ab wie vielen Tagen wie viel %) | ich die Strategie steuern kann | S | ✅ |
| M6 | Filialleitung | sehen, wie viel Abschrift wir durch Rabatte vermieden haben | ich den Nutzen messen kann | S | ✅ |
| M7 | Mitarbeiter:in | sehen, wie viel einer Charge voraussichtlich übrig bleibt | ich nur reduziere, was sich sonst nicht verkauft | S | ✅ |
| M8 | Mitarbeiter:in | gelbe Rabattetiketten mit Barcode drucken | die Kasse und die Kundschaft den Rabatt sehen | S | ✅ |
| M9 | Mitarbeiter:in | alle empfohlenen Rabatte auf einmal setzen | es morgens schnell geht | S | ✅ |

## Dashboard

| # | Als … | möchte ich … | damit … | Prio | Status |
|---|---|---|---|---|---|
| D1 | Filialleitung | Kennzahlen auf einen Blick (Bestandswert, kritische MHDs, offene Bestellungen, Abschrift) | ich morgens weiß, wo es brennt | M | ✅ |
| D2 | Filialleitung | Verkäufe und Abschriften der letzten 30 Tage als Diagramm | ich Trends erkenne | S | ✅ |
| D3 | Filialleitung | auf einer Schiene sehen, welche Ware an welchem Tag abläuft | ich die Woche planen kann | S | ✅ |
| D4 | Filialleitung | Rohertrag, Kategorien und Abschriftgründe auswerten und mit dem Zeitraum davor vergleichen | ich weiß, wo ich Geld verliere | S | ✅ |

## Ausbaustufen (noch offen)

| # | Idee | Prio |
|---|---|---|
| C1 | Barcode-Scanner über die Handykamera | C |
| C2 | Mehrere Filialen und Umlagerung zwischen Filialen | C |
| C3 | Login mit Rollen (Mitarbeiter:in / Filialleitung), z. B. mit Keycloak | C |
| C4 | Offline-Fähigkeit als PWA | C |
| C5 | Prognose nach Wochentagen (samstags wird mehr verkauft, sonntags gar nicht) | C |
