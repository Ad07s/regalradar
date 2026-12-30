// Migrationen müssen auch auf einer Datenbank funktionieren, in der schon Daten stehen.
import { readFile } from 'node:fs/promises';
import { sql } from 'drizzle-orm';
import { expect, it } from 'vitest';
import { migriere, verbinde } from '../src/db/client.ts';
import { lagerbewegung } from '../src/db/schema.ts';

it('übernimmt bestehende Daten aus Version 0.1', async () => {
  const d = await verbinde('memory');
  const start = await readFile(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8');
  await d.exec(`${start}
    CREATE TABLE _migration (name TEXT PRIMARY KEY, ausgefuehrt_am TIMESTAMPTZ NOT NULL DEFAULT now());
    INSERT INTO _migration (name) VALUES ('0001_init.sql');
    INSERT INTO artikel (ean, name, kategorie, einkaufspreis_cent, verkaufspreis_cent) VALUES ('1', 'Alt', 'Test', 60, 199);
    INSERT INTO lagerbewegung (artikel_id, typ, menge, rabatt_prozent) VALUES (1, 'EINGANG', 9, 0), (1, 'VERKAUF', 2, 30);`);

  const neu = await migriere(d);
  expect(neu).toContain('0002_preise_in_bewegungen.sql');
  expect(await migriere(d)).toEqual([]); // ein zweiter Lauf ändert nichts

  const [eingang, verkauf] = await d.db.select().from(lagerbewegung).orderBy(sql`id`);
  expect(eingang).toMatchObject({ einkaufspreisCent: 60, erloesCent: null });
  expect(verkauf).toMatchObject({ einkaufspreisCent: 60, erloesCent: 139 });
  await d.schliessen();
});
