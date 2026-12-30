import { Printer } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AbschreibenDialog, type AbzuschreibendeCharge } from '../components/AbschreibenDialog.tsx';
import { Preis } from '../components/Etikett.tsx';
import { RabattregelEditor } from '../components/RabattregelEditor.tsx';
import { useAktion } from '../components/Toast.tsx';
import {
  Abschnitt,
  Fehlerhinweis,
  Laden,
  Leer,
  RabattAufkleber,
  Rueckfrage,
  Seitenkopf,
  StatusMarke,
  Umschalter,
} from '../components/ui.tsx';
import { anzahl, datum, euro, restTageText } from '../lib/format.ts';
import {
  type MhdEintrag,
  useAbgelaufeneAbschreiben,
  useMhdListe,
  useRabattSetzen,
  useVorschlaegeUebernehmen,
} from '../lib/queries.ts';

const hatVorschlag = (m: MhdEintrag) => m.rabattVorschlag > m.rabattProzent;

const FILTER = [
  { wert: 'alle', text: 'Alle', passt: () => true },
  { wert: 'abgelaufen', text: 'Abgelaufen', passt: (m: MhdEintrag) => m.status === 'abgelaufen' },
  { wert: 'vorschlag', text: 'Rabatt empfohlen', passt: hatVorschlag },
  { wert: 'reduziert', text: 'Reduziert', passt: (m: MhdEintrag) => m.rabattProzent > 0 && m.restTage >= 0 },
] as const;

