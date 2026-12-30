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
