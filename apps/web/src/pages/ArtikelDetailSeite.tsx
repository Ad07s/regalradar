import { ArrowLeft, Pencil } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link, useParams } from 'react-router';
import { AbschreibenDialog, type AbzuschreibendeCharge } from '../components/AbschreibenDialog.tsx';
import { ArtikelFormular } from '../components/ArtikelFormular.tsx';
import { Balkendiagramm } from '../components/Balkendiagramm.tsx';
import { Etikett } from '../components/Etikett.tsx';
import { useAktion } from '../components/Toast.tsx';
import {
  AbcMarke,
  Abschnitt,
  Dialog,
  Fehlerhinweis,
  Feld,
  Laden,
  Leer,
  MehrAnzeigen,
  RabattAufkleber,
  Seitenkopf,
  StatusMarke,
} from '../components/ui.tsx';
import { anzahl, datum, datumLang, euro, heuteIso, plusTageIso, restTageText, zahl, zeitpunkt } from '../lib/format.ts';
import { type Artikel, useArtikelAendern, useArtikelDetail, useVerkauf, useWareneingang } from '../lib/queries.ts';

const BEWEGUNG = {
  EINGANG: { text: 'Eingang', farbe: 'text-gruen' },
  VERKAUF: { text: 'Verkauf', farbe: '' },
  ABSCHRIFT: { text: 'Abschrift', farbe: 'text-rot' },
  KORREKTUR: { text: 'Korrektur', farbe: 'text-orange' },
} as const;

const KURZ = 10;

/** Bewegungen stehen als positive Menge im Journal, nur Korrekturen haben ein Vorzeichen. */
function mitVorzeichen(typ: keyof typeof BEWEGUNG, menge: number): string {
  const wert = typ === 'VERKAUF' || typ === 'ABSCHRIFT' ? -menge : menge;
  return `${wert > 0 ? '+' : '−'}${Math.abs(wert)}`;
}

