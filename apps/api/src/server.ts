// Startpunkt des Backends: verbindet die Datenbank, spielt Migrationen ein,
// füllt beim ersten Start Testdaten ein und startet den HTTP-Server.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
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

// Wurde das Frontend gebaut (npm run build), liefert das Backend es gleich mit aus.
const frontendOrdner = fileURLToPath(new URL('../../web/dist', import.meta.url));
const mitFrontend = existsSync(frontendOrdner);

const app = erstelleApp({ db: datenbank.db, log: true, frontendOrdner: mitFrontend ? frontendOrdner : undefined });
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
