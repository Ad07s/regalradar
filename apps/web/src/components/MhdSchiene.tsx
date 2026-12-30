// Die MHD-Schiene: Ware steht wie im Regal auf der Schiene des Tages, an dem sie abläuft.
import { Link } from 'react-router';
import { datum, plusTageIso, tagName } from '../lib/format.ts';
import type { MhdEintrag } from '../lib/queries.ts';

const TAGE = [0, 1, 2, 3, 4, 5, 6];

export function MhdSchiene({ eintraege, heute }: { eintraege: MhdEintrag[]; heute: string }) {
  const faecher = [
    { id: 'abgelaufen', name: 'Abgelaufen', datum: 'abschreiben', ware: eintraege.filter((e) => e.restTage < 0) },
    ...TAGE.map((tag) => {
      const iso = plusTageIso(heute, tag);
      return {
        id: iso,
        name: tagName(iso, tag),
        datum: datum(iso),
        ware: eintraege.filter((e) => e.restTage === tag),
      };
    }),
  ];

  return (
    <section
      aria-label="Ware nach Mindesthaltbarkeitsdatum"
      className="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0"
    >
      <ol className="grid min-w-[68rem] grid-cols-8 lg:min-w-[56rem]">
        {faecher.map((fach) => (
          <li key={fach.id} className="flex flex-col">
            <ul className="flex min-h-36 flex-1 flex-col justify-end gap-1.5 px-1 pb-1.5">
              {fach.ware.map((e) => (
                <li key={e.chargeId}>
                  <Schild eintrag={e} />
                </li>
              ))}
            </ul>
            <div
              className={`flex h-12 flex-col justify-center px-3 text-white first:rounded-l-md ${fach.id === 'abgelaufen' ? 'rounded-l-md bg-[#a5152f]' : 'bg-leiste dark:bg-[#4a3357]'} ${fach.id === faecher.at(-1)!.id ? 'rounded-r-md' : ''}`}
            >
              <span className="text-base leading-none schmal">{fach.name}</span>
              <span className="mt-0.5 text-xs leading-none text-white/75 tabular-nums">{fach.datum}</span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Schild({ eintrag: e }: { eintrag: MhdEintrag }) {
  const abgelaufen = e.restTage < 0;
  const reduziert = e.rabattProzent > 0 && !abgelaufen;
  const vorschlag = e.rabattVorschlag > e.rabattProzent;
  return (
    <Link
      to={`/artikel/${e.artikelId}`}
      className={`block rounded-md px-2.5 py-2 shadow-schild hover:outline-2 hover:outline-akzent ${reduziert ? 'bg-etikett text-etikett-tinte' : 'bg-flaeche'}`}
    >
      <span className="line-clamp-2 text-sm leading-tight schmal">{e.artikelName}</span>
      <span
        className={`mt-1 flex flex-wrap items-baseline justify-between gap-x-1 text-xs whitespace-nowrap ${reduziert ? '' : 'text-grau'}`}
      >
        <span className="tabular-nums">{e.menge} Stück</span>
        {reduziert && <span className="text-sm schmal">−{e.rabattProzent} %</span>}
      </span>
      {!abgelaufen && e.prognoseRest > 0 && (
        <span className={`mt-1 block text-xs font-semibold ${reduziert ? '' : 'text-rot'}`}>
          {e.prognoseRest} bleiben übrig
        </span>
      )}
      {vorschlag && (
        <span className="mt-1.5 block rounded-sm border border-dashed border-current px-1.5 py-0.5 text-center text-xs font-semibold">
          −{e.rabattVorschlag}&nbsp;% empfohlen
        </span>
      )}
    </Link>
  );
}
