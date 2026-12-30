// Inventur: Kategorie für Kategorie zählen, Abweichungen sofort sehen, am Ende gesammelt buchen.
import { useState } from 'react';
import { useAktion } from '../components/Toast.tsx';
import { Abschnitt, Fehlerhinweis, Laden, Leer, Rueckfrage, Seitenkopf } from '../components/ui.tsx';
import { anzahl, datum, euro } from '../lib/format.ts';
import { type Inventurzeile, useInventurBuchen, useInventurliste } from '../lib/queries.ts';

const mitVorzeichen = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** Eine Zeile ist, was man im Regal unterscheiden kann: Artikel und MHD. */
const schluessel = (z: Inventurzeile) => `${z.artikelId}/${z.mhd}`;

interface Zaehlung {
  gezaehlt: string;
  /** Buchbestand beim Eintippen. Ändert er sich bis zum Buchen, lehnt der Server die Zählung ab. */
  erwartet: number;
}

export function InventurSeite() {
  const { data, isPending, error } = useInventurliste();
  const buchen = useInventurBuchen();
  const fuehreAus = useAktion();
  const [zaehlungen, setZaehlungen] = useState<Record<string, Zaehlung>>({});
  const [kategorie, setKategorie] = useState<string | null>(null);
  const [rueckfrage, setRueckfrage] = useState(false);

  if (isPending) return <Laden />;
  if (error) return <Fehlerhinweis fehler={error} />;
  if (data.length === 0) {
    return (
      <>
        <Seitenkopf titel="Inventur" />
        <Abschnitt>
          <Leer>Es ist nichts auf Lager, das gezählt werden könnte.</Leer>
        </Abschnitt>
      </>
    );
  }

  const gruppen = Map.groupBy(data, (z) => z.kategorie);
  const aktuelle = kategorie !== null && gruppen.has(kategorie) ? kategorie : data[0]!.kategorie;
  const gezaehlt = data.flatMap((z) => {
    const zaehlung = zaehlungen[schluessel(z)];
    if (!zaehlung?.gezaehlt) return [];
    const menge = Number(zaehlung.gezaehlt);
    return { ...z, gezaehlt: menge, erwartet: zaehlung.erwartet, differenz: menge - zaehlung.erwartet };
  });
  const abweichend = gezaehlt.filter((z) => z.differenz !== 0);
  const differenzCent = abweichend.reduce((s, z) => s + z.differenz * z.einkaufspreisCent, 0);

  async function buche() {
    const geklappt = await fuehreAus(
      () =>
        buchen.mutateAsync(
          gezaehlt.map(({ artikelId, mhd, erwartet, gezaehlt }) => ({ artikelId, mhd, erwartet, gezaehlt })),
        ),
      (r) =>
        r.abweichungen === 0
          ? `${anzahl(r.gezaehlt, 'Position', 'Positionen')} gezählt, alles stimmt`
          : `Inventur gebucht: ${anzahl(r.abweichungen, 'Abweichung', 'Abweichungen')}, ${euro(r.differenzCent)}`,
    );
    if (geklappt) setZaehlungen({});
    setRueckfrage(false);
  }

  return (
    <>
      <Seitenkopf
        titel="Inventur"
        text="Zähle, was wirklich im Regal steht. Du kannst jederzeit einen Teil buchen und später weitermachen."
      />
      <div className="grid items-start gap-6 lg:grid-cols-[14rem_1fr]">
        <nav aria-label="Kategorien" className="overflow-x-auto">
          <ul className="flex gap-1 lg:flex-col">
            {[...gruppen].map(([name, zeilen]) => {
              const fertig = zeilen.filter((z) => zaehlungen[schluessel(z)]?.gezaehlt).length;
              return (
                <li key={name}>
                  <button
                    type="button"
                    aria-current={name === aktuelle}
                    onClick={() => setKategorie(name)}
                    className="flex min-h-10 w-full items-center justify-between gap-3 rounded-md px-3 text-left text-sm font-medium whitespace-nowrap hover:bg-flaeche aria-[current=true]:bg-tinte aria-[current=true]:text-grund"
                  >
                    {name}
                    <span className="tabular-nums opacity-70">
                      {fertig}/{zeilen.length}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <Abschnitt>
          <div className="overflow-x-auto">
            <table className="tabelle">
              <thead>
                <tr>
                  <th>{aktuelle}</th>
                  <th className="max-sm:hidden">MHD</th>
                  <th className="zahl">Soll</th>
                  <th className="zahl">Gezählt</th>
                  <th className="zahl">Differenz</th>
                </tr>
              </thead>
              <tbody>
                {gruppen.get(aktuelle)!.map((z) => (
                  <Zeile
                    key={schluessel(z)}
                    zeile={z}
                    zaehlung={zaehlungen[schluessel(z)]}
                    onZaehlung={(gezaehlt) =>
                      setZaehlungen((alle) => ({ ...alle, [schluessel(z)]: { gezaehlt, erwartet: z.menge } }))
                    }
                  />
                ))}
              </tbody>
            </table>
          </div>
          <div className="sticky bottom-16 flex flex-wrap items-center justify-between gap-4 border-t border-linie bg-vertieft px-5 py-4 lg:bottom-0">
            <span>
              <strong>{anzahl(gezaehlt.length, 'Position', 'Positionen')}</strong> gezählt,{' '}
              {anzahl(abweichend.length, 'Abweichung', 'Abweichungen')}
              {abweichend.length > 0 && ` (${euro(differenzCent)})`}
            </span>
            <button
              type="button"
              className="knopf-primaer"
              disabled={gezaehlt.length === 0 || buchen.isPending}
              onClick={() => (abweichend.length > 0 ? setRueckfrage(true) : buche())}
            >
              Zählung buchen
            </button>
          </div>
        </Abschnitt>
      </div>

      <Rueckfrage
        offen={rueckfrage}
        titel="Abweichungen buchen?"
        bestaetigen="Abweichungen buchen"
        laeuft={buchen.isPending}
        onSchliessen={() => setRueckfrage(false)}
        onBestaetigt={buche}
      >
        <p>Der Bestand wird auf die gezählte Menge gesetzt.</p>
        <ul className="mt-3 max-h-60 space-y-1 overflow-y-auto text-tinte">
          {abweichend.map((z) => (
            <li key={schluessel(z)} className="flex justify-between gap-4">
              {z.name}
              <span className="shrink-0 font-semibold tabular-nums">{mitVorzeichen(z.differenz)}</span>
            </li>
          ))}
        </ul>
      </Rueckfrage>
    </>
  );
}

function Zeile({
  zeile: z,
  zaehlung,
  onZaehlung,
}: {
  zeile: Inventurzeile;
  zaehlung: Zaehlung | undefined;
  onZaehlung: (gezaehlt: string) => void;
}) {
  const differenz = zaehlung?.gezaehlt ? Number(zaehlung.gezaehlt) - zaehlung.erwartet : null;
  return (
    <tr>
      <td className="font-semibold">
        {z.name}
        {z.mhd && <div className="text-xs font-normal text-grau sm:hidden">MHD {datum(z.mhd, true)}</div>}
      </td>
      <td className="text-grau tabular-nums max-sm:hidden">{z.mhd ? datum(z.mhd, true) : '–'}</td>
      <td className="zahl text-grau">{z.menge}</td>
      <td className="zahl">
        <input
          aria-label={`Gezählte Menge ${z.name}${z.mhd ? `, MHD ${datum(z.mhd, true)}` : ''}`}
          className="eingabe w-18 text-right tabular-nums sm:w-20"
          inputMode="numeric"
          maxLength={5}
          value={zaehlung?.gezaehlt ?? ''}
          onChange={(e) => onZaehlung(e.target.value.replace(/\D/g, ''))}
        />
      </td>
      <td
        className={`zahl font-semibold ${differenz === null ? 'text-grau' : differenz === 0 ? 'text-gruen' : 'text-rot'}`}
      >
        {differenz === null ? '–' : differenz === 0 ? 'stimmt' : mitVorzeichen(differenz)}
      </td>
    </tr>
  );
}
