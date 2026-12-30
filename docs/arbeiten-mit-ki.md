# Arbeiten mit KI

RegalRadar ist bewusst in Zusammenarbeit mit einer KI (Claude von Anthropic) entstanden. Ich wollte herausfinden, wie man KI in der Softwareentwicklung sinnvoll steuert, und das transparent dokumentieren.

## Warum dieses Projekt

Das Thema habe ich gezielt gewählt: Mich interessiert der Filialhandel, und in diese Richtung möchte ich auch beruflich gehen. Besonders spannend fand ich die Frage, wie man ein solches System konzipiert, von der Lieferung über das Regal bis zum Verkauf.

## Rollenverteilung

| Ich (Abdullah) | KI |
|---|---|
| Grundidee: Warenwirtschaft für eine Handelsfiliale | Konkrete Projektvarianten zur Auswahl |
| Zielsetzung mit Schwerpunkt Frontend; Vorgabe TypeScript und Vite | Vorschlag für den übrigen Tech-Stack |
| Entscheidung, Warenwirtschaft und MHD-Management zu verbinden | Ausarbeitung von Konzept, Datenmodell und Fachlogik |
| Vorgehen in Etappen: erst planen, dann umsetzen, dann prüfen und erweitern | Ausarbeitung der einzelnen Arbeitsschritte |
| Auftrag zur Umsetzung, Wünsche zu Funktionen und Gestaltung | Programmierung, Tests und Dokumentation |
| Auftrag zur Fehlersuche mit klaren Qualitätszielen | Fehler finden, beheben und mit Tests absichern |
| Ausprobieren der App, Rückmeldungen, Veröffentlichung auf GitHub | Umsetzung der Rückmeldungen |

In den Git-Commits ist die Beteiligung der KI mit `Co-Authored-By` gekennzeichnet.

## Qualitätssicherung

Meine Anforderungen an die Anwendung:

- Sie arbeitet fehlerfrei und in sich logisch.
- Alle Werte sind sinnvoll. Ungültige Bestände, Mengen oder Summen dürfen gar nicht erst entstehen.
- Es wird nie mehr verkauft, als vorhanden ist, und nur in ganzen Stücken, also zum Beispiel keine 88,2 Äpfel.
- Überflüssiger Code wird entfernt.

Die erste Version der KI lief und bestand alle Tests, enthielt aber trotzdem Fehler. Ich habe mich darauf nicht verlassen, sondern eine vollständige Überprüfung beauftragt. Die KI hat daraufhin ihre eigene Arbeit geprüft und unter anderem diese Fehler gefunden und behoben:

| Fehler | Lösung |
|---|---|
| Eine Lieferung oder Abschrift konnte bei gleichzeitigen Klicks doppelt gebucht werden | Die Datenbank sperrt den Vorgang, bis er abgeschlossen ist |
| Eine spätere Preisänderung hätte alte Umsätze verfälscht | Jede Buchung speichert den Preis, der zu diesem Zeitpunkt galt |
| Der Umsatz wich zwischen zwei Auswertungen voneinander ab | Beide werten denselben Zeitraum aus |
| Für Frischware wurde zu viel nachbestellt | Der vorhandene Restbestand wird berücksichtigt |
| Offene Bestellungen verschwanden ab der 51. aus der Liste | Offene Bestellungen werden immer vollständig angezeigt |
| Die Inventur führte denselben Artikel mehrfach auf | Gezählt wird pro Artikel und Mindesthaltbarkeitsdatum |

Für die behobenen Fehler gibt es automatische Tests.

### Beispiel: ungültige Mengen

So lief eine Verbesserung ab, die auf meinen Hinweis zurückgeht:

1. **Mein Hinweis:** Ware darf nur in ganzen Stücken ge- und verkauft werden. Eine Menge wie 88,2 Äpfel darf nicht möglich sein.
2. **Prüfung:** Die App lehnte solche Mengen bereits ab, die Fehlermeldung war aber unverständlich, und es fehlten gezielte Tests.
3. **Verbesserung:** Die Meldung lautet jetzt „nur ganze Stückzahlen möglich“. Automatische Tests stellen sicher, dass Nachkommastellen und negative Mengen bei jeder Buchung abgelehnt werden. Die Menge 0 ist nur bei der Inventur erlaubt, weil ein Regal leer sein kann.

## Technische Entscheidungen

- **Hono statt Spring Boot:** Das Projekt setzt durchgängig auf TypeScript. Das passt zum Schwerpunkt Frontend und ergänzt mein bestehendes Java-Projekt. In der Arbeitsumgebung der KI ließ sich ein Java-Backend außerdem nicht testen. Details stehen in [ADR 0001](decisions/0001-typescript-fullstack-mit-hono.md).
- **Weitere Entscheidungen** sind in den [Entscheidungsnotizen (ADRs)](decisions/) begründet.
