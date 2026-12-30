import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useRabattregeln, useRabattregelnSpeichern } from '../lib/queries.ts';
import { fehlertext, useToast } from './Toast.tsx';
import { Abschnitt, Laden } from './ui.tsx';

type Regel = { maxRestTage: number; rabattProzent: number };

export function RabattregelEditor() {
  const { data, isPending } = useRabattregeln();
  return (
    <Abschnitt titel="Rabattregeln">
      {isPending || !data ? <Laden /> : <Formular key={JSON.stringify(data)} start={data} />}
    </Abschnitt>
  );
}

function Formular({ start }: { start: Regel[] }) {
  const [regeln, setRegeln] = useState(start);
  const speichern = useRabattregelnSpeichern();
  const toast = useToast();
  const geaendert = JSON.stringify(regeln) !== JSON.stringify(start);

  const aendere = (i: number, feld: keyof Regel, wert: string) =>
    setRegeln(regeln.map((r, j) => (j === i ? { ...r, [feld]: Number(wert) } : r)));

  async function absenden() {
    try {
      const sortiert = [...regeln].sort((a, b) => a.maxRestTage - b.maxRestTage);
      await speichern.mutateAsync(sortiert);
      toast('Rabattregeln gespeichert');
    } catch (err) {
      toast(fehlertext(err), 'fehler');
    }
  }

  return (
    <div className="p-4">
      <p className="mb-3 text-sm text-grau">Es gilt die erste Regel, deren Tagesgrenze passt.</p>
      <ul className="space-y-2">
        {regeln.map((r, i) => (
          <li key={i} className="flex items-center gap-2 text-sm">
            <span className="text-grau">bis</span>
            <input
              aria-label="Resttage bis"
              className="eingabe w-14 px-2 text-center"
              type="number"
              min={0}
              max={30}
              value={r.maxRestTage}
              onChange={(e) => aendere(i, 'maxRestTage', e.target.value)}
            />
            <span className="text-grau">Tage</span>
            <input
              aria-label="Rabatt in Prozent"
              className="eingabe w-14 px-2 text-center"
              type="number"
              min={1}
              max={90}
              value={r.rabattProzent}
              onChange={(e) => aendere(i, 'rabattProzent', e.target.value)}
            />
            <span className="text-grau">%</span>
            <button
              type="button"
              className="ml-auto rounded p-1 text-grau hover:text-ampel-rot"
              onClick={() => setRegeln(regeln.filter((_, j) => j !== i))}
              aria-label={`Regel bis ${r.maxRestTage} Tage entfernen`}
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="knopf-sekundaer"
          onClick={() =>
            setRegeln([
              ...regeln,
              { maxRestTage: Math.max(0, ...regeln.map((r) => r.maxRestTage)) + 2, rabattProzent: 10 },
            ])
          }
          disabled={regeln.length >= 10}
        >
          Regel hinzufügen
        </button>
        <button type="button" className="knopf-primaer" onClick={absenden} disabled={!geaendert || speichern.isPending}>
          Speichern
        </button>
      </div>
    </div>
  );
}
