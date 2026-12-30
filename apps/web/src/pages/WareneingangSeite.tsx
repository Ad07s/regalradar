import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { fehlertext, useToast } from '../components/Toast.tsx';
import { Abschnitt, Feld, Laden, Seitenkopf } from '../components/ui.tsx';
import { datum, heuteIso, plusTageIso } from '../lib/format.ts';
import { useArtikelListe, useWareneingang } from '../lib/queries.ts';

interface Gebucht {
  name: string;
  artikelId: number;
  menge: number;
  mhd: string | null;
  zeit: string;
}

export function WareneingangSeite() {
  const { data: artikel, isPending } = useArtikelListe();
  const eingang = useWareneingang();
  const toast = useToast();
  const [artikelId, setArtikelId] = useState('');
  const [menge, setMenge] = useState('');
  const [mhd, setMhd] = useState('');
  const [gebucht, setGebucht] = useState<Gebucht[]>([]);
  const artikelFeld = useRef<HTMLSelectElement>(null);

  const gewaehlt = artikel?.find((a) => a.id === Number(artikelId));
  const nachKategorie = useMemo(() => {
    const gruppen = new Map<string, NonNullable<typeof artikel>>();
    for (const a of artikel ?? []) gruppen.set(a.kategorie, [...(gruppen.get(a.kategorie) ?? []), a]);
    return [...gruppen].sort(([a], [b]) => a.localeCompare(b, 'de'));
  }, [artikel]);

  function waehle(id: string) {
    setArtikelId(id);
    const a = artikel?.find((x) => x.id === Number(id));
    setMhd(a?.haltbarkeitTage ? plusTageIso(heuteIso(), a.haltbarkeitTage) : '');
  }

  async function absenden(e: FormEvent) {
    e.preventDefault();
    if (!gewaehlt) return;
    try {
      await eingang.mutateAsync({ artikelId: gewaehlt.id, menge: Number(menge), mhd: mhd || null });
      setGebucht([
        {
          name: gewaehlt.name,
          artikelId: gewaehlt.id,
          menge: Number(menge),
          mhd: mhd || null,
          zeit: new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
        },
        ...gebucht,
      ]);
      toast(`${menge} × ${gewaehlt.name} eingebucht`);
      setArtikelId('');
      setMenge('');
      setMhd('');
      artikelFeld.current?.focus();
    } catch (err) {
      toast(fehlertext(err), 'fehler');
    }
  }

  return (
    <>
      <Seitenkopf
        titel="Wareneingang"
        text="Ware einbuchen, die ohne Bestellung oder als Nachlieferung kommt. Bestellte Ware bucht man schneller über „Nachbestellen“."
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <Abschnitt>
          {isPending ? (
            <Laden />
          ) : (
            <form onSubmit={absenden} className="space-y-4 p-5">
              <Feld name="Artikel">
                <select
                  ref={artikelFeld}
                  className="eingabe"
                  required
                  value={artikelId}
                  onChange={(e) => waehle(e.target.value)}
                  autoFocus
                >
                  <option value="">Artikel wählen …</option>
                  {nachKategorie.map(([kategorie, liste]) => (
                    <optgroup key={kategorie} label={kategorie}>
                      {liste.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </Feld>
              {gewaehlt && (
                <p className="rounded-md bg-papier px-3 py-2 text-sm text-grau">
                  Aktuell {gewaehlt.bestand} Stück im Lager, Meldebestand {gewaehlt.disposition.meldebestand}.
                  {gewaehlt.haltbarkeitTage === null
                    ? ' Artikel ohne MHD.'
                    : ` Übliche Haltbarkeit ${gewaehlt.haltbarkeitTage} Tage.`}
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <Feld name="Menge">
                  <input
                    className="eingabe"
                    type="number"
                    min={1}
                    max={100000}
                    required
                    value={menge}
                    onChange={(e) => setMenge(e.target.value)}
                  />
                </Feld>
                {gewaehlt?.haltbarkeitTage != null && (
                  <Feld name="Mindesthaltbarkeitsdatum" hinweis="Vom Etikett der Lieferung übernehmen">
                    <input
                      className="eingabe"
                      type="date"
                      required
                      min={heuteIso()}
                      value={mhd}
                      onChange={(e) => setMhd(e.target.value)}
                    />
                  </Feld>
                )}
              </div>
              <button type="submit" className="knopf-primaer" disabled={eingang.isPending || !gewaehlt}>
                Wareneingang buchen
              </button>
            </form>
          )}
        </Abschnitt>

        <Abschnitt titel="Gerade gebucht">
          {gebucht.length === 0 ? (
            <p className="px-4 py-6 text-sm text-grau">Hier erscheinen die Buchungen dieser Sitzung.</p>
          ) : (
            <ul className="divide-y divide-linie">
              {gebucht.map((g, i) => (
                <li key={i} className="px-4 py-2.5 text-sm">
                  <Link to={`/artikel/${g.artikelId}`} className="font-medium hover:text-regal">
                    {g.menge} × {g.name}
                  </Link>
                  <div className="text-grau">
                    {g.zeit} Uhr{g.mhd && `, MHD ${datum(g.mhd, true)}`}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Abschnitt>
      </div>
    </>
  );
}
