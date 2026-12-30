// Datenbankverbindung unter Node.js: PostgreSQL, wenn DATABASE_URL gesetzt ist, sonst PGlite
// (Postgres als WebAssembly). Siehe docs/decisions/0002-postgres-und-pglite.md
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import pg from 'pg';
import { type Datenbank, type Db, fuehreMigrationenAus } from './migration.ts';
import * as schema from './schema.ts';

interface Verbindung extends Datenbank {
  schliessen: () => Promise<void>;
}

/**
 * @param ziel PostgreSQL-URL, `'memory'` für eine flüchtige PGlite-Datenbank (Tests)
 *             oder nichts für PGlite im Ordner apps/api/data/
 */
export async function verbinde(ziel: string | undefined = process.env.DATABASE_URL): Promise<Verbindung> {
  if (ziel && ziel !== 'memory') {
    const pool = new pg.Pool({ connectionString: ziel });
    return {
      db: drizzlePg(pool, { schema }) as unknown as Db,
      exec: (sql) => pool.query(sql),
      schliessen: () => pool.end(),
    };
  }

  const datenordner = ziel === 'memory' ? undefined : fileURLToPath(new URL('../../data/pglite', import.meta.url));
  if (datenordner) await mkdir(datenordner, { recursive: true });
  const client = new PGlite(datenordner);
  return {
    db: drizzlePglite(client, { schema }) as unknown as Db,
    exec: (sql) => client.exec(sql),
    schliessen: () => client.close(),
  };
}

/** Spielt alle neuen SQL-Dateien aus migrations/ ein. */
export async function migriere(datenbank: Datenbank): Promise<string[]> {
  const ordner = new URL('../../migrations/', import.meta.url);
  const namen = (await readdir(ordner)).filter((name) => name.endsWith('.sql'));
  const dateien = await Promise.all(
    namen.map(async (name) => ({ name, sql: await readFile(new URL(name, ordner), 'utf8') })),
  );
  return fuehreMigrationenAus(datenbank, dateien);
}
