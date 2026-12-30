import { ArrowLeft } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { AbschreibenDialog, type AbzuschreibendeCharge } from '../components/AbschreibenDialog.tsx';
import { fehlertext, useToast } from '../components/Toast.tsx';
import { AbcMarke, Abschnitt, Feld, Fehlerhinweis, Laden, RabattAufkleber, StatusMarke } from '../components/ui.tsx';
import { datum, euro, heuteIso, plusTageIso, restTageText, zahl, zeitpunkt } from '../lib/format.ts';
import { useArtikelDetail, useVerkauf, useWareneingang } from '../lib/queries.ts';

const BEWEGUNG = {
  EINGANG: { text: 'Eingang', farbe: 'text-ampel-gruen', vorzeichen: '+' },
  VERKAUF: { text: 'Verkauf', farbe: 'text-tinte', vorzeichen: '−' },
  ABSCHRIFT: { text: 'Abschrift', farbe: 'text-ampel-rot', vorzeichen: '−' },
} as const;

export function ArtikelDetailSeite() {
  const id = Number(useParams().id);
  const { data, isPending, error } = useArtikelDetail(id);
  const [abschreiben, setAbschreiben] = useState<AbzuschreibendeCharge | null>(null);

  if (isPending) return <Laden />;
  if (error) return <Fehlerhinweis fehler={error} />;
  const { artikel: a, chargen, bewegungen, verlauf } = data;
  const d = a.disposition;
  // abgelaufene Chargen stehen in FEFO-Reihenfolge immer vorne
  const anzahlAbgelaufen = chargen.filter((c) => c.status === 'abgelaufen').length;

  return (
    <>
      <Link
        to="/bestand"
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-regal hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> Bestand
      </Link>

      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold">{a.name}</h1>
          <p className="mt-1 text-grau">
            {a.kategorie}, EAN <span className="tabular-nums">{a.ean}</span>
          </p>
        </div>
        <div className="text-right">
          <div className="font-schild text-4xl font-bold">{euro(a.verkaufspreisCent)}</div>
          <div className="text-sm text-grau">Einkauf {euro(a.einkaufspreisCent)}</div>
        </div>
      </header>

      <Abschnitt className="mb-6">
        <dl className="grid grid-cols-2 divide-linie sm:grid-cols-3 lg:grid-cols-6 lg:divide-x [&>div]:px-4 [&>div]:py-3">
          <Wert
            name="Bestand"
            wert={a.bestand}
            hinweis={a.davonAbgelaufen > 0 ? `davon ${a.davonAbgelaufen} abgelaufen` : undefined}
            warnung={d.bestellen}
          />
          <Wert name="Meldebestand" wert={d.meldebestand} hinweis={`Sicherheit ${a.sicherheitsbestand}`} />
          <Wert name="Zielbestand" wert={d.zielbestand} />
          <Wert name="Verkauf pro Tag" wert={zahl(a.tagesverbrauch)} hinweis="Ø 30 Tage" />
          <Wert
            name="Reichweite"
            wert={d.reichweiteTage === null ? '–' : `${d.reichweiteTage} T.`}
            hinweis={`Lieferzeit ${a.lieferzeitTage} T.`}
          />
          <div>
            <dt className="text-sm text-grau">ABC-Klasse</dt>
            <dd className="mt-1">
              <AbcMarke klasse={a.abc} />
            </dd>
          </div>
        </dl>
        {d.bestellen && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linie bg-ampel-rot/5 px-4 py-3">
            <span>
              Meldebestand erreicht. Vorschlag: <strong>{d.bestellmenge} Stück</strong> nachbestellen.
            </span>
            <Link to="/nachbestellen" className="knopf-sekundaer">
              Zu den Bestellvorschlägen
            </Link>
          </div>
        )}
      </Abschnitt>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <BuchungsFormulare artikelId={a.id} haltbarkeitTage={a.haltbarkeitTage} />
        <Abschnitt titel="Verkäufe pro Tag">
          <div className="h-48 p-3">
            <ResponsiveContainer>
              <BarChart data={verlauf.map((v) => ({ tag: datum(v.datum), Verkauft: v.verkauft }))}>
                <XAxis
                  dataKey="tag"
                  tick={{ fontSize: 11, fill: '#5d6878' }}
                  interval={6}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip cursor={{ fill: '#e7edf8' }} />
                <Bar isAnimationActive={false} dataKey="Verkauft" fill="#2350a8" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Abschnitt>
      </div>

      <Abschnitt titel="Chargen im Lager" className="mb-6">
        {chargen.length === 0 ? (
          <p className="px-4 py-6 text-grau">Kein Bestand. Buche einen Wareneingang, um Ware einzulagern.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabelle">
              <thead>
                <tr>
                  <th title="Reihenfolge, in der verkauft wird">Verkauf als</th>
                  <th>Eingang</th>
                  <th>MHD</th>
                  <th>Status</th>
                  <th className="zahl">Menge</th>
                  <th>Preis</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {chargen.map((c, i) => (
                  <tr key={c.id}>
                    <td className="tabular-nums text-grau">
                      {c.status === 'abgelaufen' ? 'nicht verkaufbar' : `${i + 1 - anzahlAbgelaufen}.`}
                    </td>
                    <td className="tabular-nums">{datum(c.eingangsdatum)}</td>
                    <td>
                      {c.mhd ? (
                        <>
                          <span className="tabular-nums">{datum(c.mhd, true)}</span>
                          <div className="text-xs text-grau">{restTageText(c.restTage!)}</div>
                        </>
                      ) : (
                        <span className="text-grau">–</span>
                      )}
                    </td>
                    <td>
                      <StatusMarke status={c.status} />
                    </td>
                    <td className="zahl font-semibold">{c.menge}</td>
                    <td>
                      <RabattAufkleber prozent={c.rabattProzent} klein />
                      {c.rabattProzent === 0 && c.rabattVorschlag > 0 && (
                        <span className="text-xs text-grau">Vorschlag −{c.rabattVorschlag} %</span>
                      )}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="text-sm font-medium text-ampel-rot hover:underline"
                        onClick={() =>
                          setAbschreiben({
                            chargeId: c.id,
                            artikelName: a.name,
                            menge: c.menge,
                            abgelaufen: c.status === 'abgelaufen',
                          })
                        }
                      >
                        Abschreiben
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Abschnitt>

      <Abschnitt titel="Letzte Bewegungen">
        <div className="max-h-96 overflow-y-auto">
          <table className="tabelle">
            <thead className="sticky top-0 bg-flaeche">
              <tr>
                <th>Zeitpunkt</th>
                <th>Art</th>
                <th className="zahl">Menge</th>
                <th>Hinweis</th>
              </tr>
            </thead>
            <tbody>
              {bewegungen.map((b) => {
                const stil = BEWEGUNG[b.typ];
                return (
                  <tr key={b.id}>
                    <td className="tabular-nums text-grau">{zeitpunkt(b.zeitpunkt)}</td>
                    <td className={stil.farbe}>{stil.text}</td>
                    <td className={`zahl font-medium ${stil.farbe}`}>
                      {stil.vorzeichen}
                      {b.menge}
                    </td>
                    <td className="text-grau">
                      {b.grund}
                      {b.typ === 'VERKAUF' && b.rabattProzent > 0 && (
                        <RabattAufkleber prozent={b.rabattProzent} klein />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Abschnitt>

      <AbschreibenDialog charge={abschreiben} onSchliessen={() => setAbschreiben(null)} />
    </>
  );
}

function Wert({
  name,
  wert,
  hinweis,
  warnung = false,
}: {
  name: string;
  wert: ReactNode;
  hinweis?: string;
  warnung?: boolean;
}) {
  return (
    <div>
      <dt className="text-sm text-grau">{name}</dt>
      <dd className={`font-schild text-3xl font-bold tabular-nums ${warnung ? 'text-ampel-rot' : ''}`}>{wert}</dd>
      {hinweis && <dd className="text-xs text-grau">{hinweis}</dd>}
    </div>
  );
}

function BuchungsFormulare({ artikelId, haltbarkeitTage }: { artikelId: number; haltbarkeitTage: number | null }) {
  const [verkaufMenge, setVerkaufMenge] = useState('1');
  const [eingangMenge, setEingangMenge] = useState('12');
  const [mhd, setMhd] = useState(haltbarkeitTage ? plusTageIso(heuteIso(), haltbarkeitTage) : '');
  const verkauf = useVerkauf();
  const eingang = useWareneingang();
  const toast = useToast();

  async function verkaufen(e: FormEvent) {
    e.preventDefault();
    try {
      const r = await verkauf.mutateAsync({ artikelId, menge: Number(verkaufMenge) });
      toast(`Verkauf gebucht (aus ${r.entnahmen.length} ${r.entnahmen.length === 1 ? 'Charge' : 'Chargen'})`);
    } catch (err) {
      toast(fehlertext(err), 'fehler');
    }
  }

  async function einbuchen(e: FormEvent) {
    e.preventDefault();
    try {
      await eingang.mutateAsync({ artikelId, menge: Number(eingangMenge), mhd: mhd || null });
      toast('Wareneingang gebucht');
    } catch (err) {
      toast(fehlertext(err), 'fehler');
    }
  }

  return (
    <Abschnitt titel="Buchen">
      <form onSubmit={verkaufen} className="flex items-end gap-3 border-b border-linie p-4">
        <div className="w-28">
          <Feld name="Verkauf">
            <input
              className="eingabe"
              type="number"
              min={1}
              required
              value={verkaufMenge}
              onChange={(e) => setVerkaufMenge(e.target.value)}
            />
          </Feld>
        </div>
        <button className="knopf-sekundaer" disabled={verkauf.isPending}>
          Verkauf buchen
        </button>
        <p className="hidden flex-1 text-xs text-grau sm:block">
          Kassen-Simulation. Ältestes MHD wird zuerst verkauft.
        </p>
      </form>
      <form onSubmit={einbuchen} className="flex flex-wrap items-end gap-3 p-4">
        <div className="w-28">
          <Feld name="Eingang">
            <input
              className="eingabe"
              type="number"
              min={1}
              required
              value={eingangMenge}
              onChange={(e) => setEingangMenge(e.target.value)}
            />
          </Feld>
        </div>
        {haltbarkeitTage !== null && (
          <div className="w-44">
            <Feld name="MHD">
              <input
                className="eingabe"
                type="date"
                required
                min={heuteIso()}
                value={mhd}
                onChange={(e) => setMhd(e.target.value)}
              />
            </Feld>
          </div>
        )}
        <button className="knopf-primaer" disabled={eingang.isPending}>
          Wareneingang buchen
        </button>
      </form>
    </Abschnitt>
  );
}
