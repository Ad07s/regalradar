import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useRabattregeln, useRabattregelnSpeichern } from '../lib/queries.ts';
import { useAktion } from './Toast.tsx';
import { Abschnitt } from './ui.tsx';

interface Regel {
  id: number;
  tage: string;
  prozent: string;
}

export function RabattregelEditor() {
  const { data } = useRabattregeln();
  if (!data) return null;
  // Der key setzt das Formular zurück, sobald sich die gespeicherten Regeln ändern.
  return <Formular key={JSON.stringify(data)} gespeichert={data} />;
}

function Formular({ gespeichert }: { gespeichert: { maxRestTage: number; rabattProzent: number }[] }) {
  const start = gespeichert.map((r, id) => ({ id, tage: String(r.maxRestTage), prozent: String(r.rabattProzent) }));
  const [regeln, setRegeln] = useState<Regel[]>(start);
  const speichern = useRabattregelnSpeichern();
  const fuehreAus = useAktion();
  const geaendert = JSON.stringify(regeln) !== JSON.stringify(start);

  const aendere = (id: number, neu: Partial<Regel>) =>
    setRegeln(regeln.map((r) => (r.id === id ? { ...r, ...neu } : r)));

  function ergaenze() {
    const laengste = Math.max(0, ...regeln.map((r) => Number(r.tage)));
    const id = Math.max(-1, ...regeln.map((r) => r.id)) + 1;
    setRegeln([...regeln, { id, tage: String(Math.min(30, laengste + 2)), prozent: '10' }]);
  }

  return (
    <Abschnitt titel="Rabattregeln">
      <form
        className="p-5"
        onSubmit={(e) => {
          e.preventDefault();
          const werte = regeln.map((r) => ({ maxRestTage: Number(r.tage), rabattProzent: Number(r.prozent) }));
          fuehreAus(
            () => speichern.mutateAsync(werte),
            () => 'Rabattregeln gespeichert',
          );
        }}
      >
        <p className="mb-4 text-sm text-grau">Je näher das MHD, desto höher der Rabatt.</p>
        <ul className="space-y-2">
          {regeln.map((r) => (
            <li key={r.id} className="flex items-center gap-2 text-sm">
              <span>bis</span>
              <input
                aria-label="Tage bis zum MHD"
                className="eingabe w-14 px-1 text-center"
                type="number"
                min={0}
                max={30}
                required
                value={r.tage}
                onChange={(e) => aendere(r.id, { tage: e.target.value })}
              />
              <span>Tage</span>
              <input
                aria-label="Rabatt in Prozent"
                className="eingabe w-14 px-1 text-center"
                type="number"
                min={1}
                max={90}
                required
                value={r.prozent}
                onChange={(e) => aendere(r.id, { prozent: e.target.value })}
              />
              <span>%</span>
              <button
                type="button"
                className="ml-auto rounded-md p-2 text-grau hover:bg-vertieft hover:text-rot"
                onClick={() => setRegeln(regeln.filter((x) => x.id !== r.id))}
                aria-label={`Regel „bis ${r.tage} Tage“ entfernen`}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button type="button" className="textknopf" onClick={ergaenze} disabled={regeln.length >= 10}>
            <Plus className="size-4" aria-hidden /> Regel
          </button>
          <button type="submit" className="knopf-primaer" disabled={!geaendert || speichern.isPending}>
            Speichern
          </button>
        </div>
      </form>
    </Abschnitt>
  );
}
