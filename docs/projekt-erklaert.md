# Projekt erklärt – ein Rundgang durch den Code

Dieses Dokument ist mein Lernleitfaden. Ziel: Ich kann jede Zeile dieses Projekts erklären und in einem Vorstellungsgespräch darüber sprechen.

**Empfohlene Reihenfolge:** Erst die App starten und durchklicken, dann dieses Dokument von oben nach unten lesen und dabei die genannten Dateien öffnen.

---

## 1. Das große Bild

RegalRadar besteht aus zwei Programmen, die in einem Repository liegen (**Monorepo**):

| | Backend (`apps/api`) | Frontend (`apps/web`) |
|---|---|---|
| Läuft | auf dem Server (Node.js) | im Browser |
| Aufgabe | Daten speichern, rechnen, prüfen | Daten anzeigen, Eingaben entgegennehmen |
| Wichtigste Bibliotheken | Hono, Zod, Drizzle | React, TanStack Query, Tailwind |

Die beiden reden über **HTTP und JSON** miteinander. Das Frontend fragt z. B. `GET /api/artikel` und bekommt eine Liste als JSON zurück.

`npm run dev` startet beide gleichzeitig (über `concurrently`, siehe `package.json` im Hauptordner). Vite leitet im Entwicklungsmodus alle Anfragen an `/api` an das Backend auf Port 3000 weiter (`apps/web/vite.config.ts` → `proxy`).

---

## 2. Eine Anfrage von vorne bis hinten: „Verkauf buchen“

Am besten versteht man das Projekt, wenn man **einen** Klick durch alle Schichten verfolgt.

### Schritt 1 – Der Knopf (Frontend)

`apps/web/src/pages/ArtikelDetailSeite.tsx`, Funktion `BuchungsFormulare`:

```tsx
const verkauf = useVerkauf();
// …
await verkauf.mutateAsync({ artikelId, menge: Number(verkaufMenge) });
```

### Schritt 2 – Die Mutation (Frontend)

`apps/web/src/lib/queries.ts`:

```ts
export function useVerkauf() {
  const neuLaden = useAllesNeuLaden();
  return useMutation({
    mutationFn: (json) => abruf(api.lager.verkauf.$post({ json })),
    onSuccess: neuLaden,
  });
}
```

- `useMutation` kommt von **TanStack Query**. Es kümmert sich um Ladezustand (`isPending`) und Fehler.
- `api.lager.verkauf.$post(...)` ist der **typsichere Client**. Er weiß, dass es den Pfad `/api/lager/verkauf` gibt und dass er `{ artikelId, menge }` erwartet. Tippfehler → TypeScript-Fehler.
- `onSuccess: neuLaden` lädt danach alle Daten neu, damit Bestand, Dashboard usw. sofort stimmen.

### Schritt 3 – Die Route (Backend)

`apps/api/src/app.ts`:

```ts
.post('/verkauf', validiere('json', z.object({ artikelId: z.number().int().positive(), menge })), async (c) =>
  c.json({ entnahmen: await bucheVerkauf(c.var.db, c.req.valid('json'), c.var.heute, c.var.jetzt) }, 201),
)
```

- **Zod** prüft die Eingabe. Schickt jemand `menge: -5` oder `"abc"`, antwortet der Server mit 400 und einer deutschen Fehlermeldung, bevor überhaupt Code läuft.
- `c.var.db`, `c.var.heute` werden von einer **Middleware** gesetzt (weiter unten in `erstelleApp`). So kann man in Tests eine feste Uhr einsetzen.

### Schritt 4 – Der Service (Backend)

`apps/api/src/services/buchungen.ts`, Funktion `bucheVerkauf`:

1. Artikel laden (404, falls es ihn nicht gibt).
2. In einer **Transaktion**: alle Chargen des Artikels laden.
3. `planeEntnahme(...)` aus der Fachlogik fragen, aus welchen Chargen verkauft wird.
4. Für jede Entnahme die Charge verringern (**bedingtes Update**: `WHERE menge >= x`, damit der Bestand nie negativ wird) und eine Zeile in `lagerbewegung` schreiben.

