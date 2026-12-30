import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { fehlertext, useToast } from '../components/Toast.tsx';
import { AbcMarke, Abschnitt, Fehlerhinweis, Laden, Leer, Seitenkopf } from '../components/ui.tsx';
import { euro, zahl, zeitpunkt } from '../lib/format.ts';
import { useBestellungAnlegen, useBestellungen, useBestellvorschlaege, useLieferungEinbuchen } from '../lib/queries.ts';

export function NachbestellenSeite() {
  return (
    <>
      <Seitenkopf
        titel="Nachbestellen"
        text="Vorschläge nach dem Bestellpunktverfahren: Erreicht der verfügbare Bestand den Meldebestand, wird bis zum Zielbestand aufgefüllt."
      />
      <Vorschlaege />
      <Bestellungen />
    </>
  );
}

function Vorschlaege() {
  const { data, isPending, error } = useBestellvorschlaege();
  const anlegen = useBestellungAnlegen();
  const toast = useToast();
  // Menge je Artikel; 0 = nicht bestellen
  const [mengen, setMengen] = useState<Record<number, number>>({});

  useEffect(() => {
    if (data) setMengen(Object.fromEntries(data.map((v) => [v.artikelId, v.vorschlag])));
  }, [data]);

  const auswahl = useMemo(() => (data ?? []).filter((v) => (mengen[v.artikelId] ?? 0) > 0), [data, mengen]);
  const summe = auswahl.reduce((s, v) => s + (mengen[v.artikelId] ?? 0) * v.einkaufspreisCent, 0);

  async function bestellen() {
    try {
      const r = await anlegen.mutateAsync(
        auswahl.map((v) => ({ artikelId: v.artikelId, menge: mengen[v.artikelId]! })),
      );
      toast(`Bestellung #${r.id} mit ${r.anzahlPositionen} Positionen angelegt`);
    } catch (err) {
      toast(fehlertext(err), 'fehler');
    }
  }

  return (
    <Abschnitt titel="Bestellvorschläge" className="mb-8">
      {isPending ? (
        <Laden />
      ) : error ? (
        <Fehlerhinweis fehler={error} />
      ) : data.length === 0 ? (
        <Leer>Alle Artikel liegen über dem Meldebestand. Heute muss nichts bestellt werden.</Leer>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="tabelle">
              <thead>
                <tr>
                  <th>Artikel</th>
                  <th>ABC</th>
                  <th className="zahl">Bestand</th>
                  <th className="zahl">Bestellt</th>
                  <th className="zahl">Meldebestand</th>
                  <th className="zahl">Verkauf/Tag</th>
                  <th className="zahl">Reichweite</th>
                  <th className="zahl">Bestellmenge</th>
                </tr>
              </thead>
              <tbody>
                {data.map((v) => (
                  <tr key={v.artikelId}>
                    <td>
                      <Link to={`/artikel/${v.artikelId}`} className="font-medium hover:text-regal">
                        {v.name}
                      </Link>
                      <div className="text-xs text-grau">{v.kategorie}</div>
                    </td>
                    <td>
                      <AbcMarke klasse={v.abc} />
                    </td>
                    <td className="zahl font-semibold text-ampel-rot">{v.bestand}</td>
                    <td className="zahl text-grau">{v.offeneMenge || '–'}</td>
                    <td className="zahl text-grau">{v.meldebestand}</td>
                    <td className="zahl text-grau">{zahl(v.tagesverbrauch)}</td>
                    <td className="zahl text-grau">{v.reichweiteTage === null ? '–' : `${v.reichweiteTage} T.`}</td>
                    <td className="zahl">
                      <input
                        aria-label={`Bestellmenge ${v.name}`}
                        className="eingabe ml-auto w-20 text-right"
                        type="number"
                        min={0}
                        value={mengen[v.artikelId] ?? 0}
                        onChange={(e) => setMengen({ ...mengen, [v.artikelId]: Math.max(0, Number(e.target.value)) })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-4 border-t border-linie px-4 py-3">
            <span className="text-sm text-grau">
              {auswahl.length} Positionen, Einkaufswert <strong className="text-tinte">{euro(summe)}</strong>
            </span>
            <button
              type="button"
              className="knopf-primaer"
              onClick={bestellen}
              disabled={auswahl.length === 0 || anlegen.isPending}
            >
              Bestellung anlegen
            </button>
          </div>
        </>
      )}
    </Abschnitt>
  );
}

function Bestellungen() {
  const { data, isPending, error } = useBestellungen();
  const liefern = useLieferungEinbuchen();
  const toast = useToast();
  const [alleZeigen, setAlleZeigen] = useState(false);

  async function einbuchen(id: number) {
    try {
      const r = await liefern.mutateAsync(id);
      toast(`Lieferung zu Bestellung #${id} eingebucht (${r.eingebuchtePositionen} Positionen)`);
    } catch (err) {
      toast(fehlertext(err), 'fehler');
    }
  }

  const offen = data?.filter((b) => b.status === 'OFFEN') ?? [];
  const geliefert = data?.filter((b) => b.status === 'GELIEFERT') ?? [];
  const sichtbarGeliefert = alleZeigen ? geliefert : geliefert.slice(0, 5);

  return (
    <section id="bestellungen" className="scroll-mt-6">
      <h2 className="mb-3 text-2xl font-semibold">Bestellungen</h2>
      {isPending ? (
        <Laden />
      ) : error ? (
        <Fehlerhinweis fehler={error} />
      ) : (
        <div className="space-y-3">
          {offen.length === 0 && <p className="text-grau">Keine offenen Bestellungen.</p>}
          {offen.map((b) => (
            <Abschnitt key={b.id}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-linie px-4 py-3">
                <div>
                  <span className="font-schild text-xl font-bold">Bestellung #{b.id}</span>
                  <span className="ml-3 text-sm text-grau">bestellt {zeitpunkt(b.erstelltAm)}</span>
                </div>
                <button
                  type="button"
                  className="knopf-primaer"
                  onClick={() => einbuchen(b.id)}
                  disabled={liefern.isPending}
                >
                  Lieferung einbuchen
                </button>
              </div>
              <ul className="grid gap-x-6 px-4 py-3 text-sm sm:grid-cols-2">
                {b.positionen.map((p) => (
                  <li key={p.artikelId} className="flex justify-between gap-3 py-1">
                    <span>{p.name}</span>
                    <span className="tabular-nums text-grau">{p.menge} Stück</span>
                  </li>
                ))}
              </ul>
              <div className="border-t border-linie px-4 py-2 text-right text-sm text-grau">
                Einkaufswert {euro(b.summeCent)}
              </div>
            </Abschnitt>
          ))}

          {geliefert.length > 0 && (
            <Abschnitt titel="Bereits geliefert">
              <table className="tabelle">
                <thead>
                  <tr>
                    <th>Nr.</th>
                    <th>Bestellt</th>
                    <th>Geliefert</th>
                    <th className="zahl">Positionen</th>
                    <th className="zahl">Einkaufswert</th>
                  </tr>
                </thead>
                <tbody>
                  {sichtbarGeliefert.map((b) => (
                    <tr key={b.id}>
                      <td className="font-medium">#{b.id}</td>
                      <td className="tabular-nums text-grau">{zeitpunkt(b.erstelltAm)}</td>
                      <td className="tabular-nums text-grau">{b.geliefertAm ? zeitpunkt(b.geliefertAm) : '–'}</td>
                      <td className="zahl">{b.positionen.length}</td>
                      <td className="zahl">{euro(b.summeCent)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {geliefert.length > 5 && (
                <button
                  type="button"
                  className="w-full px-4 py-2.5 text-sm font-medium text-regal hover:bg-papier"
                  onClick={() => setAlleZeigen(!alleZeigen)}
                >
                  {alleZeigen ? 'Weniger anzeigen' : `Alle ${geliefert.length} anzeigen`}
                </button>
              )}
            </Abschnitt>
          )}
        </div>
      )}
    </section>
  );
}
