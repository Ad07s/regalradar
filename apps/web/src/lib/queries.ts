// Alle Datenabfragen und Änderungen an einer Stelle (TanStack Query).
// Nach jeder Änderung werden die betroffenen Abfragen neu geladen.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { abruf, api } from './api.ts';

export const schluessel = {
  dashboard: ['dashboard'] as const,
  artikel: ['artikel'] as const,
  artikelDetail: (id: number) => ['artikel', id] as const,
  mhd: (maxTage: number) => ['mhd', maxTage] as const,
  rabattregeln: ['rabattregeln'] as const,
  vorschlaege: ['bestellungen', 'vorschlaege'] as const,
  bestellungen: ['bestellungen', 'liste'] as const,
};

// ---------- Lesen ----------

export const useDashboard = () =>
  useQuery({ queryKey: schluessel.dashboard, queryFn: () => abruf(api.dashboard.$get()) });

export const useArtikelListe = () =>
  useQuery({ queryKey: schluessel.artikel, queryFn: () => abruf(api.artikel.$get()) });

export const useArtikelDetail = (id: number) =>
  useQuery({
    queryKey: schluessel.artikelDetail(id),
    queryFn: () => abruf(api.artikel[':id'].$get({ param: { id: String(id) } })),
  });

export const useMhdListe = (maxTage: number) =>
  useQuery({
    queryKey: schluessel.mhd(maxTage),
    queryFn: () => abruf(api.mhd.$get({ query: { maxTage: String(maxTage) } })),
  });

export const useRabattregeln = () =>
  useQuery({ queryKey: schluessel.rabattregeln, queryFn: () => abruf(api.rabattregeln.$get()) });

export const useBestellvorschlaege = () =>
  useQuery({ queryKey: schluessel.vorschlaege, queryFn: () => abruf(api.bestellungen.vorschlaege.$get()) });

export const useBestellungen = () =>
  useQuery({ queryKey: schluessel.bestellungen, queryFn: () => abruf(api.bestellungen.$get()) });

// ---------- Ändern ----------

/** Nach Lagerbuchungen ändern sich fast alle Ansichten – deshalb alles neu laden. */
function useAllesNeuLaden() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export function useWareneingang() {
  const neuLaden = useAllesNeuLaden();
  return useMutation({
    mutationFn: (json: { artikelId: number; menge: number; mhd: string | null }) =>
      abruf(api.lager.wareneingang.$post({ json })),
    onSuccess: neuLaden,
  });
}

export function useVerkauf() {
  const neuLaden = useAllesNeuLaden();
  return useMutation({
    mutationFn: (json: { artikelId: number; menge: number }) => abruf(api.lager.verkauf.$post({ json })),
    onSuccess: neuLaden,
  });
}

export function useRabattSetzen() {
  const neuLaden = useAllesNeuLaden();
  return useMutation({
    mutationFn: ({ chargeId, rabattProzent }: { chargeId: number; rabattProzent: number }) =>
      abruf(api.mhd.chargen[':id'].rabatt.$post({ param: { id: String(chargeId) }, json: { rabattProzent } })),
    onSuccess: neuLaden,
  });
}

export function useAbschrift() {
  const neuLaden = useAllesNeuLaden();
  return useMutation({
    mutationFn: ({ chargeId, ...json }: { chargeId: number; menge?: number; grund: string }) =>
      abruf(api.mhd.chargen[':id'].abschrift.$post({ param: { id: String(chargeId) }, json })),
    onSuccess: neuLaden,
  });
}

export function useAbgelaufeneAbschreiben() {
  const neuLaden = useAllesNeuLaden();
  return useMutation({
    mutationFn: () => abruf(api.mhd['abgelaufene-abschreiben'].$post()),
    onSuccess: neuLaden,
  });
}

export function useRabattregelnSpeichern() {
  const neuLaden = useAllesNeuLaden();
  return useMutation({
    mutationFn: (regeln: { maxRestTage: number; rabattProzent: number }[]) =>
      abruf(api.rabattregeln.$put({ json: { regeln } })),
    onSuccess: neuLaden,
  });
}

export function useBestellungAnlegen() {
  const neuLaden = useAllesNeuLaden();
  return useMutation({
    mutationFn: (positionen: { artikelId: number; menge: number }[]) =>
      abruf(api.bestellungen.$post({ json: { positionen } })),
    onSuccess: neuLaden,
  });
}

export function useLieferungEinbuchen() {
  const neuLaden = useAllesNeuLaden();
  return useMutation({
    mutationFn: (id: number) => abruf(api.bestellungen[':id'].lieferung.$post({ param: { id: String(id) } })),
    onSuccess: neuLaden,
  });
}

export function useArtikelAnlegen() {
  const neuLaden = useAllesNeuLaden();
  return useMutation({
    mutationFn: (json: Parameters<typeof api.artikel.$post>[0]['json']) => abruf(api.artikel.$post({ json })),
    onSuccess: neuLaden,
  });
}
