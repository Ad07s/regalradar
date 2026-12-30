// Hono-App mit allen REST-Routen unter /api.
// Der exportierte Typ `AppType` wird im Frontend für den typsicheren RPC-Client genutzt (ADR 0003).
import { join } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { HTTPException } from 'hono/http-exception';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';
import { z } from 'zod';
import type { Db } from './db/client.ts';
import { isoDatum } from './domain/datum.ts';
import { istGueltigeEan } from './domain/ean.ts';
import { ladeAuswertung } from './services/auswertung.ts';
import { ladeArtikelDetail, ladeMhdListe, ladeRegeln, ladeUebersicht } from './services/bestand.ts';
import {
  ladeBestellungen,
  ladeBestellvorschlaege,
  legeBestellungAn,
  liefereBestellung,
  storniereBestellung,
} from './services/bestellungen.ts';
import {
  aendereArtikel,
  bucheVerkauf,
  bucheWareneingang,
  ersetzeRabattregeln,
  legeArtikelAn,
  MAX_VORSCHAU_TAGE,
  schreibeAb,
  schreibeAbgelaufeneAb,
  setzeRabatt,
  uebernehmeRabattvorschlaege,
} from './services/buchungen.ts';
import { ladeDashboard } from './services/dashboard.ts';
import { FachlicherFehler } from './services/fehler.ts';
import { bucheInventur, ladeInventurliste } from './services/inventur.ts';

export interface AppAbhaengigkeiten {
  db: Db;
  /** Uhr – in Tests austauschbar, damit „heute“ fest steht. */
  jetzt?: () => Date;
  log?: boolean;
  /** Ordner mit dem gebauten Frontend (apps/web/dist). Wird in Produktion mit ausgeliefert. */
  frontendOrdner?: string;
}

// Eingabefehler von Zod auf Deutsch ausgeben
z.config(z.locales.de());

type Env = { Variables: { db: Db; jetzt: Date; heute: string } };

// ---------- Validierung ----------

/** Einheitliche Fehlermeldung, wenn eine Eingabe nicht zum Zod-Schema passt. */
const validiere = <Ziel extends 'json' | 'param' | 'query', S extends z.ZodType>(ziel: Ziel, schema: S) =>
  zValidator(ziel, schema, (ergebnis, c) => {
    if (!ergebnis.success) {
      const erste = ergebnis.error.issues[0];
      const feld = erste?.path.join('.');
      return c.json(
        { fehler: `Ungültige Eingabe${feld ? ` bei „${feld}“` : ''}: ${erste?.message ?? ''}`.trim() },
        400,
      );
    }
  });

/** Größter Wert einer PostgreSQL-INTEGER-Spalte. Ohne diese Grenze gäbe es einen Datenbankfehler (500). */
const MAX_INTEGER = 2_147_483_647;
const id = z.number().int().positive().max(MAX_INTEGER);
const preisCent = z.number().int().nonnegative().max(10_000_000); // höchstens 100.000 €

const idParam = z.object({ id: z.coerce.number().int().positive().max(MAX_INTEGER) });
const isoDatumSchema = z.iso.date({ message: 'Datum im Format JJJJ-MM-TT erwartet' });
const menge = z.number().int().positive().max(100_000);

const artikelSchema = z.object({
  ean: z
    .string()
    .regex(/^(\d{8}|\d{12,14})$/, 'muss aus 8, 12, 13 oder 14 Ziffern bestehen')
    .refine(istGueltigeEan, 'Prüfziffer stimmt nicht – bitte auf Tippfehler prüfen'),
  name: z.string().trim().min(2).max(120),
  kategorie: z.string().trim().min(2).max(60),
  einkaufspreisCent: preisCent,
  verkaufspreisCent: preisCent,
  sicherheitsbestand: z.number().int().nonnegative().max(10_000),
  lieferzeitTage: z.number().int().nonnegative().max(60),
  haltbarkeitTage: z.number().int().positive().max(3650).nullable(),
});

// ---------- Routen ----------

