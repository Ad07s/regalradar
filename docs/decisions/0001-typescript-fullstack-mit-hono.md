# ADR 0001: Full-Stack-TypeScript mit Hono statt Spring Boot

- **Status:** angenommen
- **Datum:** 2026-12-30

## Kontext

Ursprünglich war ein Spring-Boot-Backend geplant, weil ich (Abdullah) damit schon Erfahrung habe (Gastronomie-Projekt). Ziel dieses Projekts ist aber vor allem, **Frontend und TypeScript** zu zeigen. Außerdem stand in der KI-Arbeitsumgebung, in der das Projekt gestartet wurde, kein Zugriff auf Maven Central zur Verfügung – ein Java-Backend hätte dort nicht gebaut und getestet werden können.

## Entscheidung

Backend und Frontend werden beide in **TypeScript** geschrieben:

- **Backend:** [Hono](https://hono.dev) auf Node.js – ein kleines, schnelles Web-Framework, das ich aus der Vorlesung kenne.
- **Frontend:** React + Vite.
- Beide liegen in einem **Monorepo** (npm workspaces).

## Konsequenzen

- ➕ Eine Sprache für alles; Typen werden zwischen Backend und Frontend geteilt (siehe ADR 0003).
- ➕ Im Lebenslauf ergänzt das Projekt das Java-Projekt, statt es zu wiederholen.
- ➖ Kein Spring Boot in diesem Repo. Eine spätere Portierung des Backends nach Spring Boot wäre eine gute Übung, weil die Fachlogik klar getrennt ist (`apps/api/src/domain`).
