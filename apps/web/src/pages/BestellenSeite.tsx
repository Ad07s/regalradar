import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { LieferungDialog } from '../components/LieferungDialog.tsx';
import { useAktion } from '../components/Toast.tsx';
import { AbcMarke, Abschnitt, Fehlerhinweis, Laden, Leer, Marke, Rueckfrage, Seitenkopf } from '../components/ui.tsx';
import { anzahl, euro, zahl, zeitpunkt } from '../lib/format.ts';
import {
  type Bestellung,
  useArtikelListe,
  useBestellungAnlegen,
  useBestellungen,
  useBestellungStornieren,
  useBestellvorschlaege,
} from '../lib/queries.ts';

export function BestellenSeite() {
  return (
    <>
      <Seitenkopf
        titel="Bestellen"
        text="Vorgeschlagen wird, was den Meldebestand erreicht hat. Die Menge füllt bis zum Zielbestand auf."
      />
      <NeueBestellung />
      <Bestellungen />
    </>
  );
}

function NeueBestellung() {
  const vorschlaege = useBestellvorschlaege();
  const { data: artikel } = useArtikelListe();
  const anlegen = useBestellungAnlegen();
  const fuehreAus = useAktion();
  // Gemerkt wird nur, was vom Vorschlag abweicht. So überlebt eine Eingabe, wenn neue Daten geladen werden.
  const [geaendert, setGeaendert] = useState<Record<number, string>>({});
  const [zusaetzlich, setZusaetzlich] = useState<number[]>([]);

  if (vorschlaege.isPending || !artikel) return <Laden />;
  if (vorschlaege.error) return <Fehlerhinweis fehler={vorschlaege.error} />;

  const vorschlag = new Map(vorschlaege.data.map((v) => [v.artikelId, v.vorschlag]));
  const zeilen = [...vorschlag.keys(), ...zusaetzlich.filter((id) => !vorschlag.has(id))]
    .flatMap((id) => artikel.find((a) => a.id === id) ?? [])
    .map((a) => ({ artikel: a, eingabe: geaendert[a.id] ?? String(vorschlag.get(a.id) ?? 1) }));
  const positionen = zeilen
    .map((z) => ({ artikelId: z.artikel.id, menge: Number(z.eingabe), preis: z.artikel.einkaufspreisCent }))
    .filter((p) => p.menge > 0);
  const weitere = artikel.filter((a) => a.aktiv && !zeilen.some((z) => z.artikel.id === a.id));

  async function bestelle() {
    const geklappt = await fuehreAus(
      () => anlegen.mutateAsync(positionen.map(({ artikelId, menge }) => ({ artikelId, menge }))),
      (r) => `Bestellung #${r.id} mit ${anzahl(r.anzahlPositionen, 'Artikel', 'Artikeln')} angelegt`,
    );
    if (!geklappt) return;
    setGeaendert({});
    setZusaetzlich([]);
  }

  return (
    <Abschnitt titel="Neue Bestellung" className="mb-10">
      {zeilen.length === 0 ? (
        <Leer>Alle Artikel liegen über dem Meldebestand. Du kannst trotzdem Artikel hinzufügen.</Leer>
      ) : (
        <div className="overflow-x-auto">
          <table className="tabelle">
            <thead>
              <tr>
                <th>Artikel</th>
                <th className="max-md:hidden">ABC</th>
                <th className="zahl">Verkaufbar</th>
                <th className="zahl max-md:hidden">Meldebestand</th>
                <th className="zahl max-lg:hidden">Verkauf pro Tag</th>
                <th className="zahl">Menge</th>
                <th className="zahl max-md:hidden">Einkaufswert</th>
                <th>
                  <span className="sr-only">Entfernen</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {zeilen.map(({ artikel: a, eingabe }) => (
                <tr key={a.id} className={Number(eingabe) > 0 ? '' : 'opacity-50'}>
                  <td className="md:min-w-48">
                    <Link to={`/artikel/${a.id}`} className="font-semibold hover:text-akzent hover:underline">
                      {a.name}
                    </Link>
                    {a.offeneMenge > 0 && <div className="text-xs text-grau">{a.offeneMenge} sind schon bestellt</div>}
                  </td>
                  <td className="max-md:hidden">
                    <AbcMarke klasse={a.abc} />
                  </td>
                  <td className="zahl font-semibold">{a.bestand - a.davonAbgelaufen}</td>
                  <td className="zahl text-grau max-md:hidden">{a.disposition.meldebestand}</td>
                  <td className="zahl text-grau max-lg:hidden">{zahl(a.tagesverbrauch)}</td>
                  <td className="zahl">
                    <input
                      aria-label={`Bestellmenge ${a.name}`}
                      className="eingabe w-18 text-right tabular-nums sm:w-20"
                      type="number"
                      min={0}
                      value={eingabe}
                      onChange={(e) => setGeaendert({ ...geaendert, [a.id]: e.target.value })}
                    />
                  </td>
                  <td className="zahl max-md:hidden">{euro(Number(eingabe) * a.einkaufspreisCent)}</td>
                  <td>
                    <button
                      type="button"
                      className="rounded-md p-1.5 text-grau hover:bg-vertieft hover:text-tinte"
                      aria-label={`${a.name} nicht bestellen`}
                      onClick={() => {
                        if (vorschlag.has(a.id)) setGeaendert({ ...geaendert, [a.id]: '0' });
                        else setZusaetzlich(zusaetzlich.filter((id) => id !== a.id));
                      }}
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-linie bg-vertieft px-5 py-4">
        <select
          aria-label="Weiteren Artikel hinzufügen"
          className="eingabe w-auto max-w-full"
          value=""
          onChange={(e) => setZusaetzlich([...zusaetzlich, Number(e.target.value)])}
        >
          <option value="">Weiteren Artikel hinzufügen …</option>
          {weitere.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-2xl tabular-nums schmal">
            {euro(positionen.reduce((s, p) => s + p.menge * p.preis, 0))}
          </span>
          <button
            type="button"
            className="knopf-primaer"
            onClick={bestelle}
            disabled={positionen.length === 0 || anlegen.isPending}
          >
            {anzahl(positionen.length, 'Artikel', 'Artikel')} bestellen
          </button>
        </div>
      </div>
    </Abschnitt>
  );
}

function Bestellungen() {
  const { data, isPending, error } = useBestellungen();
  const { hash } = useLocation();
  const stornieren = useBestellungStornieren();
  const fuehreAus = useAktion();
  const [lieferung, setLieferung] = useState<Bestellung | null>(null);
  const [storno, setStorno] = useState<Bestellung | null>(null);

  // Der Link „Einbuchen“ auf der Startseite zeigt hierher. Der Abschnitt existiert aber erst, wenn die Daten da sind.
  const geladen = data !== undefined;
  useEffect(() => {
    if (geladen && hash === '#bestellungen') document.getElementById('bestellungen')?.scrollIntoView();
  }, [geladen, hash]);

  if (isPending) return <Laden />;
  if (error) return <Fehlerhinweis fehler={error} />;
  const offen = data.filter((b) => b.status === 'OFFEN');
  const erledigt = data.filter((b) => b.status !== 'OFFEN');

  return (
    <div id="bestellungen" className="scroll-mt-6">
      <h2 className="mb-3 text-3xl">Unterwegs</h2>
      {offen.length === 0 && <p className="mb-10 text-grau">Zurzeit ist nichts bestellt.</p>}
      <ul className="mb-10 grid gap-4 xl:grid-cols-2">
        {offen.map((b) => (
          <li key={b.id} className="flex flex-col rounded-xl bg-flaeche">
            <div className="flex items-baseline justify-between gap-3 px-5 pt-4">
              <h3 className="text-xl">Bestellung #{b.id}</h3>
              <span className="text-sm text-grau tabular-nums">{zeitpunkt(b.erstelltAm)}</span>
            </div>
            <ul className="flex-1 px-5 py-3 text-sm">
              {b.positionen.map((p) => (
                <li key={p.artikelId} className="flex justify-between gap-3 py-0.5">
                  {p.name} <span className="shrink-0 text-grau tabular-nums">{p.menge} Stück</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-linie px-5 py-3">
              <span className="font-semibold tabular-nums">{euro(b.summeCent)}</span>
              <div className="flex gap-2">
                <button type="button" className="knopf-gefahr" onClick={() => setStorno(b)}>
                  Stornieren
                </button>
                <button type="button" className="knopf-primaer" onClick={() => setLieferung(b)}>
                  Lieferung einbuchen
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {erledigt.length > 0 && <Erledigte bestellungen={erledigt} />}

      <LieferungDialog bestellung={lieferung} onSchliessen={() => setLieferung(null)} />
      <Rueckfrage
        offen={storno !== null}
        titel={`Bestellung #${storno?.id} stornieren?`}
        bestaetigen="Bestellung stornieren"
        laeuft={stornieren.isPending}
        onSchliessen={() => setStorno(null)}
        onBestaetigt={async () => {
          if (!storno) return;
          await fuehreAus(
            () => stornieren.mutateAsync(storno.id),
            (r) => `Bestellung #${r.id} storniert`,
          );
          setStorno(null);
        }}
      >
        {storno && (
          <p>
            {anzahl(storno.positionen.length, 'Artikel wird', 'Artikel werden')} nicht geliefert. Wo der Meldebestand
            erreicht ist, erscheinen sie wieder als Vorschlag.
          </p>
        )}
      </Rueckfrage>
    </div>
  );
}

const KURZ = 6;

function Erledigte({ bestellungen }: { bestellungen: Bestellung[] }) {
  const [alle, setAlle] = useState(false);
  return (
    <Abschnitt titel="Erledigt">
      <div className="overflow-x-auto">
        <table className="tabelle">
          <thead>
            <tr>
              <th>Bestellung</th>
              <th>Bestellt</th>
              <th>Status</th>
              <th className="zahl max-sm:hidden">Artikel</th>
              <th className="zahl">Einkaufswert</th>
            </tr>
          </thead>
          <tbody>
            {bestellungen.slice(0, alle ? undefined : KURZ).map((b) => {
              const fehlt = b.positionen.some((p) => (p.gelieferteMenge ?? p.menge) < p.menge);
              return (
                <tr key={b.id}>
                  <td className="font-semibold">#{b.id}</td>
                  <td className="whitespace-nowrap text-grau tabular-nums">{zeitpunkt(b.erstelltAm)}</td>
                  <td className="whitespace-nowrap">
                    {b.status === 'STORNIERT' ? (
                      <Marke stil="bg-vertieft text-grau">Storniert</Marke>
                    ) : (
                      <Marke stil={fehlt ? 'bg-orange-hell text-orange' : 'bg-gruen-hell text-gruen'}>
                        {fehlt ? 'Teilweise geliefert' : 'Geliefert'}
                      </Marke>
                    )}
                  </td>
                  <td className="zahl max-sm:hidden">{b.positionen.length}</td>
                  <td className="zahl whitespace-nowrap">{euro(b.summeCent)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {bestellungen.length > KURZ && (
        <div className="border-t border-linie px-5 py-3">
          <button type="button" className="textknopf" onClick={() => setAlle(!alle)}>
            {alle ? 'Weniger anzeigen' : `Alle ${bestellungen.length} anzeigen`}
          </button>
        </div>
      )}
    </Abschnitt>
  );
}
