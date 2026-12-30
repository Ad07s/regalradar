import { ArrowDown, ArrowUp, Download, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ArtikelFormular } from '../components/ArtikelFormular.tsx';
import { useAktion } from '../components/Toast.tsx';
import {
  AbcMarke,
  Abschnitt,
  Dialog,
  Fehlerhinweis,
  Laden,
  Leer,
  Marke,
  Seitenkopf,
  StatusMarke,
  Umschalter,
} from '../components/ui.tsx';
import { alsCsv, ladeHerunter } from '../lib/csv.ts';
import { datum, euro, heuteIso } from '../lib/format.ts';
import { type Artikel, useArtikelAnlegen, useArtikelListe } from '../lib/queries.ts';

const FILTER = [
  { wert: 'alle', text: 'Alle', passt: () => true },
  { wert: 'nachbestellen', text: 'Nachbestellen', passt: (a: Artikel) => a.disposition.bestellen },
  { wert: 'mhd', text: 'Läuft bald ab', passt: (a: Artikel) => a.mhdStatus === 'kritisch' || a.mhdStatus === 'bald' },
  { wert: 'abgelaufen', text: 'Abgelaufen', passt: (a: Artikel) => a.davonAbgelaufen > 0 },
  { wert: 'ausgelistet', text: 'Ausgelistet', passt: (a: Artikel) => !a.aktiv },
] as const;

/** Verkaufbarer Bestand, also ohne abgelaufene Ware */
const verkaufbar = (a: Artikel) => a.bestand - a.davonAbgelaufen;

const SPALTEN = [
  { id: 'name', text: 'Artikel', wert: (a: Artikel) => a.name },
  { id: 'abc', text: 'ABC', wert: (a: Artikel) => a.abc },
  { id: 'bestand', text: 'Bestand', wert: verkaufbar, zahl: true },
  { id: 'melde', text: 'Meldebestand', wert: (a: Artikel) => a.disposition.meldebestand, zahl: true },
  { id: 'reichweite', text: 'Reicht für', wert: (a: Artikel) => a.disposition.reichweiteTage ?? Infinity, zahl: true },
  { id: 'mhd', text: 'Nächstes MHD', wert: (a: Artikel) => a.naechstesMhd ?? '9999' },
  { id: 'wert', text: 'Warenwert', wert: (a: Artikel) => a.bestandswertCent, zahl: true },
] as const;

function vergleiche(a: string | number, b: string | number): number {
  if (typeof a === 'string' && typeof b === 'string') return a.localeCompare(b, 'de');
  return a === b ? 0 : a < b ? -1 : 1;
}

function exportiere(liste: Artikel[]) {
  const kopf = ['EAN', 'Artikel', 'Kategorie', 'ABC', 'Bestand', 'davon abgelaufen', 'Meldebestand', 'Nächstes MHD'];
  const zeilen = liste.map((a) => [
    a.ean,
    a.name,
    a.kategorie,
    a.abc,
    a.bestand,
    a.davonAbgelaufen,
    a.disposition.meldebestand,
    a.naechstesMhd && datum(a.naechstesMhd, true),
    a.einkaufspreisCent / 100,
    a.verkaufspreisCent / 100,
    a.bestandswertCent / 100,
  ]);
  const csv = alsCsv([...kopf, 'Einkaufspreis', 'Verkaufspreis', 'Warenwert'], zeilen);
  ladeHerunter(`bestand-${heuteIso()}.csv`, csv);
}

