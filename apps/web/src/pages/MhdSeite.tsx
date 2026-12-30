import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AbschreibenDialog, type AbzuschreibendeCharge } from '../components/AbschreibenDialog.tsx';
import { RabattregelEditor } from '../components/RabattregelEditor.tsx';
import { fehlertext, useToast } from '../components/Toast.tsx';
import { Abschnitt, Fehlerhinweis, Laden, Leer, RabattAufkleber, Seitenkopf, StatusMarke } from '../components/ui.tsx';
import { datum, euro, restTageText } from '../lib/format.ts';
import { useAbgelaufeneAbschreiben, useMhdListe, useRabattSetzen } from '../lib/queries.ts';

const FILTER = [
  { wert: 'alle', text: 'Nächste 7 Tage' },
  { wert: 'abgelaufen', text: 'Abgelaufen' },
  { wert: 'kritisch', text: 'Kritisch (≤ 2 Tage)' },
  { wert: 'bald', text: 'Bald (3–5 Tage)' },
] as const;
type Filter = (typeof FILTER)[number]['wert'];

export function MhdSeite() {
  const [params, setParams] = useSearchParams();
  const filter = (FILTER.find((f) => f.wert === params.get('filter'))?.wert ?? 'alle') as Filter;
  const { data, isPending, error } = useMhdListe(7);
  const rabatt = useRabattSetzen();
  const alleAbschreiben = useAbgelaufeneAbschreiben();
  const toast = useToast();
  const [abschreiben, setAbschreiben] = useState<AbzuschreibendeCharge | null>(null);

  const liste = (data ?? []).filter((m) => filter === 'alle' || m.status === filter);
  const anzahlAbgelaufen = (data ?? []).filter((m) => m.status === 'abgelaufen').length;
  const zaehle = (f: Filter) => (f === 'alle' ? data?.length : data?.filter((m) => m.status === f).length);

  async function rabattUebernehmen(chargeId: number, prozent: number, name: string) {
    try {
      await rabatt.mutateAsync({ chargeId, rabattProzent: prozent });
      toast(`${name}: −${prozent} % gesetzt. Neues Preisschild ins Regal!`);
    } catch (err) {
      toast(fehlertext(err), 'fehler');
    }
  }

  async function abgelaufeneAbschreiben() {
    try {
      const r = await alleAbschreiben.mutateAsync();
      toast(`${r.anzahlChargen} Chargen (${r.menge} Stück) abgeschrieben`);
    } catch (err) {
      toast(fehlertext(err), 'fehler');
    }
  }

  return (
    <>
      <Seitenkopf
        titel="MHD-Monitor"
        text="Ware, die bald abläuft, rechtzeitig reduzieren statt wegwerfen. Abgelaufene Ware darf nicht mehr verkauft werden."
        aktionen={
          anzahlAbgelaufen > 0 && (
            <button
              type="button"
              className="knopf-gefahr"
              onClick={abgelaufeneAbschreiben}
              disabled={alleAbschreiben.isPending}
            >
              Alle {anzahlAbgelaufen} abgelaufenen abschreiben
            </button>
          )
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_18rem]">
        <div>
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter">
            {FILTER.map((f) => (
              <button
                key={f.wert}
                type="button"
                aria-pressed={filter === f.wert}
                onClick={() => setParams(f.wert === 'alle' ? {} : { filter: f.wert })}
                className={`rounded-full border px-3 py-1 text-sm font-medium ${
                  filter === f.wert ? 'border-tinte bg-tinte text-white' : 'border-linie bg-flaeche hover:border-grau'
                }`}
              >
                {f.text} <span className="tabular-nums opacity-70">{zaehle(f.wert) ?? ''}</span>
              </button>
            ))}
          </div>

          {isPending ? (
            <Laden />
          ) : error ? (
            <Fehlerhinweis fehler={error} />
          ) : liste.length === 0 ? (
            <Abschnitt>
              <Leer>In dieser Ansicht ist nichts zu tun.</Leer>
            </Abschnitt>
          ) : (
            <ul className="space-y-3">
              {liste.map((m) => {
                const abgelaufen = m.status === 'abgelaufen';
                const vorschlagHoeher = m.rabattVorschlag > m.rabattProzent;
                return (
                  <li
                    key={m.chargeId}
                    className={`grid gap-x-4 gap-y-3 rounded-lg border bg-flaeche p-4 sm:grid-cols-[1fr_auto] ${
                      abgelaufen ? 'border-ampel-rot/40' : 'border-linie'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/artikel/${m.artikelId}`} className="text-lg font-semibold hover:text-regal">
                          {m.artikelName}
                        </Link>
                        <StatusMarke status={m.status} />
                      </div>
                      <div className="mt-0.5 text-sm text-grau">
                        {m.menge} Stück, MHD {datum(m.mhd, true)},{' '}
                        <span className={abgelaufen ? 'font-medium text-ampel-rot' : ''}>
                          {restTageText(m.restTage)}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center gap-3">
                        {m.rabattProzent > 0 ? (
                          <>
                            <span className="text-grau line-through">{euro(m.verkaufspreisCent)}</span>
                            <span className="font-schild text-2xl font-bold">{euro(m.preisNachRabattCent)}</span>
                            <RabattAufkleber prozent={m.rabattProzent} />
                          </>
                        ) : (
                          <span className="font-schild text-2xl font-bold">{euro(m.verkaufspreisCent)}</span>
                        )}
                        <span className="text-sm text-grau">Warenwert {euro(m.warenwertCent)}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-stretch sm:justify-center">
                      {!abgelaufen && vorschlagHoeher && (
                        <button
                          type="button"
                          className="knopf border border-[#d9ad12] bg-etikett text-tinte hover:bg-[#f2c21b]"
                          onClick={() => rabattUebernehmen(m.chargeId, m.rabattVorschlag, m.artikelName)}
                          disabled={rabatt.isPending}
                        >
                          {m.rabattProzent > 0 ? 'Auf' : 'Rabatt'} −{m.rabattVorschlag} % setzen
                        </button>
                      )}
                      {!abgelaufen && !vorschlagHoeher && m.rabattProzent === 0 && (
                        <span className="text-sm text-grau">Noch kein Rabatt nötig</span>
                      )}
                      <button
                        type="button"
                        className={abgelaufen ? 'knopf-gefahr' : 'knopf-sekundaer'}
                        onClick={() =>
                          setAbschreiben({
                            chargeId: m.chargeId,
                            artikelName: m.artikelName,
                            menge: m.menge,
                            abgelaufen,
                          })
                        }
                      >
                        Abschreiben
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <RabattregelEditor />
      </div>

      <AbschreibenDialog charge={abschreiben} onSchliessen={() => setAbschreiben(null)} />
    </>
  );
}
