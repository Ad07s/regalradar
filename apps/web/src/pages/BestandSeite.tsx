import { Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { NeuerArtikelDialog } from '../components/NeuerArtikelDialog.tsx';
import { AbcMarke, Abschnitt, Fehlerhinweis, Laden, Leer, Seitenkopf, StatusMarke } from '../components/ui.tsx';
import { datum, euro, zahl } from '../lib/format.ts';
import { useArtikelListe } from '../lib/queries.ts';

const FILTER = [
  { wert: 'alle', text: 'Alle' },
  { wert: 'nachbestellen', text: 'Nachbestellen' },
  { wert: 'mhd', text: 'MHD bald/kritisch' },
  { wert: 'abgelaufen', text: 'Mit abgelaufener Ware' },
] as const;
type Filter = (typeof FILTER)[number]['wert'];

export function BestandSeite() {
  const { data, isPending, error } = useArtikelListe();
  const navigate = useNavigate();
  const [suche, setSuche] = useState('');
  const [kategorie, setKategorie] = useState('');
  const [filter, setFilter] = useState<Filter>('alle');
  const [dialogOffen, setDialogOffen] = useState(false);

  const kategorien = useMemo(() => [...new Set(data?.map((a) => a.kategorie))].sort(), [data]);

  const gefiltert = useMemo(() => {
    const s = suche.trim().toLowerCase();
    return (data ?? []).filter((a) => {
      if (s && !a.name.toLowerCase().includes(s) && !a.ean.includes(s)) return false;
      if (kategorie && a.kategorie !== kategorie) return false;
      if (filter === 'nachbestellen') return a.disposition.bestellen;
      if (filter === 'mhd') return a.mhdStatus === 'kritisch' || a.mhdStatus === 'bald';
      if (filter === 'abgelaufen') return a.davonAbgelaufen > 0;
      return true;
    });
  }, [data, suche, kategorie, filter]);

  const gesamtwert = gefiltert.reduce((s, a) => s + a.bestandswertCent, 0);

  return (
    <>
      <Seitenkopf
        titel="Bestand"
        text="Alle Artikel der Filiale mit Bestand, Meldebestand und nächstem MHD."
        aktionen={
          <button type="button" className="knopf-primaer" onClick={() => setDialogOffen(true)}>
            <Plus className="size-4" aria-hidden /> Neuer Artikel
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="relative min-w-60 flex-1">
          <span className="sr-only">Suchen</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-grau"
            aria-hidden
          />
          <input
            className="eingabe pl-9"
            placeholder="Name oder EAN suchen"
            value={suche}
            onChange={(e) => setSuche(e.target.value)}
            type="search"
          />
        </label>
        <label>
          <span className="sr-only">Kategorie</span>
          <select className="eingabe w-auto" value={kategorie} onChange={(e) => setKategorie(e.target.value)}>
            <option value="">Alle Kategorien</option>
            {kategorien.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter">
        {FILTER.map((f) => (
          <button
            key={f.wert}
            type="button"
            aria-pressed={filter === f.wert}
            onClick={() => setFilter(f.wert)}
            className={`rounded-full border px-3 py-1 text-sm font-medium ${
              filter === f.wert ? 'border-tinte bg-tinte text-white' : 'border-linie bg-flaeche hover:border-grau'
            }`}
          >
            {f.text}
          </button>
        ))}
      </div>

      {isPending ? (
        <Laden />
      ) : error ? (
        <Fehlerhinweis fehler={error} />
      ) : (
        <Abschnitt>
          {gefiltert.length === 0 ? (
            <Leer>Kein Artikel passt zur Suche. Filter zurücksetzen oder einen neuen Artikel anlegen.</Leer>
          ) : (
            <div className="overflow-x-auto">
              <table className="tabelle">
                <thead>
                  <tr>
                    <th>Artikel</th>
                    <th>Kategorie</th>
                    <th title="ABC-Klasse nach Umsatz">ABC</th>
                    <th className="zahl">Bestand</th>
                    <th className="zahl">Meldebestand</th>
                    <th className="zahl">Reichweite</th>
                    <th>Nächstes MHD</th>
                    <th className="zahl">Wert</th>
                  </tr>
                </thead>
                <tbody>
                  {gefiltert.map((a) => (
                    <tr key={a.id} className="cursor-pointer" onClick={() => navigate(`/artikel/${a.id}`)}>
                      <td>
                        <Link
                          to={`/artikel/${a.id}`}
                          className="font-medium hover:text-regal"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {a.name}
                        </Link>
                        <div className="text-xs text-grau tabular-nums">{a.ean}</div>
                      </td>
                      <td className="text-grau">{a.kategorie}</td>
                      <td>
                        <AbcMarke klasse={a.abc} />
                      </td>
                      <td className="zahl">
                        <span className={a.disposition.bestellen ? 'font-semibold text-ampel-rot' : ''}>
                          {a.bestand}
                        </span>
                        {a.offeneMenge > 0 && <div className="text-xs text-grau">+{a.offeneMenge} bestellt</div>}
                      </td>
                      <td className="zahl text-grau">{a.disposition.meldebestand}</td>
                      <td className="zahl text-grau">
                        {a.disposition.reichweiteTage === null ? '–' : `${zahl(a.disposition.reichweiteTage)} T.`}
                      </td>
                      <td>
                        {a.naechstesMhd ? (
                          <div className="flex items-center gap-2">
                            <span className="tabular-nums">{datum(a.naechstesMhd, true)}</span>
                            {a.mhdStatus !== 'ok' && <StatusMarke status={a.mhdStatus} />}
                          </div>
                        ) : (
                          <span className="text-grau">–</span>
                        )}
                      </td>
                      <td className="zahl">{euro(a.bestandswertCent)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={7} className="px-3 py-2.5 text-sm text-grau">
                      {gefiltert.length} von {data.length} Artikeln
                    </td>
                    <td className="zahl px-3 py-2.5 font-semibold">{euro(gesamtwert)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Abschnitt>
      )}

      <NeuerArtikelDialog offen={dialogOffen} onSchliessen={() => setDialogOffen(false)} kategorien={kategorien} />
    </>
  );
}
