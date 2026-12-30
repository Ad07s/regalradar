# Arbeiten mit KI

Dieses Projekt ist bewusst in Zusammenarbeit mit einer KI (Claude von Anthropic) entstanden. Ich wollte herausfinden, wie man KI in der Softwareentwicklung sinnvoll steuert – und das transparent dokumentieren.

## Rollenverteilung

| Ich (Abdullah) | KI |
|---|---|
| Idee, Fachdomäne und Zielsetzung (Portfolio im Handelskontext, Frontend-Schwerpunkt) | Vorschläge für Projektideen und Tech-Stack |
| Auswahl der Idee (Warenwirtschaft + MHD-Manager kombinieren) | Ausarbeitung von Phasenplan und Zeitschätzung |
| Auftrag zur Umsetzung, Prüfung des Ergebnisses | Konzept, Code, Tests und Dokumentation |
| Verstehen, Erklären, Weiterentwickeln (siehe [projekt-erklaert.md](projekt-erklaert.md)) | Erklärung der Entscheidungen |

In den Git-Commits ist die KI-Beteiligung mit `Co-Authored-By` gekennzeichnet.

## Verlauf

### 1. Brainstorming
Mein Prompt (sinngemäß): *„Ich will ein Uni-/Portfolio-Projekt mit dir machen, Richtung Frontend oder App, mit TypeScript und Vite, im wirtschaftlichen Kontext – zum Beispiel ein Lager von dm, Lidl oder einem Supermarkt. Ich habe Java, Python, Spring Boot und FastAPI-Kenntnisse“* – dazu mein Lebenslauf.

Die KI schlug vier Ideen vor (Filial-Warenwirtschaft, MHD-/Food-Waste-Manager, Kommissionier-App, Event-Tool aus meinem Nebenjob) und empfahl, 1 und 2 zu kombinieren.

### 2. Planung
Prompt: *„1 und 2 zusammengelegt – wie sieht der Step-by-Step-Plan aus und wie viel Zeit würde das brauchen?“*

Ergebnis: 8 Phasen von Konzept bis Präsentation, geschätzt 90–100 Stunden bei manueller Umsetzung.

### 3. Umsetzung
Prompt: *„Übernimm das komplette Projekt, bau es auf und erkläre es mir danach.“*

Die KI hat in einer Sitzung in dieser Reihenfolge gearbeitet:

1. Konzept: User Stories, Datenmodell, Fachlogik, Architekturentscheidungen (ADRs)
2. Fachlogik als reine Funktionen + Unit-Tests
3. REST-API, Services, Testdaten-Simulation + Integrationstests
4. Frontend mit eigenem Designkonzept
5. Docker, CI, Dokumentation
6. Prüfung: Typprüfung, alle Tests, Build, Screenshots aller Seiten im Browser, Test gegen echtes PostgreSQL

### Entscheidungen, die unterwegs getroffen wurden

- **Hono statt Spring Boot** – In der KI-Umgebung war Maven Central nicht erreichbar; ein Java-Backend hätte nicht getestet werden können. Gleichzeitig passt Full-Stack-TypeScript besser zum Frontend-Fokus. → [ADR 0001](decisions/0001-typescript-fullstack-mit-hono.md)
- **Hono 5 hatte eine Typ-Änderung**, durch die der erste Entwurf des API-Clients nur `never` lieferte. Die KI hat das beim Typprüfen bemerkt, die Typdefinitionen der Bibliothek gelesen und die Lösung angepasst.
- **Tailwind 4** erlaubt `@apply` nur noch auf Utilities – der Build schlug fehl und wurde korrigiert.
- **Testdaten**: Die erste Simulation erzeugte zu wenige kritische MHD-Fälle für eine sinnvolle Demo. Die Simulation wurde angepasst (Lieferungen mit 55–100 % Restlaufzeit, geschlossene Feiertage).

### 4. Überarbeitung
Prompt (gekürzt): *„Teste wirklich alles, mach Bugfixes, streiche toten Code raus, optimiere und gestalte es schöner. Bau Erweiterungen ein wie Stornieren und Bestellungen. Mach viele Commits, auch für kleine Fixes.“*

Die KI hat zuerst ihre eigene erste Version geprüft und dabei Fehler gefunden, die alle 44 vorhandenen Tests nicht bemerkt hatten:

| Fehler | Wie er aufgefallen ist |
|---|---|
| Lieferung und Abschrift konnten bei gleichzeitigen Klicks doppelt gebucht werden | Tests gegen echtes PostgreSQL statt PGlite |
| Kaputtes JSON und zu große Zahlen führten zu Serverfehlern | gezielt unsinnige Anfragen geschickt |
| Umsatz im Dashboard und in der ABC-Analyse wichen voneinander ab (30 gegen 31 Tage) | zwei Summen verglichen, die gleich sein müssen |
| „Heute“ war auf Servern in anderer Zeitzone nachts falsch | Tests mit verschiedenen Zeitzonen |
| Eine Preisänderung hätte alte Umsätze verändert | beim Planen von „Artikel bearbeiten“ überlegt, was dann kaputtgeht |
| Bestellmenge bei Frischware zu hoch | Formel an einem Beispiel nachgerechnet |
| Offene Bestellungen verschwanden ab der 51. | Grenzfall ausprobiert |
| Inventur zeigte denselben Artikel mehrfach | Browsertest, der an der falschen Zeile hängen blieb |

Danach kamen die Erweiterungen (Storno, Teillieferung, Inventur, Prognose, Etikettendruck, Auswertung), das neue Design und die Browsertests.

**Beobachtung:** Grüne Tests beweisen nur, was sie prüfen. Alle 44 Tests der ersten Version liefen durch, während diese Fehler im Code steckten. Erst der ausdrückliche Auftrag, die eigene Arbeit zu prüfen, hat sie ans Licht gebracht.

## Was ich daraus gelernt habe

*(Diesen Abschnitt fülle ich selbst aus, nachdem ich den Code durchgearbeitet habe.)*

- 
- 
- 

## Meine Erweiterungen

*(Hier dokumentiere ich, was ich selbst ergänzt habe – siehe Übungen in [projekt-erklaert.md](projekt-erklaert.md#6-übungen-um-das-projekt-zu-meinem-eigenen-zu-machen).)*

| Datum | Erweiterung | Wie ich die KI dabei genutzt habe |
|---|---|---|
| | | |
