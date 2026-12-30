# Hinweise für KI-Assistenten

Dieses Repo ist ein Portfolio-Projekt. Code, Kommentare, Commits und Doku sind auf **Deutsch**.

## Befehle

- `npm run dev` – Backend (3000) + Frontend (5173)
- `npm test` – Unit- und Integrationstests (Vitest); mit `TEST_DATABASE_URL` auch die Tests für gleichzeitige Buchungen
- `npm run typecheck` – muss fehlerfrei sein
- `npm run lint:fix` – Biome: formatieren und typische Fehler beheben
- `npm run knip` – findet toten Code
- `npm run build && npm run build:demo && npm run e2e` – Browsertests mit Playwright gegen die gebaute App

Vor jedem Commit: `npm run lint && npm run typecheck && npm test`.

## Architektur

- `apps/api/src/domain/` – reine Funktionen ohne I/O. Neue Fachregeln gehören hierher und bekommen Unit-Tests in `test/domain.test.ts`.
- `apps/api/src/services/` – Datenbankzugriffe (Drizzle). Schreibende Vorgänge in Transaktionen, betroffene Chargen mit `.for('update')` sperren; jede Bestandsänderung erzeugt eine `lagerbewegung`.
- `apps/api/src/app.ts` – Routen mit Zod-Validierung. Fachliche Fehler als `FachlicherFehler` werfen.
- `app.ts`, `services/`, `domain/` dürfen nichts aus Node.js importieren, weil sie auch in der Live-Demo im Browser laufen. Node-Code gehört in `server.ts` und `db/client.ts`.
- Schemaänderungen: neue Datei `apps/api/migrations/000X_….sql` (vorhandene nie ändern) **und** `src/db/schema.ts` anpassen.
- Frontend: Datenzugriff nur über Hooks in `apps/web/src/lib/queries.ts`, die den typsicheren Client `api` aus `lib/api.ts` nutzen. Buchungen immer über `useAktion()` ausführen.

## Konventionen

- Geld in Cent (`integer`), Kalendertage als `'YYYY-MM-DD'`-Strings (Helfer in `domain/datum.ts`). „Heute“ gilt in deutscher Zeit.
- Umsätze immer aus den Preisen in `lagerbewegung` rechnen, nie aus dem aktuellen Artikelpreis.
- Gestaltung: Farben/Schriften aus `apps/web/src/index.css` (`@theme`). Gelb (`etikett`) ist ausschließlich für Rabatte/MHD reserviert.
- Commits im Format `feat(web): …`, `fix(api): …`, `docs: …`.