export function MhdSeite() {
  const [params, setParams] = useSearchParams();
  const { data, isPending, error } = useMhdListe();
  const uebernehmen = useVorschlaegeUebernehmen();
  const alleAbschreiben = useAbgelaufeneAbschreiben();
  const fuehreAus = useAktion();
  const [abschreiben, setAbschreiben] = useState<AbzuschreibendeCharge | null>(null);
  const [rueckfrage, setRueckfrage] = useState(false);

  if (isPending) return <Laden />;
  if (error) return <Fehlerhinweis fehler={error} />;

  const filter = FILTER.find((f) => f.wert === params.get('filter')) ?? FILTER[0];
  const liste = data.filter(filter.passt);
  const abgelaufen = data.filter((m) => m.status === 'abgelaufen');
  const vorschlaege = data.filter(hatVorschlag);
  const reduziert = data.filter((m) => m.rabattProzent > 0 && m.restTage >= 0);

  return (
    <>
      <Seitenkopf
        titel="MHD-Monitor"
        text="Ware, die in den nächsten 7 Tagen abläuft. Die Prognose zeigt, was beim aktuellen Absatz übrig bleibt. Nur dafür lohnt sich ein Rabatt."
        aktionen={
          <>
            {reduziert.length > 0 && (
              <Link to="/etiketten" className="knopf-sekundaer">
                <Printer className="size-4" aria-hidden /> Etiketten drucken
              </Link>
            )}
            {abgelaufen.length > 0 && (
              <button type="button" className="knopf-gefahr" onClick={() => setRueckfrage(true)}>
                Abgelaufenes abschreiben
              </button>
            )}
            {vorschlaege.length > 0 && (
              <button
                type="button"
                className="knopf-etikett"
                disabled={uebernehmen.isPending}
                onClick={() =>
                  fuehreAus(
                    () => uebernehmen.mutateAsync(undefined),
                    (r) => `${anzahl(r.anzahl, 'Charge', 'Chargen')} reduziert. Jetzt die neuen Etiketten drucken.`,
                  )
                }
              >
                {vorschlaege.length === 1 ? 'Empfohlenen Rabatt setzen' : `Alle ${vorschlaege.length} Rabatte setzen`}
              </button>
            )}
          </>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_19rem]">
        <div>
          <div className="mb-3">
            <Umschalter
              name="Filter"
              optionen={FILTER.map((f) => ({ wert: f.wert, text: f.text, zahl: data.filter(f.passt).length }))}
              wert={filter.wert}
              onWechsel={(wert) => setParams(wert === 'alle' ? {} : { filter: wert }, { replace: true })}
            />
          </div>
          <Abschnitt>
            {liste.length === 0 ? (
              <Leer>
                {filter.wert === 'alle'
                  ? 'In den nächsten 7 Tagen läuft nichts ab.'
                  : 'In dieser Ansicht ist nichts zu tun.'}
              </Leer>
            ) : (
              <ul className="divide-y divide-linie">
                {liste.map((m) => (
                  <Zeile key={m.chargeId} eintrag={m} onAbschreiben={setAbschreiben} />
                ))}
              </ul>
            )}
          </Abschnitt>
        </div>
        <RabattregelEditor />
      </div>

      <AbschreibenDialog charge={abschreiben} onSchliessen={() => setAbschreiben(null)} />
      <Rueckfrage
        offen={rueckfrage}
        titel="Abgelaufene Ware abschreiben?"
        bestaetigen={`${anzahl(abgelaufen.length, 'Charge', 'Chargen')} abschreiben`}
        laeuft={alleAbschreiben.isPending}
        onSchliessen={() => setRueckfrage(false)}
        onBestaetigt={async () => {
          await fuehreAus(
            () => alleAbschreiben.mutateAsync(undefined),
            (r) => `${r.menge} Stück aus ${anzahl(r.anzahlChargen, 'Charge', 'Chargen')} abgeschrieben`,
          );
          setRueckfrage(false);
        }}
      >
        <p>Nimm die Ware vorher aus dem Regal. Die Abschrift lässt sich nicht zurücknehmen.</p>
        <ul className="mt-3 space-y-1 text-tinte">
          {abgelaufen.map((m) => (
            <li key={m.chargeId} className="flex justify-between gap-4">
              {m.artikelName} <span className="tabular-nums">{m.menge} Stück</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex justify-between border-t border-linie pt-3 font-semibold text-tinte">
          Einkaufswert <span className="tabular-nums">{euro(abgelaufen.reduce((s, m) => s + m.warenwertCent, 0))}</span>
        </p>
      </Rueckfrage>
    </>
  );
}

function Zeile({
  eintrag: m,
  onAbschreiben,
}: {
  eintrag: MhdEintrag;
  onAbschreiben: (c: AbzuschreibendeCharge) => void;
}) {
  const rabatt = useRabattSetzen();
  const fuehreAus = useAktion();
  const abgelaufen = m.status === 'abgelaufen';

  return (
    <li className="grid gap-x-6 gap-y-3 px-5 py-4 sm:grid-cols-[1fr_12rem_auto] sm:items-center">
      <div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <Link to={`/artikel/${m.artikelId}`} className="font-semibold hover:text-akzent hover:underline">
            {m.artikelName}
          </Link>
          <StatusMarke status={m.status} />
        </div>
        <div className="mt-0.5 text-sm text-grau">
          {m.menge} Stück, MHD {datum(m.mhd, true)}, {restTageText(m.restTage)}
        </div>
        {!abgelaufen && (
          <div className="mt-2 flex items-center gap-3">
            <Preis cent={m.preisNachRabattCent} className="text-2xl" />
            {m.rabattProzent > 0 && (
              <>
                <span className="text-sm text-grau line-through">{euro(m.verkaufspreisCent)}</span>
                <RabattAufkleber prozent={m.rabattProzent} />
              </>
            )}
          </div>
        )}
      </div>
      {abgelaufen ? <span className="text-sm">Warenwert {euro(m.warenwertCent)}</span> : <Prognose eintrag={m} />}
      <div className="flex flex-wrap gap-2 sm:w-40 sm:flex-col">
        {m.rabattVorschlag > m.rabattProzent && (
          <button
            type="button"
            className="knopf-etikett"
            disabled={rabatt.isPending}
            onClick={() =>
              fuehreAus(
                () => rabatt.mutateAsync({ chargeId: m.chargeId, rabattProzent: m.rabattVorschlag }),
                () => `${m.artikelName} um ${m.rabattVorschlag} % reduziert`,
              )
            }
          >
            −{m.rabattVorschlag} % setzen
          </button>
        )}
        <button
          type="button"
          className={abgelaufen ? 'knopf-gefahr' : 'knopf-sekundaer'}
          onClick={() => onAbschreiben({ ...m, abgelaufen })}
        >
          Abschreiben
        </button>
      </div>
    </li>
  );
}

/** Balken: wie viel der Charge sich bis zum MHD voraussichtlich verkauft und wie viel übrig bleibt. */
function Prognose({ eintrag: { menge, prognoseRest } }: { eintrag: MhdEintrag }) {
  return (
    <div className="text-sm">
      <div className="mb-1 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        <div className="bg-gruen" style={{ flexGrow: menge - prognoseRest }} />
        <div className="bg-rot" style={{ flexGrow: prognoseRest }} />
      </div>
      {prognoseRest === 0 ? (
        <span className="text-grau">Verkauft sich rechtzeitig</span>
      ) : (
        <span>
          <strong>{prognoseRest} Stück</strong> bleiben übrig
        </span>
      )}
    </div>
  );
}