Transaktion heißt: Entweder klappt alles, oder nichts wird gespeichert. Ohne Transaktion könnte z. B. die Charge verringert, aber die Bewegung nicht gespeichert werden.

### Schritt 5 – Die Fachlogik (Backend)

`apps/api/src/domain/fefo.ts`, Funktion `planeEntnahme`: abgelaufene Chargen herausfiltern, nach MHD sortieren, von vorne abbuchen. **Keine Datenbank, kein HTTP** – nur Eingabe rein, Ergebnis raus. Deshalb ist sie in `test/domain.test.ts` in wenigen Zeilen getestet.

### Schritt 6 – Zurück

Der Service gibt die Entnahmen zurück → Route macht JSON daraus → `abruf()` im Frontend prüft den Status → Toast „Verkauf gebucht“ → `onSuccess` lädt die Seite neu.

**Das ist die Architektur des ganzen Projekts:** Seite → Query-Hook → API-Client → Route (Validierung) → Service (Datenbank) → Fachlogik (Rechnen). Jede andere Funktion funktioniert genauso.

---

## 3. Die wichtigsten Konzepte

### Warum Chargen?
Ein Artikel kann gleichzeitig Ware mit drei verschiedenen MHDs im Lager haben. Deshalb speichern wir nicht „Joghurt: 30 Stück“, sondern drei Chargen à 10 Stück mit je eigenem MHD. → `docs/datenmodell.md`

### Warum ein Bewegungsjournal?
Jede Änderung wird als `lagerbewegung` gespeichert und nie gelöscht. Daraus berechnen wir den Verbrauch (für Meldebestand und ABC-Analyse) und alle Dashboard-Zahlen. Das kenne ich aus SAP als Materialbelege.

### Warum Cent als Ganzzahl?
`0.1 + 0.2` ergibt in JavaScript `0.30000000000000004`. Mit Cent (`10 + 20 = 30`) gibt es keine Rundungsfehler. Formatiert wird erst bei der Anzeige (`lib/format.ts`).

### Warum werden Meldebestand und Zielbestand berechnet statt gespeichert?
Sie hängen vom aktuellen Verbrauch ab. Würde man sie speichern, wären sie nach einer Woche veraltet. → `domain/disposition.ts`, Formeln in `docs/fachlogik.md`

### Was ist PGlite?
Echtes PostgreSQL, kompiliert zu WebAssembly, läuft im Node-Prozess. Dadurch startet das Projekt ohne Datenbankinstallation. In Produktion (Docker) wird über `DATABASE_URL` ein normales PostgreSQL verwendet – der Code ist derselbe. → `db/client.ts`, ADR 0002

### Was macht Drizzle?
Ein **Query-Builder**: Man schreibt Abfragen in TypeScript, und das Ergebnis ist typisiert.
```ts
db.select().from(charge).where(and(eq(charge.artikelId, id), gt(charge.menge, 0)))
```
entspricht `SELECT * FROM charge WHERE artikel_id = $1 AND menge > 0`. Das Schema steht doppelt: als SQL (`migrations/0001_init.sql`, das wird ausgeführt) und als TypeScript (`db/schema.ts`, das liefert die Typen).

### Was macht TanStack Query?
Es speichert Serverdaten im Browser zwischen (Cache), lädt sie bei Bedarf neu und liefert `isPending`/`error`. Ohne TanStack Query bräuchte jede Seite eigene `useEffect`- und `useState`-Logik fürs Laden.

### Wie funktioniert die Typsicherheit zwischen Backend und Frontend?
`app.ts` exportiert `export type AppType = typeof routes`. Das Frontend importiert **nur den Typ** (`import type`), nicht den Code. `hc<AppType>('/api')` baut daraus einen Client, der alle Routen kennt. → ADR 0003

