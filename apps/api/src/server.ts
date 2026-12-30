// Startpunkt des Backends: verbindet die Datenbank, spielt Migrationen ein,
// füllt beim ersten Start Testdaten ein und startet den HTTP-Server.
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

const app = erstelleApp({ db: datenbank.db, log: true });
const server = serve({ fetch: app.fetch, port: PORT }, (info) => {
  console.log(`RegalRadar-API läuft auf http://localhost:${info.port}/api`);
});

const beenden = async () => {
  server.close();
  await datenbank.schliessen();
  process.exit(0);
};
process.on('SIGINT', beenden);
process.on('SIGTERM', beenden);
