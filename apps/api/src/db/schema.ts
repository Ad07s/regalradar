// Drizzle-Schema: spiegelt migrations/0001_init.sql und liefert die TypeScript-Typen für Abfragen.
import { boolean, date, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const artikel = pgTable('artikel', {
  id: serial('id').primaryKey(),
  ean: text('ean').notNull().unique(),
  name: text('name').notNull(),
  kategorie: text('kategorie').notNull(),
  einkaufspreisCent: integer('einkaufspreis_cent').notNull(),
  verkaufspreisCent: integer('verkaufspreis_cent').notNull(),
  sicherheitsbestand: integer('sicherheitsbestand').notNull().default(0),
  lieferzeitTage: integer('lieferzeit_tage').notNull().default(2),
  haltbarkeitTage: integer('haltbarkeit_tage'),
  /** false = ausgelistet: wird nicht mehr nachbestellt */
  aktiv: boolean('aktiv').notNull().default(true),
  angelegtAm: date('angelegt_am', { mode: 'string' }).notNull(),
});

export const charge = pgTable('charge', {
  id: serial('id').primaryKey(),
  artikelId: integer('artikel_id')
    .notNull()
    .references(() => artikel.id),
  menge: integer('menge').notNull(),
  mhd: date('mhd', { mode: 'string' }),
  eingangsdatum: date('eingangsdatum', { mode: 'string' }).notNull(),
  rabattProzent: integer('rabatt_prozent').notNull().default(0),
});

export const bewegungstypen = ['EINGANG', 'VERKAUF', 'ABSCHRIFT', 'KORREKTUR'] as const;
export type Bewegungstyp = (typeof bewegungstypen)[number];

export const lagerbewegung = pgTable('lagerbewegung', {
  id: serial('id').primaryKey(),
  artikelId: integer('artikel_id')
    .notNull()
    .references(() => artikel.id),
  chargeId: integer('charge_id').references(() => charge.id),
  typ: text('typ', { enum: bewegungstypen }).notNull(),
  menge: integer('menge').notNull(),
  rabattProzent: integer('rabatt_prozent').notNull().default(0),
  /** Einkaufspreis zum Buchungszeitpunkt */
  einkaufspreisCent: integer('einkaufspreis_cent').notNull(),
  /** kassierter Stückpreis nach Rabatt, nur bei Verkäufen */
  erloesCent: integer('erloes_cent'),
  grund: text('grund'),
  zeitpunkt: timestamp('zeitpunkt', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
});

export const bestellstatus = ['OFFEN', 'GELIEFERT', 'STORNIERT'] as const;
export type Bestellstatus = (typeof bestellstatus)[number];

export const bestellung = pgTable('bestellung', {
  id: serial('id').primaryKey(),
  status: text('status', { enum: bestellstatus }).notNull().default('OFFEN'),
  erstelltAm: timestamp('erstellt_am', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  geliefertAm: timestamp('geliefert_am', { withTimezone: true, mode: 'date' }),
  storniertAm: timestamp('storniert_am', { withTimezone: true, mode: 'date' }),
});

export const bestellposition = pgTable('bestellposition', {
  id: serial('id').primaryKey(),
  bestellungId: integer('bestellung_id')
    .notNull()
    .references(() => bestellung.id, { onDelete: 'cascade' }),
  artikelId: integer('artikel_id')
    .notNull()
    .references(() => artikel.id),
  menge: integer('menge').notNull(),
  /** null = noch nicht geliefert */
  gelieferteMenge: integer('gelieferte_menge'),
});

export const rabattregel = pgTable('rabattregel', {
  id: serial('id').primaryKey(),
  maxRestTage: integer('max_rest_tage').notNull().unique(),
  rabattProzent: integer('rabatt_prozent').notNull(),
});

export type Artikel = typeof artikel.$inferSelect;
export type Charge = typeof charge.$inferSelect;
export type Lagerbewegung = typeof lagerbewegung.$inferSelect;
export type Rabattregel = typeof rabattregel.$inferSelect;
