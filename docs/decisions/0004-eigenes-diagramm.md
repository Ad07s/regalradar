# ADR 0004: Eigenes Säulendiagramm statt Diagrammbibliothek

- **Status:** angenommen
- **Datum:** 2026-12-30

## Kontext

Version 0.1 nutzte Recharts. Die Bibliothek machte mit rund 400 kB (114 kB komprimiert) fast die Hälfte des gesamten JavaScripts aus. Gebraucht werden in der App aber nur einfache Säulendiagramme mit einer Datenreihe.

## Entscheidung

Die Säulen zeichnet eine eigene Komponente aus HTML und CSS: [`Balkendiagramm.tsx`](../../apps/web/src/components/Balkendiagramm.tsx).

## Konsequenzen

- ➕ Deutlich weniger JavaScript, die Startseite lädt schneller.
- ➕ Volle Kontrolle über Gestaltung und Dunkelmodus.
- ➕ Barrierefrei: Screenreader bekommen dieselben Daten als Tabelle.
- ➖ Linien, mehrere Achsen oder Zoom müsste man selbst bauen. Sobald so etwas nötig wird, ist eine Bibliothek wieder die bessere Wahl.
