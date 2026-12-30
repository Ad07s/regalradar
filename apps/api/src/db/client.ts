// Datenbankverbindung: PostgreSQL, wenn DATABASE_URL gesetzt ist, sonst PGlite (Postgres als WebAssembly).
// Siehe docs/decisions/0002-postgres-und-pglite.md
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import pg from 'pg';
import * as schema from './schema.ts';

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface Datenbank {
  db: Db;
  /** Führt rohes SQL aus (mehrere Anweisungen erlaubt) – nur für Migrationen. */
  exec: (sql: string) => Promise<void>;
  schliessen: () => Promise<void>;
}

/**
 * @param ziel PostgreSQL-URL, `'memory'` für eine flüchtige PGlite-Datenbank (Tests)
 *             oder nichts für PGlite im Ordner apps/api/data/
 */
export async function verbinde(ziel: string | undefined = process.env.DATABASE_URL): Promise<Datenbank> {
  if (ziel && ziel !== 'memory') {
    const pool = new pg.Pool({ connectionString: ziel });
    return {
      db: drizzlePg(pool, { schema }) as unknown as Db,
      exec: async (sql) => {
        await pool.query(sql);
      },
      schliessen: () => pool.end(),
    };
  }

  const datenordner = ziel === 'memory' ? undefined : fileURLToPath(new URL('../../data/pglite', import.meta.url));
  if (datenordner) await mkdir(datenordner, { recursive: true });
  const client = new PGlite(datenordner);
  return {
    db: drizzlePglite(client, { schema }) as unknown as Db,
    exec: async (sql) => {
      await client.exec(sql);
    },
    schliessen: () => client.close(),
  };
}

/** Spielt alle noch nicht ausgeführten SQL-Dateien aus migrations/ in alphabetischer Reihenfolge ein. */
export async function migriere(datenbank: Datenbank): Promise<string[]> {
  const ordner = new URL('../../migrations/', import.meta.url);
  await datenbank.exec(
    'CREATE TABLE IF NOT EXISTS _migration (name TEXT PRIMARY KEY, ausgefuehrt_am TIMESTAMPTZ NOT NULL DEFAULT now())',
  );
  const erledigt = await datenbank.db.execute(sql`SELECT name FROM _migration`);
  const namen = new Set(zeilen<{ name: string }>(erledigt).map((z) => z.name));

  const dateien = (await readdir(ordner)).filter((d) => d.endsWith('.sql')).sort();
  const neu: string[] = [];
  for (const datei of dateien) {
    if (namen.has(datei)) continue;
    const inhalt = await readFile(new URL(datei, ordner), 'utf8');
    await datenbank.exec(`BEGIN;\n${inhalt}\nINSERT INTO _migration (name) VALUES ('${datei}');\nCOMMIT;`);
    neu.push(datei);
  }
  return neu;
}

/** node-postgres und PGlite liefern Ergebnisse leicht unterschiedlich – hier vereinheitlicht. */
export function zeilen<T>(ergebnis: unknown): T[] {
  if (Array.isArray(ergebnis)) return ergebnis as T[];
  return ((ergebnis as { rows?: T[] }).rows ?? []) as T[];
}
