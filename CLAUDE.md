# Hinweise für KI-Assistenten

Dieses Repo ist ein Portfolio-Projekt. Code, Kommentare, Commits und Doku sind auf **Deutsch**.

## Befehle

- `npm run dev` – Backend (3000) + Frontend (5173)
- `npm test` – alle Tests (Vitest)
- `npm run typecheck` – muss fehlerfrei sein
- `npm run build` – Frontend-Build

Vor jedem Commit: `npm run typecheck && npm test`.

## Architektur

- `apps/api/src/domain/` – reine Funktionen ohne I/O. Neue Fachregeln gehören hierher und bekommen Unit-Tests in `test/domain.test.ts`.
- `apps/api/src/services/` – Datenbankzugriffe (Drizzle). Schreibende Vorgänge in Transaktionen; jede Bestandsänderung erzeugt eine `lagerbewegung`.
- `apps/api/src/app.ts` – Routen mit Zod-Validierung. Fachliche Fehler als `FachlicherFehler` werfen.
- Schemaänderungen: neue Datei `apps/api/migrations/000X_….sql` **und** `src/db/schema.ts` anpassen.
- Frontend: Datenzugriff nur über Hooks in `apps/web/src/lib/queries.ts`, die den typsicheren Client `api` aus `lib/api.ts` nutzen.

## Konventionen

- Geld in Cent (`integer`), Kalendertage als `'YYYY-MM-DD'`-Strings (Helfer in `domain/datum.ts`).
- Gestaltung: Farben/Schriften aus `apps/web/src/index.css` (`@theme`). Gelb (`etikett`) ist ausschließlich für Rabatte/MHD reserviert.
- Commits im Format `feat(web): …`, `fix(api): …`, `docs: …`.
