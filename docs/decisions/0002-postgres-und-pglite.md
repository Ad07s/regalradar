# ADR 0002: PostgreSQL in Produktion, PGlite für Entwicklung und Tests

- **Status:** angenommen
- **Datum:** 2026-12-30

## Kontext

Wer das Repo klont, soll die App mit `npm install && npm run dev` starten können – ohne erst eine Datenbank installieren zu müssen. Gleichzeitig soll eine „echte“ Datenbank verwendet werden, keine In-Memory-Liste.

## Entscheidung

- Ist die Umgebungsvariable `DATABASE_URL` gesetzt, verbindet sich das Backend mit **PostgreSQL** (z. B. per `docker compose up`).
- Ohne `DATABASE_URL` wird [**PGlite**](https://pglite.dev) verwendet: echtes PostgreSQL, als WebAssembly direkt im Node-Prozess. Die Daten liegen dann in `apps/api/data/`.
- Tests laufen gegen eine PGlite-In-Memory-Datenbank – schnell und ohne Aufräumen.
- Das Schema steht als handgeschriebenes SQL in `apps/api/migrations/`. Abgefragt wird mit dem typsicheren Query-Builder **Drizzle ORM**.

## Konsequenzen

- ➕ Null Setup für Entwicklung und CI; gleicher SQL-Dialekt wie in Produktion.
- ➕ Das SQL-Schema ist lesbar und zeigt SQL-Kenntnisse.
- ➖ Schema muss an zwei Stellen gepflegt werden (SQL-Migration und Drizzle-Schema in `schema.ts`). Bei einem größeren Projekt würde man Migrationen mit `drizzle-kit` generieren.
