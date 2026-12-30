# RegalRadar

**Filial-Warenwirtschaft mit MHD-Management.** RegalRadar zeigt einer Drogerie- oder Supermarktfiliale, was heute zu tun ist: welche Ware abgelaufen ist, was reduziert werden sollte, bevor es im Müll landet, und welche Artikel nachbestellt werden müssen.

**[Live-Demo öffnen](https://ad07s.github.io/regalradar/)** – läuft komplett im Browser, ohne Anmeldung. Neu laden setzt die Testdaten zurück.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/heute-dunkel.png">
  <img src="docs/screenshots/heute.png" alt="Startseite: Ware steht auf einer Regalschiene am Tag ihres Mindesthaltbarkeitsdatums">
</picture>

> Portfolio-Projekt von Abdullah Deligöz (Wirtschaftsinformatik, HKA), entwickelt in Zusammenarbeit mit einer KI. Wie diese Zusammenarbeit ablief, steht in [docs/arbeiten-mit-ki.md](docs/arbeiten-mit-ki.md).

## Funktionen

| Bereich | Was die App macht |
|---|---|
| **Heute** | MHD-Schiene: Ware steht am Tag, an dem sie abläuft. Dazu Aufgaben und Kennzahlen |
| **MHD-Monitor** | Prognose, wie viel übrig bleibt, und Rabattvorschläge nur dort, wo sie nötig sind. Einzeln oder alle auf einmal setzen, abschreiben, Regeln anpassen |
| **Etiketten** | Gelbe Rabattetiketten mit scannbarem EAN-13-Barcode drucken |
| **Bestand** | Suchen, filtern, sortieren, als CSV für Excel exportieren; Artikel anlegen, bearbeiten und auslisten |
| **Bestellen** | Vorschläge nach dem Bestellpunktverfahren, weitere Artikel ergänzen, stornieren, Lieferung mit abweichender Menge und echtem MHD einbuchen |
| **Wareneingang** | Artikel mit Handscanner oder Suche erfassen |
| **Inventur** | Pro Artikel und MHD zählen, Abweichungen sofort sehen und gesammelt buchen |
| **Auswertung** | Umsatz, Rohertrag, Kategorien, Abschriftgründe und ABC-Analyse mit Vergleich zum Zeitraum davor |

Die Rechenwege (Meldebestand, FEFO, Absatzprognose, ABC-Analyse, Rohertrag) stehen mit Formeln und Beispielen in [docs/fachlogik.md](docs/fachlogik.md).

<table>
<tr>
<td><img src="docs/screenshots/mhd.png" alt="MHD-Monitor mit Prognose"></td>
<td><img src="docs/screenshots/etiketten.png" alt="Rabattetiketten zum Drucken"></td>
</tr>
<tr>
<td><img src="docs/screenshots/artikel.png" alt="Artikelseite mit Regaletikett"></td>
<td><img src="docs/screenshots/bestellen.png" alt="Bestellung zusammenstellen"></td>
</tr>
<tr>
<td><img src="docs/screenshots/auswertung.png" alt="Auswertung"></td>
<td align="center"><img src="docs/screenshots/mobil.png" alt="MHD-Monitor auf dem Handy" width="260"></td>
</tr>
</table>

## Technik

| Schicht | Technologie |
|---|---|
| Frontend | React 19, TypeScript, Vite, TanStack Query, React Router, Tailwind CSS 4 |
| Backend | Node.js, [Hono](https://hono.dev), Zod-Validierung, Drizzle ORM |
| Datenbank | PostgreSQL – lokal ohne Installation über [PGlite](https://pglite.dev) |
| Qualität | Vitest (99 Tests), Playwright (40 Tests im Browser, inklusive Barrierefreiheit mit axe), Biome, Knip, GitHub Actions |
| Betrieb | Docker, Docker Compose |

```mermaid
flowchart LR
    subgraph Browser
        UI[React-Seiten] --> Q[TanStack Query]
        Q --> C["Hono-RPC-Client<br/>(typsicher)"]
    end
    C -- "HTTP /api" --> R
    subgraph Backend
        R[Hono-Routen<br/>+ Zod] --> S[Services]
        S --> D["Fachlogik<br/>(reine Funktionen)"]
        S --> ORM[Drizzle ORM]
    end
    ORM --> DB[(PostgreSQL / PGlite)]
```

Besonderheiten:

- **Ende-zu-Ende-Typsicherheit:** Das Frontend importiert den Routentyp des Backends. Ändert sich eine API-Antwort, meldet der TypeScript-Compiler im Frontend einen Fehler ([ADR 0003](docs/decisions/0003-typsichere-api-mit-hono-rpc.md)).
- **Fachlogik als reine Funktionen** in `apps/api/src/domain/` – ohne Datenbank testbar.
- **Chargen statt einer Bestandszahl:** Jede Lieferung hat ihr eigenes MHD. Nur so funktionieren FEFO und der MHD-Monitor ([Datenmodell](docs/datenmodell.md)).
- **Live-Demo ohne Server:** Backend und Datenbank können komplett im Browser laufen, mit demselben Code ([ADR 0005](docs/decisions/0005-live-demo-im-browser.md)).
- **Sicher bei gleichzeitigen Buchungen:** Buchungen sperren die betroffenen Zeilen in der Datenbank. Tests gegen echtes PostgreSQL prüfen, dass nichts doppelt gebucht oder überverkauft wird.
- **Umsätze bleiben, wie sie waren:** Jede Buchung hält ihren Preis fest. Spätere Preisänderungen verändern die Vergangenheit nicht.
- **Realistische Testdaten:** Beim ersten Start werden 90 Tage Filialbetrieb simuliert – mit denselben Fachfunktionen wie in der App selbst.

## Starten

Voraussetzung: [Node.js](https://nodejs.org) ab Version 22.

```bash
npm install
npm run dev
```

Dann <http://localhost:5173> öffnen. Beim ersten Start legt das Backend die Datenbank an und erzeugt Testdaten.

| Befehl | Zweck |
|---|---|
| `npm run dev` | Backend (Port 3000) und Frontend (Port 5173) im Entwicklungsmodus |
| `npm test` | Unit- und Integrationstests |
| `npm run build && npm run build:demo && npm run e2e` | Browsertests (braucht ein installiertes Google Chrome) |
| `npm run build:demo` | Live-Demo ohne Server bauen (Ordner `apps/web/dist-demo`) |
| `npm run lint`, `npm run typecheck`, `npm run knip` | Stil, Typen und toten Code prüfen |
| `npm run seed` | Datenbank auf frische Testdaten zurücksetzen (Backend vorher stoppen) |
| `npm run build && npm start` | Produktionsmodus: Backend liefert das gebaute Frontend auf Port 3000 mit aus |
| `docker compose up --build` | App mit PostgreSQL in Docker |

## Projektstruktur

```
regalradar/
├── apps/
│   ├── api/                  Backend
│   │   ├── migrations/       SQL-Schema
│   │   ├── src/
│   │   │   ├── domain/       Fachlogik (reine Funktionen)
│   │   │   ├── services/     Datenbankzugriffe + Fachlogik
│   │   │   ├── db/           Verbindung, Drizzle-Schema, Testdaten
│   │   │   └── app.ts        Routen
│   │   └── test/
│   └── web/                  Frontend
│       └── src/
│           ├── pages/        eine Datei pro Seite
│           ├── components/   wiederverwendbare Bausteine
│           └── lib/          API-Client, Abfragen, Formatierung
├── e2e/                      Browsertests
└── docs/                     Konzept, Entscheidungen, Erklärungen
```

## Dokumentation

- [User Stories](docs/user-stories.md) – was die App können soll, inklusive Ausbaustufen
- [Datenmodell](docs/datenmodell.md) – ER-Diagramm und Designentscheidungen
- [Fachlogik](docs/fachlogik.md) – alle Formeln mit Beispielen
- [Entscheidungen (ADRs)](docs/decisions/) – warum Hono, warum PGlite, warum Hono RPC, warum ein eigenes Diagramm, warum das Backend in der Demo im Browser läuft
- [Projekt erklärt](docs/projekt-erklaert.md) – Rundgang durch den Code, Schritt für Schritt
- [Arbeiten mit KI](docs/arbeiten-mit-ki.md) – wie das Projekt mit KI-Unterstützung entstanden ist

## Ausblick

Geplante Ausbaustufen: Barcode-Scanner über die Handykamera, Prognose nach Wochentagen, mehrere Filialen mit Umlagerung, Anmeldung mit Rollen. Details in den [User Stories](docs/user-stories.md#ausbaustufen-noch-offen).

---

Alle Artikel, Preise und die Filiale sind frei erfunden.
