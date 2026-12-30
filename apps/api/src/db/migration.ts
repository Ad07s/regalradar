// Führt SQL-Migrationen aus. Woher die Dateien kommen, ist egal: Der Server liest sie von der Festplatte,
// die Live-Demo hat sie im JavaScript-Bündel.
import { sql } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type * as schema from './schema.ts';

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface Datenbank {
  db: Db;
  /** Führt rohes SQL aus (mehrere Anweisungen erlaubt) – nur für Migrationen. */
  exec: (sql: string) => Promise<unknown>;
}

/** Spielt alle noch nicht ausgeführten Migrationen der Reihe nach ein und liefert ihre Namen. */
export async function fuehreMigrationenAus(datenbank: Datenbank, dateien: { name: string; sql: string }[]) {
  await datenbank.exec(
    'CREATE TABLE IF NOT EXISTS _migration (name TEXT PRIMARY KEY, ausgefuehrt_am TIMESTAMPTZ NOT NULL DEFAULT now())',
  );
  const erledigt = await datenbank.db.select({ name: sql<string>`name` }).from(sql`_migration`);
  const offen = dateien
    .filter((d) => !erledigt.some((e) => e.name === d.name))
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const d of offen) {
    await datenbank.exec(`BEGIN;\n${d.sql}\nINSERT INTO _migration (name) VALUES ('${d.name}');\nCOMMIT;`);
  }
  return offen.map((d) => d.name);
}