const artikelRoutes = new Hono<Env>()
  .get('/', async (c) => c.json(await ladeUebersicht(c.var.db, c.var.heute)))
  .get('/:id', validiere('param', idParam), async (c) =>
    c.json(await ladeArtikelDetail(c.var.db, c.req.valid('param').id, c.var.heute)),
  )
  .post('/', validiere('json', artikelSchema), async (c) =>
    c.json(await legeArtikelAn(c.var.db, c.req.valid('json'), c.var.heute), 201),
  )
  .put(
    '/:id',
    validiere('param', idParam),
    validiere('json', artikelSchema.extend({ aktiv: z.boolean() })),
    async (c) => c.json(await aendereArtikel(c.var.db, c.req.valid('param').id, c.req.valid('json'))),
  );

const lagerRoutes = new Hono<Env>()
  .post(
    '/wareneingang',
    validiere('json', z.object({ artikelId: id, menge, mhd: isoDatumSchema.nullish() })),
    async (c) => c.json(await bucheWareneingang(c.var.db, c.req.valid('json'), c.var.heute, c.var.jetzt), 201),
  )
  .post('/verkauf', validiere('json', z.object({ artikelId: id, menge })), async (c) =>
    c.json({ entnahmen: await bucheVerkauf(c.var.db, c.req.valid('json'), c.var.heute, c.var.jetzt) }, 201),
  );

const inventurRoutes = new Hono<Env>()
  .get('/', async (c) => c.json(await ladeInventurliste(c.var.db)))
  .post(
    '/',
    validiere(
      'json',
      z.object({
        zaehlungen: z
          .array(
            z.object({
              artikelId: id,
              mhd: isoDatumSchema.nullable(),
              erwartet: menge,
              gezaehlt: menge.or(z.literal(0)),
            }),
          )
          .min(1)
          .max(2000),
      }),
    ),
    async (c) => c.json(await bucheInventur(c.var.db, c.req.valid('json').zaehlungen, c.var.jetzt), 201),
  );

const mhdRoutes = new Hono<Env>()
  .get('/', validiere('query', z.object({ maxTage: z.coerce.number().int().min(0).max(60).default(7) })), async (c) =>
    c.json(await ladeMhdListe(c.var.db, c.var.heute, c.req.valid('query').maxTage)),
  )
  .post(
    '/chargen/:id/rabatt',
    validiere('param', idParam),
    validiere('json', z.object({ rabattProzent: z.number().int().min(0).max(90) })),
    async (c) =>
      c.json(await setzeRabatt(c.var.db, c.req.valid('param').id, c.req.valid('json').rabattProzent, c.var.heute)),
  )
  .post(
    '/chargen/:id/abschrift',
    validiere('param', idParam),
    validiere('json', z.object({ menge: menge.optional(), grund: z.string().trim().min(2).max(100) })),
    async (c) => c.json(await schreibeAb(c.var.db, c.req.valid('param').id, c.req.valid('json'), c.var.jetzt)),
  )
  .post('/vorschlaege-uebernehmen', async (c) => c.json(await uebernehmeRabattvorschlaege(c.var.db, c.var.heute)))
  .post('/abgelaufene-abschreiben', async (c) =>
    c.json(await schreibeAbgelaufeneAb(c.var.db, c.var.heute, c.var.jetzt)),
  );

const rabattregelRoutes = new Hono<Env>()
  .get('/', async (c) => c.json(await ladeRegeln(c.var.db)))
  .put(
    '/',
    validiere(
      'json',
      z.object({
        regeln: z
          .array(
            z.object({
              maxRestTage: z.number().int().min(0).max(MAX_VORSCHAU_TAGE),
              rabattProzent: z.number().int().min(1).max(90),
            }),
          )
          .max(10),
      }),
    ),
    async (c) => {
      await ersetzeRabattregeln(c.var.db, c.req.valid('json').regeln);
      return c.json(await ladeRegeln(c.var.db));
    },
  );

