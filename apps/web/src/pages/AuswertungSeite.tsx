import { useState } from 'react';
import { Link } from 'react-router';
import { Balkendiagramm } from '../components/Balkendiagramm.tsx';
import { AbcMarke, Abschnitt, Fehlerhinweis, Laden, Leer, Seitenkopf, Umschalter } from '../components/ui.tsx';
import { anzahl, datum, datumLang, euro, euroGerundet, prozent, zahl } from '../lib/format.ts';
import { useAuswertung } from '../lib/queries.ts';

const ZEITRAEUME = [
  { wert: 7, text: '7 Tage' },
  { wert: 30, text: '30 Tage' },
  { wert: 90, text: '90 Tage' },
] as const;
const KENNZAHLEN = [
  { wert: 'umsatzCent', text: 'Umsatz' },
  { wert: 'rohertragCent', text: 'Rohertrag' },
] as const;
const KLASSEN = ['A', 'B', 'C'] as const;
const KURZ = 10;

export function AuswertungSeite() {
  const [tage, setTage] = useState<7 | 30 | 90>(30);
  const [kennzahl, setKennzahl] = useState<'umsatzCent' | 'rohertragCent'>('umsatzCent');
  const [alleArtikel, setAlleArtikel] = useState(false);
  const { data, isPending, error } = useAuswertung(tage);

  if (isPending) return <Laden />;
  if (error) return <Fehlerhinweis fehler={error} />;
  const { gesamt: g, davor, zeitraum } = data;

  return (
    <>
      <Seitenkopf
        titel="Auswertung"
        text={`${datum(zeitraum.von, true)} bis ${datum(zeitraum.bis, true)}`}
        aktionen={<Umschalter name="Zeitraum" optionen={ZEITRAEUME} wert={tage} onWechsel={setTage} />}
      />

      <Abschnitt className="mb-6">
        <dl className="grid gap-px bg-linie sm:grid-cols-2 xl:grid-cols-4">
          <Kennzahl name="Umsatz" gutWenn="mehr" wert={g.umsatzCent} davor={davor?.umsatzCent} tage={tage} />
          <Kennzahl
            name="Rohertrag"
            gutWenn="mehr"
            wert={g.rohertragCent}
            davor={davor?.rohertragCent}
            tage={tage}
            hinweis={g.umsatzCent > 0 ? `${prozent(g.rohertragCent / g.umsatzCent)} vom Umsatz` : undefined}
          />
          <Kennzahl
            name="Abgeschrieben"
            wert={g.abschriftCent}
            davor={davor?.abschriftCent}
            tage={tage}
            gutWenn="weniger"
          />
          <Kennzahl name="Mit Rabatt noch verkauft" wert={g.gerettetCent} davor={davor?.gerettetCent} tage={tage} />
        </dl>
      </Abschnitt>

      <Abschnitt
        titel="Verlauf"
        className="mb-6"
        aktion={<Umschalter name="Kennzahl" optionen={KENNZAHLEN} wert={kennzahl} onWechsel={setKennzahl} />}
      >
        <div className="p-5">
          <Balkendiagramm
            beschreibung={`${kennzahl === 'umsatzCent' ? 'Umsatz' : 'Rohertrag'} pro Tag`}
            daten={data.verlauf.map((v) => ({
              schluessel: v.datum,
              name: datum(v.datum),
              titel: datumLang(v.datum),
              wert: v[kennzahl],
            }))}
            format={euro}
            achsenformat={euroGerundet}
          />
        </div>
      </Abschnitt>

      <div className="mb-6 grid items-start gap-6 xl:grid-cols-[3fr_2fr]">
        <Abschnitt titel="Kategorien">
          <Kategorien kategorien={data.kategorien} />
        </Abschnitt>
        <Abschnitt titel="Warum abgeschrieben wurde">
          {data.abschriftGruende.length === 0 ? (
            <Leer>In diesem Zeitraum wurde nichts abgeschrieben.</Leer>
          ) : (
            <table className="tabelle">
              <thead>
                <tr>
                  <th>Grund</th>
                  <th className="zahl">Stück</th>
                  <th className="zahl">Einkaufswert</th>
                </tr>
              </thead>
              <tbody>
                {data.abschriftGruende.map((a) => (
                  <tr key={a.grund}>
                    <td>{a.grund}</td>
                    <td className="zahl">{zahl(a.menge)}</td>
                    <td className="zahl font-semibold">{euro(a.wertCent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Abschnitt>
      </div>

      <Abschnitt titel="Artikel nach Umsatz (ABC-Analyse)">
        <AbcVerteilung artikel={data.artikel} />
        <div className="overflow-x-auto border-t border-linie">
          <table className="tabelle">
            <thead>
              <tr>
                <th>Artikel</th>
                <th>ABC</th>
                <th className="zahl">Verkauft</th>
                <th className="zahl">Umsatz</th>
                <th className="zahl">Rohertrag</th>
              </tr>
            </thead>
            <tbody>
              {data.artikel.slice(0, alleArtikel ? undefined : KURZ).map((a) => (
                <tr key={a.id}>
                  <td className="min-w-48">
                    <Link to={`/artikel/${a.id}`} className="font-semibold hover:text-akzent hover:underline">
                      {a.name}
                    </Link>
                  </td>
                  <td>
                    <AbcMarke klasse={a.abc} />
                  </td>
                  <td className="zahl">{zahl(a.verkauft)}</td>
                  <td className="zahl font-semibold whitespace-nowrap">{euro(a.umsatzCent)}</td>
                  <td className={`zahl whitespace-nowrap ${a.rohertragCent < 0 ? 'text-rot' : ''}`}>
                    {euro(a.rohertragCent)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data.artikel.length > KURZ && (
          <div className="border-t border-linie px-5 py-3">
            <button type="button" className="textknopf" onClick={() => setAlleArtikel(!alleArtikel)}>
              {alleArtikel ? 'Weniger anzeigen' : `Alle ${data.artikel.length} Artikel anzeigen`}
            </button>
          </div>
        )}
      </Abschnitt>
    </>
  );
}

function Kennzahl({
  name,
  wert,
  davor,
  tage,
  hinweis,
  gutWenn,
}: {
  name: string;
  wert: number;
  davor: number | undefined;
  tage: number;
  hinweis?: string;
  /** Ob mehr oder weniger gut ist. Ohne Angabe bleibt die Veränderung neutral. */
  gutWenn?: 'mehr' | 'weniger';
}) {
  const veraenderung = davor ? wert / davor - 1 : null;
  const farbe =
    !gutWenn || !veraenderung ? 'text-tinte' : veraenderung > 0 === (gutWenn === 'mehr') ? 'text-gruen' : 'text-rot';
  return (
    <div className="bg-flaeche px-5 py-4">
      <dt className="text-sm text-grau">{name}</dt>
      <dd className="mt-1 text-4xl leading-none tabular-nums schmal">{euroGerundet(wert)}</dd>
      <dd className="mt-2 text-xs text-grau">
        {veraenderung !== null && (
          <span className={`font-semibold ${farbe}`}>
            {veraenderung >= 0 ? '+' : '−'}
            {prozent(Math.abs(veraenderung))}
          </span>
        )}
        {veraenderung !== null && ` zu den ${tage} Tagen davor`}
        {veraenderung !== null && hinweis && <br />}
        {hinweis}
      </dd>
    </div>
  );
}

function Kategorien({
  kategorien,
}: {
  kategorien: { kategorie: string; umsatzCent: number; rohertragCent: number }[];
}) {
  const max = Math.max(1, ...kategorien.map((k) => k.umsatzCent));
  return (
    <table className="tabelle">
      <thead>
        <tr>
          <th>Kategorie</th>
          <th className="w-1/2">Umsatz</th>
          <th className="zahl">Rohertrag</th>
        </tr>
      </thead>
      <tbody>
        {kategorien.map((k) => (
          <tr key={k.kategorie}>
            <td>{k.kategorie}</td>
            <td>
              <div className="flex items-center gap-2">
                <div className="h-4 rounded-r bg-reihe-1" style={{ width: `${(k.umsatzCent / max) * 65}%` }} />
                <span className="font-semibold whitespace-nowrap tabular-nums">{euroGerundet(k.umsatzCent)}</span>
              </div>
            </td>
            <td className="zahl whitespace-nowrap">{euroGerundet(k.rohertragCent)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function AbcVerteilung({ artikel }: { artikel: { abc: 'A' | 'B' | 'C'; umsatzCent: number }[] }) {
  const umsatz = artikel.reduce((s, a) => s + a.umsatzCent, 0) || 1;
  const klassen = KLASSEN.map((abc) => {
    const liste = artikel.filter((a) => a.abc === abc);
    return { abc, anzahl: liste.length, anteil: liste.reduce((s, a) => s + a.umsatzCent, 0) / umsatz };
  });
  return (
    <ul className="grid gap-px bg-linie sm:grid-cols-3">
      {klassen.map((k) => (
        <li key={k.abc} className="flex items-center gap-3 bg-flaeche px-5 py-4">
          <AbcMarke klasse={k.abc} />
          <span>
            {anzahl(k.anzahl, 'Artikel bringt', 'Artikel bringen')} <strong>{prozent(k.anteil)}</strong> vom Umsatz
          </span>
        </li>
      ))}
    </ul>
  );
}
