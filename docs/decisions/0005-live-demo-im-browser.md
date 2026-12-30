# ADR 0005: Live-Demo mit dem Backend im Browser

- **Status:** angenommen
- **Datum:** 2026-12-30

## Kontext

Wer sich das Projekt ansieht, soll es mit einem Klick ausprobieren können. Ein öffentlicher Server mit Datenbank kostet aber Geld oder schläft bei kostenlosen Anbietern ein, und alle Gäste würden sich gegenseitig die Daten verändern.

## Entscheidung

`npm run build:demo` erzeugt eine Version, die nur aus Dateien besteht. Das Backend läuft darin im Browser: dieselbe Hono-App, dieselben SQL-Migrationen und PGlite als Datenbank im Arbeitsspeicher. Der API-Client ruft statt `fetch` direkt die Hono-App auf ([`demo/backend.ts`](../../apps/web/src/demo/backend.ts)). GitHub Pages liefert die Dateien kostenlos aus.

Damit das geht, darf in `app.ts`, `services/` und `domain/` nichts stehen, was Node.js braucht. Solcher Code gehört in `server.ts` oder `db/client.ts`.

## Konsequenzen

- ➕ Kostenlos, immer erreichbar, und jeder Gast hat seine eigenen Daten.
- ➕ Es gibt keinen zweiten Code für die Demo, der veralten könnte.
- ➖ Beim ersten Öffnen werden rund 5 MB geladen, vor allem die Datenbank.
- ➖ Die Demo zeigt nicht den echten Betrieb mit Server und PostgreSQL. Dafür gibt es Docker.
