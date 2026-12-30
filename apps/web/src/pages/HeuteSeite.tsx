// Dashboard: beginnt mit dem, was heute zu tun ist – danach Kennzahlen und Verläufe.
import { Link } from 'react-router';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Abschnitt, Fehlerhinweis, Kennzahl, Laden, RabattAufkleber, StatusMarke } from '../components/ui.tsx';
import { datum, euro, euroGerundet, prozent, restTageText } from '../lib/format.ts';
import { useDashboard } from '../lib/queries.ts';

const FARBE = { regal: '#2350a8', etikett: '#f2c21b', rot: '#c8223a', linie: '#dde1e6', grau: '#5d6878' };

function heuteAlsText(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function HeuteSeite() {
  const { data, isPending, error } = useDashboard();
  if (isPending) return <Laden />;
  if (error) return <Fehlerhinweis fehler={error} />;

  const k = data.kennzahlen;
  const aufgaben = [
    {
      anzahl: k.chargenAbgelaufen,
      text: k.chargenAbgelaufen === 1 ? 'Charge ist abgelaufen' : 'Chargen sind abgelaufen',
      detail: 'Aus dem Regal nehmen und abschreiben',
      ziel: '/mhd?filter=abgelaufen',
      aktion: 'Abschreiben',
      dringend: true,
    },
    {
      anzahl: k.chargenKritisch,
      text:
        k.chargenKritisch === 1
          ? 'Charge läuft in den nächsten 2 Tagen ab'
          : 'Chargen laufen in den nächsten 2 Tagen ab',
      detail: 'Rabatt setzen, damit sie noch verkauft werden',
      ziel: '/mhd?filter=kritisch',
      aktion: 'Rabatte prüfen',
      dringend: true,
    },
    {
      anzahl: k.nachbestellen,
      text: k.nachbestellen === 1 ? 'Artikel hat den Meldebestand erreicht' : 'Artikel haben den Meldebestand erreicht',
      detail: 'Bestellvorschläge prüfen und bestellen',
      ziel: '/nachbestellen',
      aktion: 'Nachbestellen',
      dringend: false,
    },
    {
      anzahl: k.offeneBestellungen,
      text:
        k.offeneBestellungen === 1 ? 'Bestellung ist noch nicht eingebucht' : 'Bestellungen sind noch nicht eingebucht',
      detail: 'Bei Ankunft der Ware die Lieferung einbuchen',
      ziel: '/nachbestellen#bestellungen',
      aktion: 'Lieferungen ansehen',
      dringend: false,
    },
  ].filter((a) => a.anzahl > 0);

  const verlauf = data.verlauf.map((v) => ({
    tag: datum(v.datum),
    Umsatz: v.umsatzCent / 100,
    'Durch Rabatt gerettet': v.gerettetCent / 100,
    Abgeschrieben: v.abschriftCent / 100,
  }));

  return (
    <>
      <header className="mb-6">
        <p className="text-grau">{heuteAlsText(data.stichtag)}</p>
        <h1 className="text-4xl font-bold sm:text-5xl">Heute zu tun</h1>
      </header>

      <Abschnitt className="mb-8">
        {aufgaben.length === 0 ? (
          <p className="px-4 py-8 text-center text-lg">Alles erledigt. Keine offenen Aufgaben im Lager.</p>
        ) : (
          <ul className="divide-y divide-linie">
            {aufgaben.map((a) => (
              <li key={a.ziel} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-4">
                <span
                  className={`font-schild text-5xl font-bold tabular-nums leading-none ${a.dringend ? 'text-ampel-rot' : 'text-regal'}`}
                >
                  {a.anzahl}
                </span>
                <div className="min-w-48 flex-1">
                  <div className="text-lg font-semibold">{a.text}</div>
                  <div className="text-sm text-grau">{a.detail}</div>
                </div>
                <Link to={a.ziel} className={a.dringend ? 'knopf-primaer' : 'knopf-sekundaer'}>
                  {a.aktion}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Abschnitt>

      <h2 className="mb-3 text-2xl font-semibold">Letzte {data.zeitraumTage} Tage</h2>
      <Abschnitt className="mb-6">
        <div className="grid grid-cols-2 divide-linie md:grid-cols-4 md:divide-x [&>*]:border-linie max-md:[&>*:nth-child(-n+2)]:border-b">
          <Kennzahl wert={euroGerundet(k.umsatzCent)} name="Umsatz" />
          <Kennzahl
            wert={euroGerundet(k.bestandswertCent)}
            name="Bestandswert heute"
            hinweis={`${k.artikelAnzahl} Artikel, zu Einkaufspreisen`}
          />
          <Kennzahl
            wert={euroGerundet(k.abschriftCent)}
            name="Abgeschrieben"
            hinweis={`Abschriftquote ${prozent(k.abschriftquote)}`}
          />
          <Kennzahl
            wert={euroGerundet(k.gerettetCent)}
            name="Durch Rabatte gerettet"
            hinweis="Wareneinsatz, der sonst im Müll gelandet wäre"
            hervorheben
          />
        </div>
      </Abschnitt>

      <div className="mb-6 grid gap-6 xl:grid-cols-[3fr_2fr]">
        <Abschnitt titel="Umsatz pro Tag">
          <div className="h-64 p-3">
            <ResponsiveContainer>
              <BarChart data={verlauf} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={FARBE.linie} />
                <XAxis
                  dataKey="tag"
                  tick={{ fontSize: 11, fill: FARBE.grau }}
                  interval={4}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: FARBE.grau }}
                  tickFormatter={(v: number) => `${v} €`}
                  width={52}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip formatter={(v) => euro(Number(v) * 100)} cursor={{ fill: '#e7edf8' }} />
                <Bar isAnimationActive={false} dataKey="Umsatz" fill={FARBE.regal} radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Abschnitt>
        <Abschnitt titel="Gerettet oder abgeschrieben">
          <div className="h-64 p-3">
            <ResponsiveContainer>
              <BarChart data={verlauf} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={FARBE.linie} />
                <XAxis
                  dataKey="tag"
                  tick={{ fontSize: 11, fill: FARBE.grau }}
                  interval={6}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: FARBE.grau }}
                  tickFormatter={(v: number) => `${v} €`}
                  width={44}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip formatter={(v) => euro(Number(v) * 100)} cursor={{ fill: '#e7edf8' }} />
                <Legend
                  iconType="square"
                  wrapperStyle={{ fontSize: 12 }}
                  formatter={(wert) => <span style={{ color: FARBE.grau }}>{wert}</span>}
                />
                <Bar isAnimationActive={false} dataKey="Durch Rabatt gerettet" stackId="a" fill={FARBE.etikett} />
                <Bar isAnimationActive={false} dataKey="Abgeschrieben" stackId="a" fill={FARBE.rot} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Abschnitt>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Abschnitt titel="ABC-Analyse">
          <AbcVerteilung abc={data.abc} />
        </Abschnitt>
        <Abschnitt
          titel="Läuft ab"
          aktion={
            <Link to="/mhd" className="text-sm font-medium text-regal hover:underline">
              Zum MHD-Monitor
            </Link>
          }
        >
          {data.dringend.length === 0 ? (
            <p className="px-4 py-8 text-center text-grau">Keine abgelaufenen oder kritischen Chargen.</p>
          ) : (
            <ul className="divide-y divide-linie">
              {data.dringend.map((m) => (
                <li key={m.chargeId} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="flex-1">
                    <Link to={`/artikel/${m.artikelId}`} className="font-medium hover:text-regal">
                      {m.artikelName}
                    </Link>
                    <div className="text-sm text-grau">
                      {m.menge} Stück, {restTageText(m.restTage)}
                    </div>
                  </div>
                  <RabattAufkleber prozent={m.rabattProzent} klein />
                  <StatusMarke status={m.status} />
                </li>
              ))}
            </ul>
          )}
        </Abschnitt>
      </div>
    </>
  );
}

function AbcVerteilung({ abc }: { abc: Record<'A' | 'B' | 'C', { anzahl: number; umsatzCent: number }> }) {
  const klassen = ['A', 'B', 'C'] as const;
  const anzahl = klassen.reduce((s, k) => s + abc[k].anzahl, 0) || 1;
  const umsatz = klassen.reduce((s, k) => s + abc[k].umsatzCent, 0) || 1;
  const farbe = { A: 'bg-tinte text-white', B: 'bg-regal text-white', C: 'bg-regal-hell text-regal' };

  const Balken = ({ name, werte }: { name: string; werte: { k: 'A' | 'B' | 'C'; anteil: number }[] }) => (
    <div>
      <div className="mb-1 text-sm text-grau">{name}</div>
      <div className="flex h-9 overflow-hidden rounded">
        {werte.map(({ k, anteil }) => (
          <div
            key={k}
            className={`grid place-items-center font-schild text-sm font-bold ${farbe[k]}`}
            style={{ width: `${anteil * 100}%` }}
          >
            {anteil >= 0.08 && `${k} ${prozent(anteil)}`}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-4 p-4">
      <Balken name="Anteil am Sortiment" werte={klassen.map((k) => ({ k, anteil: abc[k].anzahl / anzahl }))} />
      <Balken name="Anteil am Umsatz" werte={klassen.map((k) => ({ k, anteil: abc[k].umsatzCent / umsatz }))} />
      <p className="text-sm text-grau">
        {abc.A.anzahl} A-Artikel bringen {prozent(abc.A.umsatzCent / umsatz)} des Umsatzes. Bei ihnen darf das Regal nie
        leer sein.
      </p>
    </div>
  );
}