export function ArtikelDetailSeite() {
  const id = Number(useParams().id);
  const { data, isPending, error } = useArtikelDetail(id);
  const [abschreiben, setAbschreiben] = useState<AbzuschreibendeCharge | null>(null);
  const [bearbeiten, setBearbeiten] = useState(false);
  const [alleBewegungen, setAlleBewegungen] = useState(false);
  const aendern = useArtikelAendern(id);
  const fuehreAus = useAktion();

  if (isPending) return <Laden />;
  if (error) return <Fehlerhinweis fehler={error} />;
  const { artikel: a, chargen, bewegungen, verlauf } = data;
  const d = a.disposition;

  return (
    <>
      <Link to="/bestand" className="textknopf mb-4">
        <ArrowLeft className="size-4" aria-hidden /> Bestand
      </Link>
      <Seitenkopf
        titel={a.name}
        text={
          <>
            {a.kategorie}, im Sortiment seit {datum(a.angelegtAm, true)}
            {!a.aktiv && <strong className="text-orange">, ausgelistet</strong>}
          </>
        }
        aktionen={
          <button type="button" className="knopf-sekundaer" onClick={() => setBearbeiten(true)}>
            <Pencil className="size-4" aria-hidden /> Bearbeiten
          </button>
        }
      />

      <div className="mb-6 grid items-start gap-6 lg:grid-cols-[auto_1fr]">
        <div className="justify-self-center lg:justify-self-start">
          <Etikett name={a.name} ean={a.ean} preisCent={a.verkaufspreisCent} />
          <p className="mt-2 text-sm text-grau">
            Einkauf {euro(a.einkaufspreisCent)}, Spanne {euro(a.verkaufspreisCent - a.einkaufspreisCent)}
          </p>
        </div>
        <Abschnitt>
          <dl className="grid grid-cols-2 gap-px bg-linie sm:grid-cols-3">
            <Wert
              name="Verkaufbar"
              hinweis={a.davonAbgelaufen > 0 ? `dazu ${a.davonAbgelaufen} abgelaufen` : undefined}
            >
              <span className={d.bestellen ? 'text-rot' : ''}>{a.bestand - a.davonAbgelaufen}</span>
            </Wert>
            <Wert name="Reicht für" hinweis={`Lieferzeit ${anzahl(a.lieferzeitTage, 'Tag', 'Tage')}`}>
              {d.reichweiteTage === null ? '–' : anzahl(d.reichweiteTage, 'Tag', 'Tage')}
            </Wert>
            <Wert name="Verkauf pro Tag" hinweis="Durchschnitt der letzten 30 Tage">
              {zahl(a.tagesverbrauch)}
            </Wert>
            <Wert name="Meldebestand" hinweis={`davon ${a.sicherheitsbestand} als Sicherheit`}>
              {d.meldebestand}
            </Wert>
            <Wert name="Zielbestand" hinweis={a.offeneMenge > 0 ? `${a.offeneMenge} sind bestellt` : undefined}>
              {d.zielbestand}
            </Wert>
            <Wert name="ABC-Klasse" hinweis={`${euro(a.umsatz30Cent)} Umsatz in 30 Tagen`}>
              <AbcMarke klasse={a.abc} />
            </Wert>
          </dl>
          {d.bestellen && (
            <p className="flex flex-wrap items-center justify-between gap-3 border-t border-linie bg-rot-hell px-5 py-3">
              <span>
                Meldebestand erreicht. Empfehlung: <strong>{d.bestellmenge} Stück</strong> bestellen.
              </span>
              <Link to="/bestellen" className="textknopf">
                Zur Bestellung
              </Link>
            </p>
          )}
        </Abschnitt>
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-[2fr_3fr]">
        <Buchen key={a.id} artikel={a} />
        <Abschnitt titel="Verkäufe pro Tag">
          <div className="p-5">
            <Balkendiagramm
              beschreibung={`Verkaufte Stückzahl von ${a.name} pro Tag`}
              daten={verlauf.map((v) => ({
                schluessel: v.datum,
                name: datum(v.datum),
                titel: datumLang(v.datum),
                wert: v.verkauft,
              }))}
              format={(n) => `${zahl(n)} Stück`}
              achsenformat={zahl}
            />
          </div>
        </Abschnitt>
      </div>

      <Abschnitt titel="Chargen im Lager" className="mb-6">
        {chargen.length === 0 ? (
          <Leer>Nichts auf Lager. Buche einen Wareneingang, sobald Ware da ist.</Leer>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabelle">
              <thead>
                <tr>
                  <th>MHD</th>
                  <th>Status</th>
                  <th className="zahl">Menge</th>
                  <th className="zahl">Bleibt übrig</th>
                  <th>Rabatt</th>
                  <th>Eingang</th>
                  <th>
                    <span className="sr-only">Aktion</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {chargen.map((c) => (
                  <tr key={c.id}>
                    <td className="whitespace-nowrap">
                      {c.mhd === null ? '–' : <span className="tabular-nums">{datum(c.mhd, true)}</span>}
                      {c.restTage !== null && <div className="text-xs text-grau">{restTageText(c.restTage)}</div>}
                    </td>
                    <td>
                      <StatusMarke status={c.status} />
                    </td>
                    <td className="zahl font-semibold">{c.menge}</td>
                    <td className={`zahl ${c.prognoseRest > 0 ? 'font-semibold text-rot' : 'text-grau'}`}>
                      {c.mhd === null ? '–' : c.prognoseRest}
                    </td>
                    <td className="whitespace-nowrap">
                      {c.rabattProzent > 0 ? (
                        <RabattAufkleber prozent={c.rabattProzent} />
                      ) : (
                        <span className="text-grau">
                          {c.rabattVorschlag > 0 ? `${c.rabattVorschlag} % empfohlen` : '–'}
                        </span>
                      )}
                    </td>
                    <td className="text-grau tabular-nums">{datum(c.eingangsdatum)}</td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="rounded-sm font-semibold text-rot hover:underline"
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
        {bewegungen.length === 0 ? (
          <Leer>Noch keine Buchungen.</Leer>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabelle">
              <thead>
                <tr>
                  <th>Zeitpunkt</th>
                  <th>Art</th>
                  <th className="zahl">Menge</th>
                  <th>Hinweis</th>
                </tr>
              </thead>
              <tbody>
                {bewegungen.slice(0, alleBewegungen ? undefined : KURZ).map((b) => (
                  <tr key={b.id}>
                    <td className="whitespace-nowrap text-grau tabular-nums">{zeitpunkt(b.zeitpunkt)}</td>
                    <td className={BEWEGUNG[b.typ].farbe}>{BEWEGUNG[b.typ].text}</td>
                    <td className={`zahl font-semibold ${BEWEGUNG[b.typ].farbe}`}>{mitVorzeichen(b.typ, b.menge)}</td>
                    <td className="text-grau">
                      {b.grund}
                      {b.erloesCent !== null && `${euro(b.erloesCent)} pro Stück`}
                      {b.rabattProzent > 0 && ` (${b.rabattProzent} % Rabatt)`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <MehrAnzeigen gesamt={bewegungen.length} kurz={KURZ} alle={alleBewegungen} onWechsel={setAlleBewegungen} />
      </Abschnitt>

      <AbschreibenDialog charge={abschreiben} onSchliessen={() => setAbschreiben(null)} />
      <Dialog offen={bearbeiten} titel="Artikel bearbeiten" onSchliessen={() => setBearbeiten(false)}>
        <ArtikelFormular
          start={a}
          knopf="Änderungen speichern"
          onAbbrechen={() => setBearbeiten(false)}
          onSpeichern={async (daten) => {
            const geklappt = await fuehreAus(
              () => aendern.mutateAsync(daten),
              () => 'Änderungen gespeichert',
            );
            if (geklappt) setBearbeiten(false);
          }}
        />
      </Dialog>
    </>
  );
}

function Wert({ name, children, hinweis }: { name: string; children: ReactNode; hinweis?: string }) {
  return (
    <div className="bg-flaeche px-5 py-3.5">
      <dt className="text-sm text-grau">{name}</dt>
      <dd className="mt-1 text-3xl leading-none tabular-nums schmal">{children}</dd>
      {hinweis && <dd className="mt-1.5 text-xs text-grau">{hinweis}</dd>}
    </div>
  );
}

function Buchen({ artikel: a }: { artikel: Artikel }) {
  const verkauf = useVerkauf();
  const eingang = useWareneingang();
  const fuehreAus = useAktion();

  return (
    <Abschnitt titel="Buchen">
      <form
        className="border-b border-linie p-5"
        onSubmit={(e) => {
          e.preventDefault();
          const menge = Number(new FormData(e.currentTarget).get('menge'));
          fuehreAus(
            () => verkauf.mutateAsync({ artikelId: a.id, menge }),
            () => `${menge} Stück verkauft`,
          );
        }}
      >
        <div className="flex items-end gap-2">
          <Feld name="Verkauf" className="w-24">
            <input name="menge" className="eingabe" type="number" min={1} required defaultValue={1} />
          </Feld>
          <button type="submit" className="knopf-sekundaer" disabled={verkauf.isPending}>
            Verkaufen
          </button>
        </div>
        <p className="mt-2 text-xs text-grau">Ersetzt in der Demo die Kasse. Das früheste MHD geht zuerst raus.</p>
      </form>
      <form
        className="flex flex-wrap items-end gap-2 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const menge = Number(f.get('menge'));
          fuehreAus(
            () => eingang.mutateAsync({ artikelId: a.id, menge, mhd: f.get('mhd')?.toString() || null }),
            () => `${menge} Stück eingebucht`,
          );
        }}
      >
        <Feld name="Eingang" className="w-24">
          <input name="menge" className="eingabe" type="number" min={1} required defaultValue={12} />
        </Feld>
        {a.haltbarkeitTage !== null && (
          <Feld name="MHD" className="w-40">
            <input
              name="mhd"
              className="eingabe"
              type="date"
              required
              min={heuteIso()}
              defaultValue={plusTageIso(heuteIso(), a.haltbarkeitTage)}
            />
          </Feld>
        )}
        <button type="submit" className="knopf-primaer" disabled={eingang.isPending}>
          Einbuchen
        </button>
      </form>
    </Abschnitt>
  );
}