export function BestandSeite() {
  const { data, isPending, error } = useArtikelListe();
  const navigate = useNavigate();
  // Suche, Filter und Sortierung stehen in der Adresse: So bleiben sie erhalten, wenn man zurückgeht.
  const [params, setParams] = useSearchParams();
  const [dialogOffen, setDialogOffen] = useState(false);
  const anlegen = useArtikelAnlegen();
  const fuehreAus = useAktion();

  if (isPending) return <Laden />;
  if (error) return <Fehlerhinweis fehler={error} />;

  function setze(name: string, wert: string) {
    const neu = new URLSearchParams(params);
    if (wert) neu.set(name, wert);
    else neu.delete(name);
    setParams(neu, { replace: true });
  }

  const suche = params.get('suche') ?? '';
  const kategorie = params.get('kategorie') ?? '';
  const filter = FILTER.find((f) => f.wert === params.get('filter')) ?? FILTER[0];
  const spalte = SPALTEN.find((s) => s.id === params.get('sortierung')) ?? SPALTEN[0];
  const absteigend = params.get('richtung') === 'ab';

  const kategorien = [...new Set(data.map((a) => a.kategorie))].sort((a, b) => a.localeCompare(b, 'de'));
  const gesucht = suche.trim().toLowerCase();
  const inSuche = data.filter(
    (a) =>
      (!kategorie || a.kategorie === kategorie) && (a.name.toLowerCase().includes(gesucht) || a.ean.includes(gesucht)),
  );
  const liste = inSuche
    .filter(filter.passt)
    .sort((a, b) => (absteigend ? -1 : 1) * vergleiche(spalte.wert(a), spalte.wert(b)));

  function sortiere(id: string) {
    const neu = new URLSearchParams(params);
    neu.set('sortierung', id);
    if (id === spalte.id && !absteigend) neu.set('richtung', 'ab');
    else neu.delete('richtung');
    setParams(neu, { replace: true });
  }

  return (
    <>
      <Seitenkopf
        titel="Bestand"
        aktionen={
          <>
            <button
              type="button"
              className="knopf-sekundaer"
              onClick={() => exportiere(liste)}
              disabled={!liste.length}
            >
              <Download className="size-4" aria-hidden /> Als CSV
            </button>
            <button type="button" className="knopf-primaer" onClick={() => setDialogOffen(true)}>
              <Plus className="size-4" aria-hidden /> Neuer Artikel
            </button>
          </>
        }
      />

      <div className="mb-3 flex flex-wrap gap-2">
        <label className="relative min-w-56 flex-1">
          <span className="sr-only">Nach Name oder EAN suchen</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-grau"
            aria-hidden
          />
          <input
            type="search"
            className="eingabe pl-9"
            placeholder="Name oder EAN"
            value={suche}
            onChange={(e) => setze('suche', e.target.value)}
          />
        </label>
        <select
          aria-label="Kategorie"
          className="eingabe w-auto"
          value={kategorie}
          onChange={(e) => setze('kategorie', e.target.value)}
        >
          <option value="">Alle Kategorien</option>
          {kategorien.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </div>
      <div className="mb-3">
        <Umschalter
          name="Filter"
          optionen={FILTER.map((f) => ({ wert: f.wert, text: f.text, zahl: inSuche.filter(f.passt).length }))}
          wert={filter.wert}
          onWechsel={(wert) => setze('filter', wert === 'alle' ? '' : wert)}
        />
      </div>

      <Abschnitt>
        {liste.length === 0 ? (
          <Leer>
            Kein Artikel passt dazu.{' '}
            <button type="button" className="textknopf" onClick={() => setParams({}, { replace: true })}>
              Suche und Filter zurücksetzen
            </button>
          </Leer>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabelle">
              <thead>
                <tr>
                  {SPALTEN.map((s) => {
                    const aktiv = s.id === spalte.id;
                    const Pfeil = absteigend ? ArrowDown : ArrowUp;
                    return (
                      <th
                        key={s.id}
                        className={'zahl' in s ? 'zahl' : ''}
                        aria-sort={aktiv ? (absteigend ? 'descending' : 'ascending') : undefined}
                      >
                        <button
                          type="button"
                          onClick={() => sortiere(s.id)}
                          className={`inline-flex items-center gap-1 hover:text-tinte ${aktiv ? 'text-tinte' : ''}`}
                        >
                          {s.text}
                          {aktiv && <Pfeil className="size-3.5" aria-hidden />}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {liste.map((a) => (
                  <Zeile key={a.id} artikel={a} />
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-linie">
                  <td colSpan={6} className="text-grau">
                    {liste.length === data.length
                      ? `${data.length} Artikel`
                      : `${liste.length} von ${data.length} Artikeln`}
                  </td>
                  <td className="zahl font-semibold">{euro(liste.reduce((s, a) => s + a.bestandswertCent, 0))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Abschnitt>

      <Dialog offen={dialogOffen} titel="Neuer Artikel" onSchliessen={() => setDialogOffen(false)}>
        <ArtikelFormular
          knopf="Artikel anlegen"
          onAbbrechen={() => setDialogOffen(false)}
          onSpeichern={({ aktiv: _, ...daten }) =>
            fuehreAus(
              async () => {
                const neu = await anlegen.mutateAsync(daten);
                navigate(`/artikel/${neu.id}`);
                return neu;
              },
              (neu) => `„${neu.name}“ angelegt`,
            )
          }
        />
      </Dialog>
    </>
  );
}

function Zeile({ artikel: a }: { artikel: Artikel }) {
  const reichweite = a.disposition.reichweiteTage;
  return (
    <tr className="relative hover:bg-vertieft">
      <td className="min-w-52">
        {/* Der Link deckt die ganze Zeile ab: überall klickbar, per Tastatur erreichbar, in neuem Tab zu öffnen */}
        <Link to={`/artikel/${a.id}`} className="font-semibold after:absolute after:inset-0">
          {a.name}
        </Link>
        <div className="text-xs text-grau">
          {a.kategorie}
          {!a.aktiv && <span className="font-semibold"> (ausgelistet)</span>}
        </div>
      </td>
      <td>
        <AbcMarke klasse={a.abc} />
      </td>
      <td className="zahl">
        <span className={a.disposition.bestellen ? 'font-bold text-rot' : 'font-semibold'}>{verkaufbar(a)}</span>
        {a.offeneMenge > 0 && <div className="text-xs whitespace-nowrap text-grau">{a.offeneMenge} bestellt</div>}
      </td>
      <td className="zahl text-grau">{a.disposition.meldebestand}</td>
      <td className="zahl whitespace-nowrap text-grau">
        {reichweite === null ? '–' : reichweite === 1 ? '1 Tag' : `${reichweite} Tage`}
      </td>
      <td className="whitespace-nowrap">
        {a.naechstesMhd === null ? (
          <span className="text-grau">–</span>
        ) : (
          <>
            <span className="mr-2 tabular-nums">{datum(a.naechstesMhd, true)}</span>
            {a.davonAbgelaufen > 0 ? (
              <Marke stil="bg-rot-hell text-rot">{a.davonAbgelaufen} abgelaufen</Marke>
            ) : (
              a.mhdStatus !== 'ok' && <StatusMarke status={a.mhdStatus} />
            )}
          </>
        )}
      </td>
      <td className="zahl whitespace-nowrap">{euro(a.bestandswertCent)}</td>
    </tr>
  );
}
