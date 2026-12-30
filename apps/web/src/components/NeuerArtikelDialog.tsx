import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { euroZuCent } from '../lib/format.ts';
import { useArtikelAnlegen } from '../lib/queries.ts';
import { fehlertext, useToast } from './Toast.tsx';
import { Dialog, Feld } from './ui.tsx';

const LEER = {
  name: '',
  ean: '',
  kategorie: '',
  ek: '',
  vk: '',
  sicherheitsbestand: '3',
  lieferzeitTage: '2',
  mitMhd: false,
  haltbarkeitTage: '14',
};

export function NeuerArtikelDialog({
  offen,
  onSchliessen,
  kategorien,
}: {
  offen: boolean;
  onSchliessen: () => void;
  kategorien: string[];
}) {
  const [f, setF] = useState(LEER);
  const [fehler, setFehler] = useState<string | null>(null);
  const anlegen = useArtikelAnlegen();
  const toast = useToast();
  const navigate = useNavigate();

  const setze = (feld: keyof typeof LEER) => (e: { target: { value: string } }) =>
    setF({ ...f, [feld]: e.target.value });

  function schliessen() {
    setF(LEER);
    setFehler(null);
    onSchliessen();
  }

  async function absenden(e: FormEvent) {
    e.preventDefault();
    const ek = euroZuCent(f.ek);
    const vk = euroZuCent(f.vk);
    if (ek === null || vk === null) return setFehler('Preise bitte als Eurobetrag eingeben, z. B. 1,29');
    if (vk < ek) return setFehler('Der Verkaufspreis liegt unter dem Einkaufspreis');
    try {
      const neu = await anlegen.mutateAsync({
        name: f.name,
        ean: f.ean,
        kategorie: f.kategorie,
        einkaufspreisCent: ek,
        verkaufspreisCent: vk,
        sicherheitsbestand: Number(f.sicherheitsbestand),
        lieferzeitTage: Number(f.lieferzeitTage),
        haltbarkeitTage: f.mitMhd ? Number(f.haltbarkeitTage) : null,
      });
      toast(`„${neu.name}“ angelegt`);
      schliessen();
      navigate(`/artikel/${neu.id}`);
    } catch (err) {
      setFehler(fehlertext(err));
    }
  }

  return (
    <Dialog offen={offen} titel="Neuer Artikel" onSchliessen={schliessen}>
      <form onSubmit={absenden} className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Feld name="Bezeichnung">
            <input className="eingabe" required minLength={2} value={f.name} onChange={setze('name')} autoFocus />
          </Feld>
        </div>
        <Feld name="EAN" hinweis="8 bis 14 Ziffern">
          <input
            className="eingabe tabular-nums"
            required
            inputMode="numeric"
            pattern="\d{8,14}"
            value={f.ean}
            onChange={setze('ean')}
          />
        </Feld>
        <Feld name="Kategorie">
          <input className="eingabe" required list="kategorien" value={f.kategorie} onChange={setze('kategorie')} />
          <datalist id="kategorien">
            {kategorien.map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>
        </Feld>
        <Feld name="Einkaufspreis (€)">
          <input
            className="eingabe"
            required
            inputMode="decimal"
            placeholder="0,79"
            value={f.ek}
            onChange={setze('ek')}
          />
        </Feld>
        <Feld name="Verkaufspreis (€)">
          <input
            className="eingabe"
            required
            inputMode="decimal"
            placeholder="1,45"
            value={f.vk}
            onChange={setze('vk')}
          />
        </Feld>
        <Feld name="Sicherheitsbestand" hinweis="Puffer gegen Schwankungen">
          <input
            className="eingabe"
            type="number"
            min={0}
            required
            value={f.sicherheitsbestand}
            onChange={setze('sicherheitsbestand')}
          />
        </Feld>
        <Feld name="Lieferzeit (Tage)">
          <input
            className="eingabe"
            type="number"
            min={0}
            max={60}
            required
            value={f.lieferzeitTage}
            onChange={setze('lieferzeitTage')}
          />
        </Feld>
        <label className="col-span-2 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-regal"
            checked={f.mitMhd}
            onChange={(e) => setF({ ...f, mitMhd: e.target.checked })}
          />
          Artikel hat ein Mindesthaltbarkeitsdatum
        </label>
        {f.mitMhd && (
          <Feld name="Übliche Haltbarkeit (Tage)" hinweis="Wird bei Lieferungen als MHD vorgeschlagen">
            <input
              className="eingabe"
              type="number"
              min={1}
              required
              value={f.haltbarkeitTage}
              onChange={setze('haltbarkeitTage')}
            />
          </Feld>
        )}
        {fehler && (
          <p className="col-span-2 text-sm text-ampel-rot" role="alert">
            {fehler}
          </p>
        )}
        <div className="col-span-2 mt-2 flex justify-end gap-2">
          <button type="button" className="knopf-sekundaer" onClick={schliessen}>
            Abbrechen
          </button>
          <button type="submit" className="knopf-primaer" disabled={anlegen.isPending}>
            Artikel anlegen
          </button>
        </div>
      </form>
    </Dialog>
  );
}
