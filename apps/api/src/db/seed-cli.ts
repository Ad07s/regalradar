// `npm run seed` – setzt die Datenbank auf frische Testdaten zurück.
import { migriere, verbinde } from './client.ts';
import { leereDatenbank, seed } from './seed.ts';

const datenbank = await verbinde();
await migriere(datenbank);
await leereDatenbank(datenbank.db);
const info = await seed(datenbank.db, new Date());
console.log(
  `Testdaten erzeugt: ${info.artikel} Artikel, ${info.chargen} Chargen, ${info.bewegungen} Bewegungen, ${info.bestellungen} Bestellungen`,
);
await datenbank.schliessen();
