# Änderungen

## 0.2.0 – 30.12.2026

### Neu
- Bestellungen stornieren, frei zusammenstellen und mit abweichenden Mengen einbuchen
- Inventur pro Artikel und MHD mit Buchung der Abweichungen
- Absatzprognose: Rabatte werden nur noch vorgeschlagen, wo sonst etwas übrig bliebe
- Rabattetiketten mit scannbarem Barcode drucken
- Auswertung mit Rohertrag, Kategorien, Abschriftgründen und Vergleich zum Zeitraum davor
- Artikel bearbeiten und auslisten, EAN-Prüfziffer, Bestandsliste sortieren und als CSV exportieren
- Wareneingang mit Handscanner
- Live-Demo, die komplett im Browser läuft
- Neues Design mit MHD-Schiene, Dunkelmodus und eigener Navigation auf dem Handy

### Behoben
- Lieferungen und Abschriften konnten bei gleichzeitigen Klicks doppelt gebucht werden
- Kaputtes JSON und zu große Zahlen führten zu Serverfehlern
- Umsatz im Dashboard und in der ABC-Analyse wichen voneinander ab
- „Heute“ war auf Servern in anderer Zeitzone nachts falsch
- Preisänderungen hätten alte Umsätze verändert
- Bestellmenge bei Frischware war zu hoch
- Offene Bestellungen verschwanden ab der 51.
- Abgelaufene Ware ließ sich noch reduzieren
- Fehlermeldungen waren teilweise englisch

### Schneller
- Rund die Hälfte weniger JavaScript, komprimierte Antworten, Auswertungen direkt in SQL

## 0.1.0 – 30.12.2026

Erste Version: Bestand, Wareneingang, Verkauf nach FEFO, MHD-Monitor, Bestellvorschläge, Dashboard.
