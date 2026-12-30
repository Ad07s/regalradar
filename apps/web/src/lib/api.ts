// Typsicherer API-Client (ADR 0003): `hc<AppType>` kennt alle Routen des Backends.
// Ändert sich ein Endpunkt, meldet TypeScript hier sofort einen Fehler.
import type { AppType } from '@regalradar/api';
import { hc, type ClientResponse } from 'hono/client';
import type { SuccessStatusCode } from 'hono/utils/http-status';

export const api = hc<AppType>('/api');

export class ApiFehler extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Erfolgreiche Antwortdaten eines Hono-Client-Aufrufs (nur 2xx-Antworten). */
type Erfolg<R> =
  R extends ClientResponse<infer D, infer S, infer _F> ? (S extends SuccessStatusCode ? D : never) : never;

/**
 * Führt eine Anfrage aus, wirft bei Fehlern einen `ApiFehler` mit der Meldung des Backends
 * und liefert sonst die typisierten Daten.
 */
export async function abruf<R extends { ok: boolean; status: number; json(): Promise<unknown> }>(
  anfrage: Promise<R>,
): Promise<Erfolg<R>> {
  let antwort: R;
  try {
    antwort = await anfrage;
  } catch {
    throw new ApiFehler('Server nicht erreichbar – läuft das Backend?', 0);
  }
  const daten = (await antwort.json().catch(() => null)) as { fehler?: string } | null;
  if (!antwort.ok) throw new ApiFehler(daten?.fehler ?? `Anfrage fehlgeschlagen (${antwort.status})`, antwort.status);
  return daten as Erfolg<R>;
}
