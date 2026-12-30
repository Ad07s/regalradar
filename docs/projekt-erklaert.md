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

`apps/web/src/pages/ArtikelDetailSeite.tsx`, Funktion `Buchen`:

```tsx
const verkauf = useVerkauf();
const fuehreAus = useAktion();
// …
fuehreAus(
  () => verkauf.mutateAsync({ artikelId: a.id, menge }),
  () => `${menge} Stück verkauft`,
);
```

`useAktion` (`components/Toast.tsx`) führt eine Buchung aus und zeigt danach entweder den Erfolgstext oder die Fehlermeldung des Servers. So steht das `try/catch` nur an einer einzigen Stelle.

### Schritt 2 – Die Mutation (Frontend)

`apps/web/src/lib/queries.ts`:

```ts
function useAenderung(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries() });
}

export const useVerkauf = () =>
  useAenderung((json) => abruf(api.lager.verkauf.$post({ json })));
```

- `useMutation` kommt von **TanStack Query**. Es kümmert sich um den Ladezustand (`isPending`) und Fehler.
- `api.lager.verkauf.$post(...)` ist der **typsichere Client**. Er weiß, dass es den Pfad `/api/lager/verkauf` gibt und dass er `{ artikelId, menge }` erwartet. Tippfehler → TypeScript-Fehler.
- `invalidateQueries()` lädt danach alle Daten neu, damit Bestand, Startseite usw. sofort stimmen.

### Schritt 3 – Die Route (Backend)

`apps/api/src/app.ts`:

```ts
.post('/verkauf', validiere('json', z.object({ artikelId: id, menge })), async (c) =>
  c.json({ entnahmen: await bucheVerkauf(c.var.db, c.req.valid('json'), c.var.heute, c.var.jetzt) }, 201),
)
```

- **Zod** prüft die Eingabe. Schickt jemand `menge: -5` oder `"abc"`, antwortet der Server mit 400 und einer deutschen Fehlermeldung, bevor überhaupt Code läuft.
- `c.var.db`, `c.var.heute` werden von einer **Middleware** gesetzt (weiter unten in `erstelleApp`). So kann man in Tests eine feste Uhr einsetzen.

### Schritt 4 – Der Service (Backend)

`apps/api/src/services/buchungen.ts`, Funktion `bucheVerkauf`:

1. Artikel laden (404, falls es ihn nicht gibt).
2. In einer **Transaktion**: alle Chargen des Artikels laden und **sperren** (`SELECT … FOR UPDATE`). Verkauft eine zweite Kasse gleichzeitig denselben Artikel, wartet sie hier, bis der erste Verkauf fertig ist, und sieht dann den neuen Bestand.
3. `planeEntnahme(...)` aus der Fachlogik fragen, aus welchen Chargen verkauft wird.
4. Für jede Entnahme die Charge verringern und eine Zeile in `lagerbewegung` schreiben, mit dem Preis von heute.

Transaktion heißt: Entweder klappt alles, oder nichts wird gespeichert. Ohne Transaktion könnte z. B. die Charge verringert, aber die Bewegung nicht gespeichert werden.

### Schritt 5 – Die Fachlogik (Backend)

`apps/api/src/domain/fefo.ts`, Funktion `planeEntnahme`: abgelaufene Chargen herausfiltern, nach MHD sortieren, von vorne abbuchen. **Keine Datenbank, kein HTTP** – nur Eingabe rein, Ergebnis raus. Deshalb ist sie in `test/domain.test.ts` in wenigen Zeilen getestet.

### Schritt 6 – Zurück

Der Service gibt die Entnahmen zurück → Route macht JSON daraus → `abruf()` im Frontend prüft den Status → Meldung „1 Stück verkauft“ → `onSuccess` lädt die Daten neu.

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

### Warum steht der Preis in jeder Bewegung?
Die erste Version hat den Umsatz mit dem aktuellen Artikelpreis berechnet. Sobald man Preise ändern kann, wäre das falsch: Eine Erhöhung heute würde den Umsatz vom letzten Monat mit erhöhen. Migration `0002` hält deshalb bei jeder Buchung Einkaufspreis und Erlös fest.

### Was sagt die Prognose?
`domain/prognose.ts` spielt den Abverkauf durch: Bei 4 Verkäufen am Tag und 3 Verkaufstagen gehen 12 Stück weg, von 20 bleiben also 8 übrig. Nur dafür schlägt die App einen Rabatt vor. Ein Rabatt auf Ware, die sich ohnehin verkauft, wäre verschenkte Marge. → `docs/fachlogik.md` §6

### Was ist eine Migration?
Eine nummerierte SQL-Datei, die das Datenbankschema ändert. Die Tabelle `_migration` merkt sich, welche schon gelaufen sind. So lässt sich das Schema ändern, ohne Daten zu verlieren. Eine Datei, die schon ausgeliefert ist, ändert man nie mehr – man schreibt eine neue.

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
| `apps/api/test/api.test.ts` | ganze API | echte Hono-App + In-Memory-PGlite |
| `apps/api/test/robustheit.test.ts` | früher gefundene Fehler | damit sie nicht wiederkommen (Regressionstests) |
| `apps/api/test/nebenlaeufigkeit.test.ts` | gleichzeitige Buchungen | nur gegen echtes PostgreSQL (`TEST_DATABASE_URL`) |
| `apps/api/test/migration.test.ts` | Migration alter Daten | startet mit dem Schema von Version 0.1 |
| `apps/web/src/lib/lib.test.ts` | Formatierung, Barcode, CSV | reine Funktionen |
| `e2e/ablaeufe.spec.ts` | Arbeitsabläufe | klickt im echten Browser (Playwright) |
| `e2e/handy.spec.ts` | Handyansicht | nichts darf über den Rand laufen |
| `e2e/demo.spec.ts` | Live-Demo ohne Server | nur Dateien, Backend im Browser |
| `e2e/barrierefreiheit.spec.ts` | Kontraste, Beschriftungen | axe, hell und dunkel |