### Warum `erstelleApp({ db, jetzt })` statt globaler Variablen?
Das ist **Dependency Injection**. In Tests übergeben wir eine In-Memory-Datenbank und eine feste Uhr (`2026-03-10 10:00`). Dadurch liefern Tests jeden Tag dasselbe Ergebnis.

---

## 4. Die Tests

| Datei | Was | Wie |
|---|---|---|
| `apps/api/test/domain.test.ts` | Fachlogik | reine Funktionen, kein Setup |
| `apps/api/test/api.test.ts` | ganze API | echte Hono-App + In-Memory-PGlite, Anfragen mit `app.request()` |
| `apps/web/src/lib/format.test.ts` | Formatierung | reine Funktionen |

Ausführen: `npm test`. Die GitHub Action (`.github/workflows/ci.yml`) führt bei jedem Push Typprüfung, Tests und Build aus.

---

## 5. Fragen, die im Vorstellungsgespräch kommen könnten

**„Erklären Sie die Architektur.“**
Monorepo mit React-Frontend und Hono-Backend in TypeScript. Im Backend drei Schichten: Routen mit Zod-Validierung, Services mit Datenbankzugriff, und die Fachlogik als reine Funktionen. Das Frontend nutzt einen typsicheren RPC-Client und TanStack Query.

**„Warum haben Sie die Fachlogik von der Datenbank getrennt?“**
Testbarkeit und Verständlichkeit. Die Formeln für Meldebestand oder FEFO kann ich ohne Datenbank testen, und man findet sie an einer Stelle.

**„Was passiert, wenn zwei Kassen gleichzeitig denselben Artikel verkaufen?“**
Jeder Verkauf läuft in einer Transaktion, und das Update der Charge hat die Bedingung `menge >= x`. Wenn die zweite Buchung die Menge nicht mehr findet, wird sie mit 409 abgelehnt statt den Bestand negativ zu machen.

**„Wie berechnen Sie den Bestellvorschlag?“**
Bestellpunktverfahren: Meldebestand = Tagesverbrauch × Lieferzeit + Sicherheitsbestand. Ist der verfügbare Bestand (inklusive bereits bestellter Ware) darunter, wird bis zum Zielbestand aufgefüllt. Bei Frischware begrenze ich die Menge auf das, was in der Haltbarkeit verkauft werden kann.

**„Was würden Sie als Nächstes verbessern?“**
Authentifizierung mit Rollen, mehrere Filialen, Migrationen mit drizzle-kit generieren statt doppelt pflegen, End-to-End-Tests mit Playwright, Backend für Produktion zu JavaScript kompilieren statt mit tsx zu starten.

**„Wie haben Sie KI eingesetzt?“**
→ siehe `docs/arbeiten-mit-ki.md`. Wichtig: ehrlich sagen, was die KI gemacht hat, und zeigen, dass ich den Code verstehe und erweitern kann.

---

## 6. Übungen, um das Projekt zu meinem eigenen zu machen

Jede Übung berührt alle Schichten. Wenn ich sie selbst (mit KI als Hilfe, aber mit eigenem Verständnis) umsetze, kann ich glaubwürdig sagen: „Das habe ich gebaut.“

1. **Storno einer offenen Bestellung** – neuer Endpunkt `DELETE /api/bestellungen/:id` (nur wenn `OFFEN`), Knopf im Frontend, Test.
2. **Inventur** – Ist-Menge einer Charge erfassen; die Differenz wird als neue Bewegung `KORREKTUR` gebucht (Achtung: SQL-`CHECK` für `typ` erweitern → neue Migration `0002_…sql`).
3. **Wochentagsfaktor** – Samstags wird mehr verkauft. Den Tagesverbrauch pro Wochentag berechnen und im Bestellvorschlag berücksichtigen.
4. **CSV-Export** der Bestandsliste.
5. **Barcode-Scanner** im Wareneingang über die Kamera (Bibliothek z. B. `@zxing/browser`).
6. **Backend nach Spring Boot portieren** – die Fachlogik ist klar getrennt; eine gute Übung für meine Java-Kenntnisse.
