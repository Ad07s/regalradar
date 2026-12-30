import type { FormEvent } from 'react';
import { useAbschrift } from '../lib/queries.ts';
import { useAktion } from './Toast.tsx';
import { Dialog, Feld } from './ui.tsx';

const GRUENDE = ['MHD abgelaufen', 'Beschädigt', 'Verdorben', 'Rückruf', 'Sonstiges'];

export interface AbzuschreibendeCharge {
  chargeId: number;
  artikelName: string;
  menge: number;
  abgelaufen: boolean;
}

export function AbschreibenDialog({
  charge,
  onSchliessen,
}: {
  charge: AbzuschreibendeCharge | null;
  onSchliessen: () => void;
}) {
  const abschrift = useAbschrift();
  const fuehreAus = useAktion();

  async function absenden(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!charge) return;
    const f = new FormData(e.currentTarget);
    const eingabe = { chargeId: charge.chargeId, menge: Number(f.get('menge')), grund: String(f.get('grund')) };
    const geklappt = await fuehreAus(
      () => abschrift.mutateAsync(eingabe),
      (r) => `${r.menge} × ${charge.artikelName} abgeschrieben`,
    );
    if (geklappt) onSchliessen();
  }

  return (
    <Dialog offen={charge !== null} titel="Ware abschreiben" onSchliessen={onSchliessen}>
      {charge && (
        <form onSubmit={absenden}>
          <p className="mb-4 text-grau">
            {charge.artikelName}: {charge.menge} Stück in dieser Charge.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <Feld name="Menge">
              <input
                name="menge"
                className="eingabe"
                type="number"
                min={1}
                max={charge.menge}
                required
                defaultValue={charge.menge}
              />
            </Feld>
            <Feld name="Grund">
              <select
                name="grund"
                className="eingabe"
                defaultValue={charge.abgelaufen ? 'MHD abgelaufen' : 'Beschädigt'}
              >
                {GRUENDE.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </Feld>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="knopf-sekundaer" onClick={onSchliessen}>
              Abbrechen
            </button>
            <button type="submit" className="knopf-gefahr" disabled={abschrift.isPending}>
              Abschreiben
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
