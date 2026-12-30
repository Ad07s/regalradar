// Startseite: Was läuft ab, was ist zu tun, wie läuft das Geschäft?
import { Check } from 'lucide-react';
import { Link } from 'react-router';
import { Balkendiagramm } from '../components/Balkendiagramm.tsx';
import { MhdSchiene } from '../components/MhdSchiene.tsx';
import { Abschnitt, Fehlerhinweis, Laden, Seitenkopf } from '../components/ui.tsx';
import { datum, datumLang, euro, euroGerundet, prozent } from '../lib/format.ts';
import { useDashboard } from '../lib/queries.ts';

export function HeuteSeite() {
  const { data, isPending, error } = useDashboard();
  if (isPending) return <Laden />;
  if (error) return <Fehlerhinweis fehler={error} />;

  const k = data.kennzahlen;
  const aufgaben = [
    {
      anzahl: k.chargenAbgelaufen,
      text: ['abgelaufene Charge abschreiben', 'abgelaufene Chargen abschreiben'],
      ziel: '/mhd?filter=abgelaufen',
      aktion: 'Abschreiben',
    },
    {
      anzahl: k.rabattOffen,
      text: ['Charge reduzieren, damit sie noch verkauft wird', 'Chargen reduzieren, damit sie noch verkauft werden'],
      ziel: '/mhd?filter=vorschlag',
      aktion: 'Reduzieren',
    },
    {
      anzahl: k.offeneBestellungen,
      text: ['Lieferung wird erwartet', 'Lieferungen werden erwartet'],
      ziel: '/bestellen#bestellungen',
      aktion: 'Einbuchen',
    },
    {
      anzahl: k.nachbestellen,
      text: ['Artikel hat den Meldebestand erreicht', 'Artikel haben den Meldebestand erreicht'],
      ziel: '/bestellen',
      aktion: 'Nachbestellen',
    },
  ].filter((a) => a.anzahl > 0);

  return (
    <>
      <Seitenkopf titel="Heute im Regal" text={datumLang(data.stichtag)} />

      <MhdSchiene eintraege={data.schiene} heute={data.stichtag} />

      <div className="mt-8 grid gap-6 xl:grid-cols-[3fr_2fr]">
        <Abschnitt titel="Zu tun">
          {aufgaben.length === 0 ? (
            <p className="flex items-center gap-3 px-5 py-8">
              <Check className="size-6 text-gruen" aria-hidden /> Alles erledigt. Das Lager ist auf dem neuesten Stand.
            </p>
          ) : (
            <ul className="divide-y divide-linie">
              {aufgaben.map((a) => (
                <li key={a.aktion} className="flex items-center gap-4 px-5 py-3">
                  <span className="w-10 shrink-0 text-right text-4xl leading-none tabular-nums schmal-extra">
                    {a.anzahl}
                  </span>
                  <span className="flex-1 text-balance">{a.anzahl === 1 ? a.text[0] : a.text[1]}</span>
                  <Link to={a.ziel} className="knopf-sekundaer shrink-0">
                    {a.aktion}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Abschnitt>

        <Abschnitt titel="Kennzahlen">
          <dl className="divide-y divide-linie">
            <Zeile name="Umsatz" wert={euroGerundet(k.umsatzCent)} hinweis={`Letzte ${data.zeitraumTage} Tage`} />
            <Zeile
              name="Mit Rabatt noch verkauft"
              wert={euroGerundet(k.gerettetCent)}
              hinweis={`Einkaufswert, letzte ${data.zeitraumTage} Tage`}
            />
            <Zeile
              name="Abgeschrieben"
              wert={euroGerundet(k.abschriftCent)}
              hinweis={`${prozent(k.abschriftquote)} vom Wareneinsatz, letzte ${data.zeitraumTage} Tage`}
            />
            <Zeile name="Droht abzulaufen" wert={euroGerundet(k.risikoCent)} hinweis="Prognose für die nächsten Tage" />
            <Zeile
              name="Warenwert im Lager"
              wert={euroGerundet(k.bestandswertCent)}
              hinweis={`${k.artikelAnzahl} Artikel`}
            />
          </dl>
        </Abschnitt>
      </div>

      <Abschnitt
        titel="Umsatz pro Tag"
        className="mt-6"
        aktion={
          <Link to="/auswertung" className="textknopf">
            Zur Auswertung
          </Link>
        }
      >
        <div className="p-5">
          <Balkendiagramm
            beschreibung={`Umsatz pro Tag in den letzten ${data.zeitraumTage} Tagen`}
            daten={data.verlauf.map((v) => ({
              schluessel: v.datum,
              name: datum(v.datum),
              titel: datumLang(v.datum),
              wert: v.umsatzCent,
            }))}
            format={euro}
            achsenformat={euroGerundet}
          />
        </div>
      </Abschnitt>
    </>
  );
}

function Zeile({ name, wert, hinweis }: { name: string; wert: string; hinweis?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-5 py-2.5">
      <dt>
        {name}
        {hinweis && <span className="block text-xs text-grau">{hinweis}</span>}
      </dt>
      <dd className="text-2xl tabular-nums schmal">{wert}</dd>
    </div>
  );
}
