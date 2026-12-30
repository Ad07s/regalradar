import { useState, type FormEvent } from 'react';
import { useAbschrift } from '../lib/queries.ts';
import { fehlertext, useToast } from './Toast.tsx';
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
  return (
    <Dialog offen={charge !== null} titel="Ware abschreiben" onSchliessen={onSchliessen}>
      {charge && <Formular key={charge.chargeId} charge={charge} onFertig={onSchliessen} />}
    </Dialog>
  );
}

function Formular({ charge, onFertig }: { charge: AbzuschreibendeCharge; onFertig: () => void }) {
  const [menge, setMenge] = useState(String(charge.menge));
  const [grund, setGrund] = useState(charge.abgelaufen ? GRUENDE[0]! : 'Beschädigt');
  const abschrift = useAbschrift();
  const toast = useToast();

  async function absenden(e: FormEvent) {
    e.preventDefault();
    try {
      const r = await abschrift.mutateAsync({ chargeId: charge.chargeId, menge: Number(menge), grund });
      toast(`${r.menge} × ${charge.artikelName} abgeschrieben`);
      onFertig();
    } catch (err) {
      toast(fehlertext(err), 'fehler');
    }
  }

  return (
    <form onSubmit={absenden} className="space-y-3">
      <p className="text-grau">
        {charge.artikelName}, noch {charge.menge} Stück in dieser Charge.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Feld name="Menge">
          <input
            className="eingabe"
            type="number"
            min={1}
            max={charge.menge}
            required
            value={menge}
            onChange={(e) => setMenge(e.target.value)}
          />
        </Feld>
        <Feld name="Grund">
          <select className="eingabe" value={grund} onChange={(e) => setGrund(e.target.value)}>
            {GRUENDE.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </Feld>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="knopf-sekundaer" onClick={onFertig}>
          Abbrechen
        </button>
        <button type="submit" className="knopf-gefahr" disabled={abschrift.isPending}>
          Abschreiben
        </button>
      </div>
    </form>
  );
}
