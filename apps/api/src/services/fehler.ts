/** Fachlicher Fehler mit passendem HTTP-Status. Wird in app.ts in eine JSON-Antwort `{ fehler }` übersetzt. */
export class FachlicherFehler extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 409 = 400,
  ) {
    super(message);
    this.name = 'FachlicherFehler';
  }
}

export const nichtGefunden = (was: string) => new FachlicherFehler(`${was} nicht gefunden`, 404);

/** true, wenn die Datenbank einen Datensatz wegen eines UNIQUE-Constraints abgelehnt hat (PostgreSQL-Code 23505). */
export function istDoppelt(fehler: unknown): boolean {
  const ursache = fehler instanceof Error ? (fehler.cause ?? fehler) : fehler;
  return (ursache as { code?: string } | null)?.code === '23505';
}
