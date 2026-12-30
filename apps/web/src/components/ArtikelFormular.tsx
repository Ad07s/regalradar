// Formular zum Anlegen und Bearbeiten eines Artikels.
import { type FormEvent, useState } from 'react';
import { centZuEingabe, euroZuCent } from '../lib/format.ts';
import { type Artikel, useArtikelListe } from '../lib/queries.ts';
import { Feld } from './ui.tsx';

export type Artikeldaten = Pick<
  Artikel,
  | 'name'
  | 'ean'
  | 'kategorie'
  | 'einkaufspreisCent'
  | 'verkaufspreisCent'
  | 'sicherheitsbestand'
  | 'lieferzeitTage'
  | 'haltbarkeitTage'
  | 'aktiv'
>;

export function ArtikelFormular({
  start,
  knopf,
  onSpeichern,
  onAbbrechen,
}: {
  /** vorhandener Artikel beim Bearbeiten */
  start?: Artikeldaten;
  knopf: string;
  onSpeichern: (daten: Artikeldaten) => Promise<unknown>;
  onAbbrechen: () => void;
}) {
  const { data: artikel } = useArtikelListe();
  const kategorien = [...new Set(artikel?.map((a) => a.kategorie))].sort((a, b) => a.localeCompare(b, 'de'));
  const [mitMhd, setMitMhd] = useState(start ? start.haltbarkeitTage !== null : false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);

  async function absenden(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (feld: string) => String(f.get(feld) ?? '').trim();
    const ek = euroZuCent(text('ek'));
    const vk = euroZuCent(text('vk'));
    if (ek === null || vk === null) return setFehler('Preise bitte als Eurobetrag eingeben, z. B. 1,29');
    if (vk < ek) return setFehler('Der Verkaufspreis liegt unter dem Einkaufspreis');
    setFehler(null);
    setLaeuft(true);
    await onSpeichern({
      name: text('name'),
      ean: text('ean'),
      kategorie: text('kategorie'),
      einkaufspreisCent: ek,
      verkaufspreisCent: vk,
      sicherheitsbestand: Number(text('sicherheitsbestand')),
      lieferzeitTage: Number(text('lieferzeitTage')),
      haltbarkeitTage: mitMhd ? Number(text('haltbarkeitTage')) : null,
      aktiv: start === undefined || f.get('ausgelistet') === null,
    });
    setLaeuft(false);
  }

  return (
    <form onSubmit={absenden} className="grid grid-cols-2 gap-4">
      <Feld name="Bezeichnung" className="col-span-2">
        <input name="name" className="eingabe" required minLength={2} maxLength={120} defaultValue={start?.name} />
      </Feld>
      <Feld name="EAN" hinweis="Nummer unter dem Barcode">
        <input
          name="ean"
          className="eingabe tabular-nums"
          required
          inputMode="numeric"
          pattern="\d{8}|\d{12,14}"
          title="8, 12, 13 oder 14 Ziffern"
          defaultValue={start?.ean}
        />
      </Feld>
      <Feld name="Kategorie">
        <input
          name="kategorie"
          className="eingabe"
          required
          minLength={2}
          list="kategorien"
          defaultValue={start?.kategorie}
        />
        <datalist id="kategorien">
          {kategorien.map((k) => (
            <option key={k} value={k} />
          ))}
        </datalist>
      </Feld>
      <Feld name="Einkaufspreis in Euro">
        <input
          name="ek"
          className="eingabe"
          required
          inputMode="decimal"
          placeholder="0,79"
          defaultValue={start && centZuEingabe(start.einkaufspreisCent)}
        />
      </Feld>
      <Feld name="Verkaufspreis in Euro">
        <input
          name="vk"
          className="eingabe"
          required
          inputMode="decimal"
          placeholder="1,45"
          defaultValue={start && centZuEingabe(start.verkaufspreisCent)}
        />
      </Feld>
      <Feld name="Sicherheitsbestand" hinweis="Puffer für ungewöhnlich starke Tage">
        <input
          name="sicherheitsbestand"
          className="eingabe"
          type="number"
          min={0}
          max={10000}
          required
          defaultValue={start?.sicherheitsbestand ?? 3}
        />
      </Feld>
      <Feld name="Lieferzeit in Tagen">
        <input
          name="lieferzeitTage"
          className="eingabe"
          type="number"
          min={0}
          max={60}
          required
          defaultValue={start?.lieferzeitTage ?? 2}
        />
      </Feld>
      <label className="col-span-2 flex items-center gap-2.5 text-sm">
        <input
          type="checkbox"
          className="size-4.5 accent-primaer"
          checked={mitMhd}
          onChange={(e) => setMitMhd(e.target.checked)}
        />
        Hat ein Mindesthaltbarkeitsdatum
      </label>
      {mitMhd && (
        <Feld
          name="Übliche Haltbarkeit in Tagen"
          hinweis="Vorschlag für das MHD bei Lieferungen"
          className="col-span-2"
        >
          <input
            name="haltbarkeitTage"
            className="eingabe"
            type="number"
            min={1}
            max={3650}
            required
            defaultValue={start?.haltbarkeitTage ?? 14}
          />
        </Feld>
      )}
      {start && (
        <label className="col-span-2 flex items-start gap-2.5 text-sm">
          <input
            type="checkbox"
            name="ausgelistet"
            className="mt-0.5 size-4.5 accent-primaer"
            defaultChecked={!start.aktiv}
          />
          <span>
            Ausgelistet
            <span className="block text-xs text-grau">
              Restbestand wird noch verkauft, aber nicht mehr nachbestellt.
            </span>
          </span>
        </label>
      )}
      {fehler && (
        <p className="col-span-2 text-sm font-medium text-rot" role="alert">
          {fehler}
        </p>
      )}
      <div className="col-span-2 mt-2 flex justify-end gap-2">
        <button type="button" className="knopf-sekundaer" onClick={onAbbrechen}>
          Abbrechen
        </button>
        <button type="submit" className="knopf-primaer" disabled={laeuft}>
          {knopf}
        </button>
      </div>
    </form>
  );
}