`npm test` führt die schnellen Tests aus, `npm run build && npm run build:demo && npm run e2e` die Browsertests. Die GitHub Action (`.github/workflows/ci.yml`) macht beides bei jedem Push und prüft dazu Typen, Stil und toten Code.

---

## 5. Fragen, die im Vorstellungsgespräch kommen könnten

**„Erklären Sie die Architektur.“**
Monorepo mit React-Frontend und Hono-Backend in TypeScript. Im Backend drei Schichten: Routen mit Zod-Validierung, Services mit Datenbankzugriff, und die Fachlogik als reine Funktionen. Das Frontend nutzt einen typsicheren RPC-Client und TanStack Query.

**„Warum haben Sie die Fachlogik von der Datenbank getrennt?“**
Testbarkeit und Verständlichkeit. Die Formeln für Meldebestand oder FEFO kann ich ohne Datenbank testen, und man findet sie an einer Stelle.

**„Was passiert, wenn zwei Kassen gleichzeitig denselben Artikel verkaufen?“**
Jeder Verkauf läuft in einer Transaktion und sperrt die Chargen des Artikels mit `SELECT … FOR UPDATE`. Die zweite Kasse wartet kurz und rechnet dann mit dem neuen Bestand. Ist nicht mehr genug da, bekommt sie einen Fehler 409. Dafür gibt es einen Test, der acht Verkäufe gleichzeitig auf fünf Stück loslässt: Genau fünf klappen.

**„Welche interessanten Fehler gab es im Projekt?“**
Zwei gute Beispiele, beide hat die KI beim Prüfen ihrer eigenen Arbeit entdeckt. Erstens: Ein Doppelklick auf „Lieferung einbuchen“ konnte die Ware doppelt einbuchen. Das fiel in den Tests nicht auf, weil PGlite nur eine Verbindung kennt. Erst Tests gegen echtes PostgreSQL haben es gezeigt. Zweitens: Die Inventur zeigte Zahnpasta zweimal an, weil sie aus zwei Lieferungen stammte. Im Regal kann das niemand unterscheiden. Jetzt wird pro Artikel und MHD gezählt.

**„Warum haben Sie das Diagramm selbst gebaut?“**
Die Diagrammbibliothek machte mit rund 400 kB fast die Hälfte des JavaScripts aus, gebraucht wurden nur einfache Säulen. Bei Liniendiagrammen, Zoom oder vielen Datenreihen würde ich wieder eine Bibliothek nehmen. → ADR 0004

**„Wie berechnen Sie den Bestellvorschlag?“**
Bestellpunktverfahren: Meldebestand = Tagesverbrauch × Lieferzeit + Sicherheitsbestand. Erreicht der verfügbare Bestand (inklusive bereits bestellter Ware) diesen Wert, wird bis zum Zielbestand aufgefüllt. Frischware wird öfter und in kleineren Mengen bestellt, und nie mehr, als innerhalb der Haltbarkeit verkauft werden kann.

**„Was würden Sie als Nächstes verbessern?“**
Anmeldung mit Rollen, mehrere Filialen, eine Prognose nach Wochentagen, Migrationen mit drizzle-kit generieren statt doppelt pflegen, das Backend für Produktion zu JavaScript kompilieren statt mit tsx zu starten.

**„Wie haben Sie KI eingesetzt?“**
→ siehe `docs/arbeiten-mit-ki.md`. Wichtig: ehrlich sagen, was die KI gemacht hat, und zeigen, dass ich den Code verstehe und erweitern kann.

---

## 6. Übungen, um das Projekt zu meinem eigenen zu machen

Jede Übung berührt alle Schichten. Wenn ich sie selbst (mit KI als Hilfe, aber mit eigenem Verständnis) umsetze, kann ich glaubwürdig sagen: „Das habe ich gebaut.“

1. **Abschrift zurücknehmen** – ein Knopf „Rückgängig“ für versehentliche Abschriften. Neuer Endpunkt, der die Menge zurückbucht und eine Bewegung `KORREKTUR` schreibt. Als Vorlage dient `services/inventur.ts`.
2. **Prognose nach Wochentagen** – samstags wird mehr verkauft, sonntags gar nicht. Den Verbrauch pro Wochentag berechnen und in `domain/prognose.ts` berücksichtigen. Zuerst die Tests schreiben!
3. **Lieferanten** – Tabelle `lieferant`, jeder Artikel gehört zu einem, und aus den Vorschlägen entsteht eine Bestellung pro Lieferant (Migration `0007_…sql`).
4. **Barcode-Scanner über die Handykamera** im Wareneingang (Bibliothek z. B. `@zxing/browser`).
5. **Anmeldung** – zwei Rollen; nur die Filialleitung darf bestellen und Regeln ändern.
6. **Backend nach Spring Boot portieren** – die Fachlogik ist klar getrennt; eine gute Übung für meine Java-Kenntnisse.
