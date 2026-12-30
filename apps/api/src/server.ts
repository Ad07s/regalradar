// Startpunkt des Backends: verbindet die Datenbank, spielt Migrationen ein, füllt beim ersten Start
// Testdaten ein und startet den HTTP-Server. In Produktion liefert er auch das gebaute Frontend aus.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { secureHeaders } from 'hono/secure-headers';
import { erstelleApp } from './app.ts';
import { migriere, verbinde } from './db/client.ts';
import { istLeer, seed } from './db/seed.ts';

const PORT = Number(process.env.PORT ?? 3000);

const datenbank = await verbinde();
const neu = await migriere(datenbank);
if (neu.length > 0) console.log(`Migrationen eingespielt: ${neu.join(', ')}`);

if (await istLeer(datenbank.db)) {
  console.log('Leere Datenbank – erzeuge Testdaten …');
  const info = await seed(datenbank.db, new Date());
  console.log(`  ${info.artikel} Artikel, ${info.chargen} Chargen, ${info.bewegungen} Bewegungen`);
}

const app = new Hono();
app.use(secureHeaders());
app.use(compress());
app.route('/', erstelleApp({ db: datenbank.db, log: true }));

// Wurde das Frontend gebaut (npm run build), liefert das Backend es gleich mit aus.
const frontend = fileURLToPath(new URL('../../web/dist', import.meta.url));
const mitFrontend = existsSync(frontend);
if (mitFrontend) {
  // Dateinamen in /assets enthalten einen Hash: Ändert sich der Inhalt, ändert sich der Name. Deshalb
  // darf der Browser sie unbegrenzt behalten.
  app.use(
    '/assets/*',
    serveStatic({
      root: frontend,
      onFound: (_pfad, c) => c.header('Cache-Control', 'public, max-age=31536000, immutable'),
    }),
  );
  app.use('/favicon.svg', serveStatic({ root: frontend }));
  // Single-Page-App: Alle anderen Pfade liefern index.html, den Rest übernimmt React Router.
  app.get('*', serveStatic({ path: join(frontend, 'index.html') }));
}

const server = serve({ fetch: app.fetch, port: PORT }, (info) => {
  console.log(`RegalRadar-API läuft auf http://localhost:${info.port}/api`);
  if (mitFrontend) console.log(`Frontend: http://localhost:${info.port}`);
});

const beenden = async () => {
  server.close();
  await datenbank.schliessen();
  process.exit(0);
};
process.on('SIGINT', beenden);
process.on('SIGTERM', beenden);