const bestellRoutes = new Hono<Env>()
  .get('/', async (c) => c.json(await ladeBestellungen(c.var.db)))
  .get('/vorschlaege', async (c) => c.json(await ladeBestellvorschlaege(c.var.db, c.var.heute)))
  .post(
    '/',
    validiere(
      'json',
      z.object({
        positionen: z
          .array(z.object({ artikelId: id, menge }))
          .min(1)
          .max(200),
      }),
    ),
    async (c) => c.json(await legeBestellungAn(c.var.db, c.req.valid('json').positionen, c.var.jetzt), 201),
  )
  .post('/:id/storno', validiere('param', idParam), async (c) =>
    c.json(await storniereBestellung(c.var.db, c.req.valid('param').id, c.var.jetzt)),
  )
  .post(
    '/:id/lieferung',
    validiere('param', idParam),
    validiere(
      'json',
      z.object({
        abweichungen: z
          .array(z.object({ artikelId: id, menge: menge.or(z.literal(0)), mhd: isoDatumSchema.nullish() }))
          .max(200)
          .default([]),
      }),
    ),
    async (c) =>
      c.json(
        await liefereBestellung(
          c.var.db,
          c.req.valid('param').id,
          c.req.valid('json').abweichungen,
          c.var.heute,
          c.var.jetzt,
        ),
      ),
  );

const routes = new Hono<Env>()
  .get('/health', (c) => c.json({ status: 'ok' as const }))
  .get('/dashboard', async (c) => c.json(await ladeDashboard(c.var.db, c.var.heute)))
  .get(
    '/auswertung',
    validiere('query', z.object({ tage: z.coerce.number().int().min(1).max(365).default(30) })),
    async (c) => c.json(await ladeAuswertung(c.var.db, c.var.heute, c.req.valid('query').tage)),
  )
  .route('/artikel', artikelRoutes)
  .route('/lager', lagerRoutes)
  .route('/inventur', inventurRoutes)
  .route('/mhd', mhdRoutes)
  .route('/rabattregeln', rabattregelRoutes)
  .route('/bestellungen', bestellRoutes);

export type AppType = typeof routes;

export function erstelleApp({ db, jetzt = () => new Date(), log = false, frontendOrdner }: AppAbhaengigkeiten) {
  const app = new Hono<Env>();
  if (log) app.use(logger());
  app.use(secureHeaders());
  app.use(compress());

  app.use('/api/*', async (c, next) => {
    const zeitpunkt = jetzt();
    c.set('db', db);
    c.set('jetzt', zeitpunkt);
    c.set('heute', isoDatum(zeitpunkt));
    await next();
  });

  app.onError((err, c) => {
    if (err instanceof FachlicherFehler) return c.json({ fehler: err.message }, err.status);
    if (err instanceof HTTPException) {
      // z. B. ein Body, der kein gültiges JSON ist
      return c.json({ fehler: err.status === 400 ? 'Anfrage enthält kein gültiges JSON' : err.message }, err.status);
    }
    console.error(err);
    return c.json({ fehler: 'Interner Serverfehler' }, 500);
  });

  app.route('/api', routes);

  if (frontendOrdner) {
    // Dateinamen in /assets enthalten einen Hash: Ändert sich der Inhalt, ändert sich der Name. Deshalb
    // darf der Browser sie unbegrenzt behalten.
    app.use(
      '/assets/*',
      serveStatic({
        root: frontendOrdner,
        onFound: (_pfad, c) => c.header('Cache-Control', 'public, max-age=31536000, immutable'),
      }),
    );
    app.use('/favicon.svg', serveStatic({ root: frontendOrdner }));
    // Single-Page-App: alle anderen Pfade (außer /api) liefern index.html, React Router übernimmt.
    app.get('*', async (c, next) =>
      c.req.path.startsWith('/api') ? next() : serveStatic({ path: join(frontendOrdner, 'index.html') })(c, next),
    );
  }

  app.notFound((c) => c.json({ fehler: 'Route nicht gefunden' }, 404));
  return app;
}
