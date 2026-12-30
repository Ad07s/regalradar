// Alle Datenabfragen und Änderungen an einer Stelle (TanStack Query).
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { abruf, api } from './api.ts';

/** Body-Typ eines POST- oder PUT-Endpunkts */
type Body<F extends (args: never) => unknown> = Parameters<F>[0] extends { json: infer J } ? J : never;
const pfad = (id: number) => ({ param: { id: String(id) } });

// ---------- Lesen ----------

export const useDashboard = () => useQuery({ queryKey: ['dashboard'], queryFn: () => abruf(api.dashboard.$get()) });

export const useArtikelListe = () => useQuery({ queryKey: ['artikel'], queryFn: () => abruf(api.artikel.$get()) });

export const useArtikelDetail = (id: number) =>
  useQuery({ queryKey: ['artikel', id], queryFn: () => abruf(api.artikel[':id'].$get(pfad(id))) });

export const useMhdListe = () =>
  useQuery({ queryKey: ['mhd'], queryFn: () => abruf(api.mhd.$get({ query: { maxTage: '7' } })) });

export const useRabattregeln = () =>
  useQuery({ queryKey: ['rabattregeln'], queryFn: () => abruf(api.rabattregeln.$get()) });

export const useBestellvorschlaege = () =>
  useQuery({ queryKey: ['bestellungen', 'vorschlaege'], queryFn: () => abruf(api.bestellungen.vorschlaege.$get()) });

export const useBestellungen = () =>
  useQuery({ queryKey: ['bestellungen'], queryFn: () => abruf(api.bestellungen.$get()) });

export const useInventurliste = () => useQuery({ queryKey: ['inventur'], queryFn: () => abruf(api.inventur.$get()) });

export const useAuswertung = (tage: number) =>
  useQuery({
    queryKey: ['auswertung', tage],
    queryFn: () => abruf(api.auswertung.$get({ query: { tage: String(tage) } })),
    placeholderData: keepPreviousData, // beim Wechsel des Zeitraums nicht kurz leer werden
  });

// ---------- Ändern ----------

/** Eine Buchung verändert fast alle Ansichten (Bestand, Dashboard, Vorschläge …) – danach alles neu laden. */
function useAenderung<Eingabe, Antwort>(mutationFn: (eingabe: Eingabe) => Promise<Antwort>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries() });
}

export const useArtikelAnlegen = () =>
  useAenderung((json: Body<typeof api.artikel.$post>) => abruf(api.artikel.$post({ json })));

export const useArtikelAendern = (id: number) =>
  useAenderung((json: Body<(typeof api.artikel)[':id']['$put']>) =>
    abruf(api.artikel[':id'].$put({ ...pfad(id), json })),
  );

export const useWareneingang = () =>
  useAenderung((json: Body<typeof api.lager.wareneingang.$post>) => abruf(api.lager.wareneingang.$post({ json })));

export const useVerkauf = () =>
  useAenderung((json: Body<typeof api.lager.verkauf.$post>) => abruf(api.lager.verkauf.$post({ json })));

export const useRabattSetzen = () =>
  useAenderung(({ chargeId, rabattProzent }: { chargeId: number; rabattProzent: number }) =>
    abruf(api.mhd.chargen[':id'].rabatt.$post({ ...pfad(chargeId), json: { rabattProzent } })),
  );

export const useVorschlaegeUebernehmen = () => useAenderung(() => abruf(api.mhd['vorschlaege-uebernehmen'].$post()));

export const useAbschrift = () =>
  useAenderung(({ chargeId, ...json }: { chargeId: number; menge?: number; grund: string }) =>
    abruf(api.mhd.chargen[':id'].abschrift.$post({ ...pfad(chargeId), json })),
  );

export const useAbgelaufeneAbschreiben = () => useAenderung(() => abruf(api.mhd['abgelaufene-abschreiben'].$post()));

export const useRabattregelnSpeichern = () =>
  useAenderung((regeln: { maxRestTage: number; rabattProzent: number }[]) =>
    abruf(api.rabattregeln.$put({ json: { regeln } })),
  );

export const useBestellungAnlegen = () =>
  useAenderung((positionen: { artikelId: number; menge: number }[]) =>
    abruf(api.bestellungen.$post({ json: { positionen } })),
  );

export const useBestellungStornieren = () =>
  useAenderung((id: number) => abruf(api.bestellungen[':id'].storno.$post(pfad(id))));

export const useLieferungEinbuchen = () =>
  useAenderung(({ id, ...json }: { id: number } & Body<(typeof api.bestellungen)[':id']['lieferung']['$post']>) =>
    abruf(api.bestellungen[':id'].lieferung.$post({ ...pfad(id), json })),
  );

export const useInventurBuchen = () =>
  useAenderung((zaehlungen: { artikelId: number; mhd: string | null; erwartet: number; gezaehlt: number }[]) =>
    abruf(api.inventur.$post({ json: { zaehlungen } })),
  );

// ---------- Typen der Antworten ----------

type Daten<H extends (...args: never[]) => { data: unknown }> = NonNullable<ReturnType<H>['data']>;
export type Artikel = Daten<typeof useArtikelListe>[number];
export type MhdEintrag = Daten<typeof useMhdListe>[number];
export type Bestellung = Daten<typeof useBestellungen>[number];
export type Inventurzeile = Daten<typeof useInventurliste>[number];
