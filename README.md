# RegalRadar

**Filial-Warenwirtschaft mit MHD-Management.** RegalRadar zeigt einer Drogerie- oder Supermarktfiliale, was heute zu tun ist: welche Ware abgelaufen ist, was reduziert werden sollte, bevor es im Müll landet, und welche Artikel nachbestellt werden müssen.

![Dashboard „Heute zu tun“](docs/screenshots/heute.png)

> Portfolio-Projekt von Abdullah Deligöz (Wirtschaftsinformatik, HKA), entwickelt in Zusammenarbeit mit einer KI. Wie diese Zusammenarbeit ablief, steht in [docs/arbeiten-mit-ki.md](docs/arbeiten-mit-ki.md).

## Funktionen

| Bereich | Was die App macht |
|---|---|
| **Heute** | Aufgabenliste für den Morgen, Kennzahlen der letzten 30 Tage, Umsatz- und Abschriftverlauf, ABC-Analyse |
| **Bestand** | Alle Artikel mit Bestand, Meldebestand, Reichweite und nächstem MHD; Suche und Filter; neue Artikel anlegen |
| **Artikel** | Chargen in Verkaufsreihenfolge (FEFO), Verkaufsverlauf, Bewegungsjournal, Verkauf und Wareneingang buchen |
| **MHD-Monitor** | Ampel für ablaufende Chargen, Rabattvorschläge nach konfigurierbaren Regeln, Abschreiben mit Grund |
| **Nachbestellen** | Bestellvorschläge nach dem Bestellpunktverfahren, Bestellung mit einem Klick, Lieferung einbuchen |
| **Wareneingang** | Ware mit Menge und MHD einbuchen |

Die Fachlogik dahinter (Meldebestand, Zielbestand, FEFO, ABC-Analyse, Rabattregeln) ist in [docs/fachlogik.md](docs/fachlogik.md) mit Formeln und Beispielen erklärt.

<table>
<tr>
<td><img src="docs/screenshots/mhd.png" alt="MHD-Monitor"></td>
<td><img src="docs/screenshots/nachbestellen.png" alt="Bestellvorschläge"></td>
</tr>
<tr>
<td><img src="docs/screenshots/bestand.png" alt="Bestandsliste"></td>
<td><img src="docs/screenshots/artikel.png" alt="Artikeldetail"></td>
</tr>
</table>

## Technik

| Schicht | Technologie |
|---|---|
| Frontend | React 19, TypeScript, Vite, TanStack Query, React Router, Tailwind CSS 4, Recharts |
| Backend | Node.js, [Hono](https://hono.dev), Zod-Validierung, Drizzle ORM |
| Datenbank | PostgreSQL – lokal ohne Installation über [PGlite](https://pglite.dev) |
| Qualität | Vitest (44 Tests), strikte TypeScript-Prüfung, GitHub Actions |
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
- **Realistische Testdaten:** Beim ersten Start werden 30 Tage Filialbetrieb simuliert – mit denselben Fachfunktionen wie die App selbst.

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
| `npm test` | Alle Tests |
| `npm run typecheck` | TypeScript prüfen |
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
└── docs/                     Konzept, Entscheidungen, Erklärungen
```

## Dokumentation

- [User Stories](docs/user-stories.md) – was die App können soll, inklusive Ausbaustufen
- [Datenmodell](docs/datenmodell.md) – ER-Diagramm und Designentscheidungen
- [Fachlogik](docs/fachlogik.md) – alle Formeln mit Beispielen
- [Entscheidungen (ADRs)](docs/decisions/) – warum Hono, warum PGlite, warum Hono RPC
- [Projekt erklärt](docs/projekt-erklaert.md) – Rundgang durch den Code, Schritt für Schritt
- [Arbeiten mit KI](docs/arbeiten-mit-ki.md) – wie das Projekt mit KI-Unterstützung entstanden ist

## Ausblick

Geplante Ausbaustufen: Barcode-Scanner über die Handykamera, mehrere Filialen mit Umlagerung, Login mit Rollen, Inventur-Modus. Details in den [User Stories](docs/user-stories.md#ausbaustufen-noch-offen).

---

Alle Artikel, Preise und die Filiale sind frei erfunden.
