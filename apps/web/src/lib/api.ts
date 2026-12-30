// Typsicherer API-Client (ADR 0003): `hc<AppType>` kennt alle Routen des Backends.
// Ändert sich ein Endpunkt, meldet TypeScript hier sofort einen Fehler.
import type { AppType } from '@regalradar/api';
import { type ClientResponse, hc } from 'hono/client';
import type { SuccessStatusCode } from 'hono/utils/http-status';

export const api = hc<AppType>('/api');

/** Daten einer erfolgreichen Antwort (nur 2xx). */
type Erfolg<R> =
  R extends ClientResponse<infer D, infer S, infer _F> ? (S extends SuccessStatusCode ? D : never) : never;

/** Führt eine Anfrage aus und liefert typisierte Daten. Wirft bei Fehlern mit der Meldung des Backends. */
export async function abruf<R extends { ok: boolean; status: number; json(): Promise<unknown> }>(
  anfrage: Promise<R>,
): Promise<Erfolg<R>> {
  const antwort = await anfrage.catch(() => {
    throw new Error('Server nicht erreichbar. Läuft das Backend?');
  });
  const daten = (await antwort.json().catch(() => null)) as { fehler?: string } | null;
  if (!antwort.ok) throw new Error(daten?.fehler ?? `Anfrage fehlgeschlagen (${antwort.status})`);
  return daten as Erfolg<R>;
}
