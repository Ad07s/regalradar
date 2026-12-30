// Kleine, wiederverwendbare UI-Bausteine.
import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef } from 'react';
import type { MhdEintrag } from '../lib/queries.ts';

export function Seitenkopf({ titel, text, aktionen }: { titel: string; text?: ReactNode; aktionen?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <title>{`${titel} – RegalRadar`}</title>
      <div className="max-w-2xl">
        <h1 className="text-4xl leading-none sm:text-5xl">{titel}</h1>
        {text && <p className="mt-2 text-pretty text-grau">{text}</p>}
      </div>
      {aktionen && <div className="flex flex-wrap gap-2">{aktionen}</div>}
    </header>
  );
}

export function Abschnitt({
  titel,
  aktion,
  children,
  className = '',
}: {
  titel?: string;
  aktion?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`relative overflow-clip rounded-xl bg-flaeche ${className}`}>
      {titel && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-linie px-5 py-3.5">
          <h2 className="text-xl">{titel}</h2>
          {aktion}
        </div>
      )}
      {children}
    </section>
  );
}

export function Laden() {
  return (
    <output className="block animate-pulse space-y-3 py-2">
      <span className="sr-only">Daten werden geladen</span>
      <span className="block h-10 w-2/5 rounded-lg bg-linie" />
      <span className="block h-40 rounded-xl bg-linie/70" />
      <span className="block h-64 rounded-xl bg-linie/50" />
    </output>
  );
}

export function Fehlerhinweis({ fehler }: { fehler: Error }) {
  return (
    <div className="rounded-xl bg-rot-hell px-5 py-4 text-rot" role="alert">
      <strong className="block">Das hat nicht geklappt</strong>
      {fehler.message}
    </div>
  );
}

export function Leer({ children }: { children: ReactNode }) {
  return <p className="mx-auto max-w-md px-5 py-10 text-center text-grau">{children}</p>;
}

type MhdStatus = MhdEintrag['status'];
const STATUS: Record<MhdStatus, { text: string; stil: string }> = {
  abgelaufen: { text: 'Abgelaufen', stil: 'bg-rot-hell text-rot' },
  kritisch: { text: 'Kritisch', stil: 'bg-rot-hell text-rot' },
  bald: { text: 'Bald', stil: 'bg-orange-hell text-orange' },
  ok: { text: 'In Ordnung', stil: 'bg-gruen-hell text-gruen' },
  ohne: { text: 'Kein MHD', stil: 'bg-vertieft text-grau' },
};

export function StatusMarke({ status }: { status: MhdStatus }) {
  const { text, stil } = STATUS[status];
  return <Marke stil={stil}>{text}</Marke>;
}

export function Marke({ stil, children }: { stil: string; children: ReactNode }) {
  return <span className={`rounded px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap ${stil}`}>{children}</span>;
}

const ABC_STIL = { A: 'bg-primaer text-white', B: 'bg-akzent-hell text-akzent', C: 'bg-vertieft text-grau' };

export function AbcMarke({ klasse }: { klasse: 'A' | 'B' | 'C' }) {
  return (
    <span className={`inline-grid size-6 place-items-center rounded text-sm schmal ${ABC_STIL[klasse]}`}>
      <span className="sr-only">Klasse </span>
      {klasse}
    </span>
  );
}

/** Der gelbe Aufkleber für reduzierte Ware. */
export function RabattAufkleber({ prozent }: { prozent: number }) {
  if (prozent <= 0) return null;
  return (
    <span className="inline-block rounded-sm bg-etikett px-1.5 py-0.5 text-sm leading-tight whitespace-nowrap text-etikett-tinte schmal">
      −{prozent} %
    </span>
  );
}

/** Auswahl aus wenigen Möglichkeiten, z. B. Filter oder Zeitraum. */
export function Umschalter<T extends string | number>({
  name,
  optionen,
  wert,
  onWechsel,
}: {
  name: string;
  optionen: readonly { wert: T; text: string; zahl?: number }[];
  wert: T;
  onWechsel: (wert: T) => void;
}) {
  return (
    <fieldset className="flex flex-wrap gap-1.5">
      <legend className="sr-only">{name}</legend>
      {optionen.map((o) => (
        <button
          key={o.wert}
          type="button"
          aria-pressed={o.wert === wert}
          onClick={() => onWechsel(o.wert)}
          className="min-h-9 rounded-md px-3 text-sm font-medium text-grau hover:bg-flaeche hover:text-tinte aria-pressed:bg-tinte aria-pressed:text-grund"
        >
          {o.text}
          {o.zahl !== undefined && <span className="ml-1.5 tabular-nums opacity-70">{o.zahl}</span>}
        </button>
      ))}
    </fieldset>
  );
}

/** Modaler Dialog auf Basis des nativen <dialog>-Elements: Fokusfalle und Esc bringt der Browser mit. */
export function Dialog({
  offen,
  titel,
  onSchliessen,
  children,
  breit = false,
}: {
  offen: boolean;
  titel: string;
  onSchliessen: () => void;
  children: ReactNode;
  breit?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titelId = useId();
  useEffect(() => {
    if (offen) ref.current?.showModal();
    else ref.current?.close();
  }, [offen]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titelId}
      onClose={onSchliessen}
      className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] rounded-xl bg-flaeche text-tinte ${breit ? 'max-w-3xl' : 'max-w-lg'}`}
    >
      {offen && (
        <div className="p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={titelId} className="text-2xl leading-tight">
              {titel}
            </h2>
            <button
              type="button"
              onClick={onSchliessen}
              className="-m-1.5 rounded-md p-1.5 text-grau hover:bg-vertieft hover:text-tinte"
              aria-label="Schließen"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

/** Rückfrage vor Aktionen, die man nicht rückgängig machen kann. */
export function Rueckfrage({
  offen,
  titel,
  children,
  bestaetigen,
  laeuft,
  onBestaetigt,
  onSchliessen,
}: {
  offen: boolean;
  titel: string;
  children: ReactNode;
  bestaetigen: string;
  laeuft: boolean;
  onBestaetigt: () => void;
  onSchliessen: () => void;
}) {
  return (
    <Dialog offen={offen} titel={titel} onSchliessen={onSchliessen}>
      <div className="text-grau">{children}</div>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="knopf-sekundaer" onClick={onSchliessen}>
          Abbrechen
        </button>
        <button type="button" className="knopf-gefahr" onClick={onBestaetigt} disabled={laeuft}>
          {bestaetigen}
        </button>
      </div>
    </Dialog>
  );
}

export function Feld({
  name,
  children,
  hinweis,
  className = '',
}: {
  name: string;
  children: ReactNode;
  hinweis?: string;
  className?: string;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: Das Eingabefeld steckt in children.
    <label className={`block ${className}`}>
      <span className="feldname">{name}</span>
      {children}
      {hinweis && <span className="mt-1 block text-xs text-grau">{hinweis}</span>}
    </label>
  );
}

/** Fußzeile einer gekürzten Liste. Bleibt weg, wenn ohnehin alles zu sehen ist. */
export function MehrAnzeigen({
  gesamt,
  kurz,
  alle,
  onWechsel,
}: {
  gesamt: number;
  kurz: number;
  alle: boolean;
  onWechsel: (alle: boolean) => void;
}) {
  if (gesamt <= kurz) return null;
  return (
    <div className="border-t border-linie px-5 py-3">
      <button type="button" className="textknopf" onClick={() => onWechsel(!alle)}>
        {alle ? 'Weniger anzeigen' : `Alle ${gesamt} anzeigen`}
      </button>
    </div>
  );
}
