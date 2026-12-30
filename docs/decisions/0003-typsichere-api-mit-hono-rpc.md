# ADR 0003: Typsichere API-Aufrufe mit dem Hono-RPC-Client

- **Status:** angenommen
- **Datum:** 2026-12-30

## Kontext

Das Frontend muss wissen, welche Endpunkte es gibt und wie die Antworten aussehen. Klassische Wege: Typen von Hand doppelt pflegen (fehleranfällig) oder aus einer OpenAPI-Spezifikation einen Client generieren (zusätzlicher Build-Schritt).

## Entscheidung

Das Backend exportiert den Typ seiner Routen (`export type AppType = typeof routes`). Das Frontend erzeugt damit über `hc<AppType>()` einen Client, der **alle Pfade, Parameter und Antworttypen kennt** – ohne Codegenerierung. Eingaben werden im Backend mit **Zod** validiert; dieselben Schemas bestimmen die Typen der Request-Bodies.

## Konsequenzen

- ➕ Ändert sich ein Endpunkt im Backend, zeigt TypeScript im Frontend sofort einen Fehler.
- ➕ Autovervollständigung für API-Aufrufe im Editor.
- ➖ Funktioniert nur, weil beide Seiten TypeScript sind und im selben Repo liegen. Für externe Clients müsste man zusätzlich OpenAPI anbieten.
