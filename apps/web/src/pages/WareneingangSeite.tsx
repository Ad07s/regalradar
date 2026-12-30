import { ScanBarcode } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { Etikett } from '../components/Etikett.tsx';
import { useAktion } from '../components/Toast.tsx';
import { Abschnitt, Fehlerhinweis, Feld, Laden, Leer, Seitenkopf } from '../components/ui.tsx';
import { anzahl, datum, heuteIso, plusTageIso } from '../lib/format.ts';
import { useArtikelListe, useWareneingang } from '../lib/queries.ts';

interface Gebucht {
  id: number;
  artikelId: number;
  text: string;
  mhd: string | null;
}

export function WareneingangSeite() {
  const { data: artikel, isPending, error } = useArtikelListe();
  const eingang = useWareneingang();
  const fuehreAus = useAktion();
  const [suche, setSuche] = useState('');
  const [artikelId, setArtikelId] = useState<number | null>(null);
  const [gebucht, setGebucht] = useState<Gebucht[]>([]);
  const suchfeld = useRef<HTMLInputElement>(null);
  const mengenfeld = useRef<HTMLInputElement>(null);

  if (isPending) return <Laden />;
  if (error) return <Fehlerhinweis fehler={error} />;

  const gewaehlt = artikel.find((a) => a.id === artikelId);
  const begriff = suche.trim().toLowerCase();
  const treffer = begriff
    ? artikel.filter((a) => a.ean.startsWith(begriff) || a.name.toLowerCase().includes(begriff)).slice(0, 6)
    : [];

  function waehle(id: number) {
    setArtikelId(id);
    setSuche('');
    setTimeout(() => mengenfeld.current?.select());
  }

  return (
    <>
      <Seitenkopf
        titel="Wareneingang"
        text={
          <>
            Für Ware ohne Bestellung. Bestellte Ware buchst du unter{' '}
            <Link to="/bestellen#bestellungen" className="font-semibold text-akzent hover:underline">
              Bestellen
            </Link>{' '}
            ein.
          </>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <Abschnitt>
          <form
            className="border-b border-linie p-5"
            onSubmit={(e) => {
              // Ein Handscanner tippt die EAN ein und drückt Enter.
              e.preventDefault();
              if (treffer[0]) waehle(treffer[0].id);
            }}
          >
            <Feld name="Barcode scannen oder Artikel suchen">
              <span className="relative block">
                <ScanBarcode
                  className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-grau"
                  aria-hidden
                />
                <input
                  ref={suchfeld}
                  className="eingabe pl-10"
                  placeholder="EAN oder Name"
                  autoComplete="off"
                  value={suche}
                  onChange={(e) => setSuche(e.target.value)}
                />
              </span>
            </Feld>
            {begriff && (
              <ul className="mt-2">
                {treffer.map((a) => (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => waehle(a.id)}
                      className="flex w-full items-baseline justify-between gap-3 rounded-md px-3 py-2 text-left hover:bg-vertieft"
                    >
                      <span className="font-medium">{a.name}</span>
                      <span className="text-xs text-grau tabular-nums">{a.ean}</span>
                    </button>
                  </li>
                ))}
                {treffer.length === 0 && (
                  <li className="px-3 py-2 text-grau">
                    Kein Artikel gefunden. Neue Artikel legst du unter{' '}
                    <Link to="/bestand" className="font-semibold text-akzent hover:underline">
                      Bestand
                    </Link>{' '}
                    an.
                  </li>
                )}
              </ul>
            )}
          </form>

          {gewaehlt ? (
            <form
              key={gewaehlt.id}
              className="grid gap-6 p-5 sm:grid-cols-[auto_1fr]"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const menge = Number(f.get('menge'));
                const mhd = f.get('mhd')?.toString() || null;
                const text = `${menge} × ${gewaehlt.name}`;
                const geklappt = await fuehreAus(
                  () => eingang.mutateAsync({ artikelId: gewaehlt.id, menge, mhd }),
                  () => `${text} eingebucht`,
                );
                if (!geklappt) return;
                setGebucht((alle) => [{ id: alle.length, artikelId: gewaehlt.id, text, mhd }, ...alle]);
                setArtikelId(null);
                suchfeld.current?.focus();
              }}
            >
              <div>
                <Etikett name={gewaehlt.name} ean={gewaehlt.ean} preisCent={gewaehlt.verkaufspreisCent} />
                <p className="mt-2 text-sm text-grau">
                  {gewaehlt.bestand - gewaehlt.davonAbgelaufen} auf Lager, Meldebestand{' '}
                  {gewaehlt.disposition.meldebestand}
                </p>
              </div>
              <div className="space-y-4">
                <Feld name="Menge">
                  <input
                    ref={mengenfeld}
                    name="menge"
                    className="eingabe"
                    type="number"
                    min={1}
                    max={100000}
                    required
                    defaultValue={Math.max(1, gewaehlt.disposition.bestellmenge)}
                  />
                </Feld>
                {gewaehlt.haltbarkeitTage !== null && (
                  <Feld
                    name="Mindesthaltbarkeitsdatum"
                    hinweis={`Vom Etikett übernehmen. Üblich sind ${anzahl(gewaehlt.haltbarkeitTage, 'Tag', 'Tage')}.`}
                  >
                    <input
                      name="mhd"
                      className="eingabe"
                      type="date"
                      required
                      min={heuteIso()}
                      defaultValue={plusTageIso(heuteIso(), gewaehlt.haltbarkeitTage)}
                    />
                  </Feld>
                )}
                <button type="submit" className="knopf-primaer" disabled={eingang.isPending}>
                  Einbuchen
                </button>
              </div>
            </form>
          ) : (
            !begriff && <Leer>Scanne den ersten Artikel oder tippe seinen Namen ein.</Leer>
          )}
        </Abschnitt>

        <Abschnitt titel="Gerade gebucht">
          {gebucht.length === 0 ? (
            <p className="px-5 py-5 text-sm text-grau">Noch nichts in dieser Sitzung.</p>
          ) : (
            <ul className="divide-y divide-linie">
              {gebucht.map((g) => (
                <li key={g.id} className="px-5 py-3 text-sm">
                  <Link to={`/artikel/${g.artikelId}`} className="font-semibold hover:text-akzent hover:underline">
                    {g.text}
                  </Link>
                  {g.mhd && <div className="text-grau">MHD {datum(g.mhd, true)}</div>}
                </li>
              ))}
            </ul>
          )}
        </Abschnitt>
      </div>
    </>
  );
}
