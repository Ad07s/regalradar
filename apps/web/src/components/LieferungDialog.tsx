// Wareneingangskontrolle: Menge und MHD jeder Position mit der Lieferung vergleichen, dann einbuchen.
import type { FormEvent } from 'react';
import { heuteIso, plusTageIso } from '../lib/format.ts';
import { type Bestellung, useLieferungEinbuchen } from '../lib/queries.ts';
import { useAktion } from './Toast.tsx';
import { Dialog } from './ui.tsx';

export function LieferungDialog({
  bestellung: b,
  onSchliessen,
}: {
  bestellung: Bestellung | null;
  onSchliessen: () => void;
}) {
  const einbuchen = useLieferungEinbuchen();
  const fuehreAus = useAktion();

  async function absenden(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!b) return;
    const f = new FormData(e.currentTarget);
    const abweichungen = b.positionen.map(({ artikelId }) => ({
      artikelId,
      menge: Number(f.get(`menge-${artikelId}`)),
      mhd: f.get(`mhd-${artikelId}`)?.toString() || null,
    }));
    const geklappt = await fuehreAus(
      () => einbuchen.mutateAsync({ id: b.id, abweichungen }),
      () => `Lieferung zu Bestellung #${b.id} eingebucht`,
    );
    if (geklappt) onSchliessen();
  }

  return (
    <Dialog breit offen={b !== null} titel={`Lieferung zu Bestellung #${b?.id}`} onSchliessen={onSchliessen}>
      {b && (
        <form onSubmit={absenden}>
          <p className="mb-4 text-grau">Zähle nach und übernimm das MHD vom Etikett. Was fehlt, bekommt die Menge 0.</p>
          <ul className="divide-y divide-linie border-y border-linie">
            {b.positionen.map((p) => (
              <li
                key={p.artikelId}
                className="grid grid-cols-[5.5rem_1fr] items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[1fr_5.5rem_10rem]"
              >
                <div className="col-span-2 sm:col-span-1">
                  <div className="font-semibold">{p.name}</div>
                  <div className="text-sm text-grau">{p.menge} bestellt</div>
                </div>
                <input
                  name={`menge-${p.artikelId}`}
                  aria-label={`Gelieferte Menge ${p.name}`}
                  className="eingabe text-right tabular-nums"
                  type="number"
                  min={0}
                  required
                  defaultValue={p.menge}
                />
                {p.haltbarkeitTage === null ? (
                  <span className="text-sm text-grau">Ohne MHD</span>
                ) : (
                  <input
                    name={`mhd-${p.artikelId}`}
                    aria-label={`MHD ${p.name}`}
                    className="eingabe"
                    type="date"
                    required
                    min={heuteIso()}
                    defaultValue={plusTageIso(heuteIso(), p.haltbarkeitTage)}
                  />
                )}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="knopf-sekundaer" onClick={onSchliessen}>
              Abbrechen
            </button>
            <button type="submit" className="knopf-primaer" disabled={einbuchen.isPending}>
              Lieferung einbuchen
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
