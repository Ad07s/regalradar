// Live-Demo ohne Server: Das komplette Backend läuft im Browser. Dieselbe Hono-App, dieselben SQL-Migrationen
// und eine echte PostgreSQL-Datenbank (PGlite, WebAssembly) im Arbeitsspeicher. Neu laden setzt alles zurück.
import { PGlite } from '@electric-sql/pglite';
import { erstelleApp } from '@regalradar/api';
import { type Db, fuehreMigrationenAus } from '@regalradar/api/db/migration';
import * as schema from '@regalradar/api/db/schema';
import { seed } from '@regalradar/api/db/seed';
import { drizzle } from 'drizzle-orm/pglite';

const migrationen = import.meta.glob<string>('../../../api/migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
});

async function starte() {
  const client = await PGlite.create();
  const db = drizzle(client, { schema }) as unknown as Db;
  const dateien = Object.entries(migrationen).map(([pfad, sql]) => ({ name: pfad.split('/').at(-1)!, sql }));
  await fuehreMigrationenAus({ db, exec: (sql) => client.exec(sql) }, dateien);
  await seed(db, new Date());
  return erstelleApp({ db });
}

const app = starte();

export const demoFetch: typeof fetch = async (adresse, optionen) => (await app).request(adresse as string, optionen);
