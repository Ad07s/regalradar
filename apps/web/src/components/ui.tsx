// Kleine, wiederverwendbare UI-Bausteine.
import { useEffect, useRef, type ReactNode } from 'react';
import { prozent } from '../lib/format.ts';

export type MhdStatus = 'abgelaufen' | 'kritisch' | 'bald' | 'ok' | 'ohne';

export function Seitenkopf({ titel, text, aktionen }: { titel: string; text?: ReactNode; aktionen?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{titel}</h1>
        {text && <p className="mt-1 text-grau">{text}</p>}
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
    <section className={`rounded-lg border border-linie bg-flaeche ${className}`}>
      {titel && (
        <div className="flex items-center justify-between gap-3 border-b border-linie px-4 py-3">
          <h2 className="text-xl font-semibold">{titel}</h2>
          {aktion}
        </div>
      )}
      {children}
    </section>
  );
}

export function Laden({ text = 'Lade Daten …' }: { text?: string }) {
  return (
    <p className="py-10 text-center text-grau" role="status">
      {text}
    </p>
  );
}

export function Fehlerhinweis({ fehler }: { fehler: unknown }) {
  const text = fehler instanceof Error ? fehler.message : 'Unbekannter Fehler';
  return (
    <div className="rounded-lg border border-ampel-rot/30 bg-ampel-rot/5 px-4 py-3 text-ampel-rot" role="alert">
      {text}
    </div>
  );
}

export function Leer({ children }: { children: ReactNode }) {
  return <div className="px-4 py-10 text-center text-grau">{children}</div>;
}

const STATUS_STIL: Record<MhdStatus, { text: string; klasse: string; punkt: string }> = {
  abgelaufen: { text: 'Abgelaufen', klasse: 'bg-ampel-rot text-white', punkt: 'bg-white' },
  kritisch: { text: 'Kritisch', klasse: 'bg-ampel-rot/10 text-ampel-rot', punkt: 'bg-ampel-rot' },
  bald: { text: 'Bald', klasse: 'bg-ampel-gelb/10 text-ampel-gelb', punkt: 'bg-ampel-gelb' },
  ok: { text: 'OK', klasse: 'bg-ampel-gruen/10 text-ampel-gruen', punkt: 'bg-ampel-gruen' },
  ohne: { text: 'Kein MHD', klasse: 'bg-papier text-ampel-grau', punkt: 'bg-ampel-grau' },
};

export function StatusMarke({ status }: { status: MhdStatus }) {
  const s = STATUS_STIL[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${s.klasse}`}
    >
      <span className={`size-1.5 rounded-full ${s.punkt}`} aria-hidden />
      {s.text}
    </span>
  );
}

const ABC_STIL = {
  A: 'bg-tinte text-white',
  B: 'bg-regal-hell text-regal',
  C: 'bg-papier text-grau border border-linie',
};

export function AbcMarke({ klasse }: { klasse: 'A' | 'B' | 'C' }) {
  return (
    <span
      className={`inline-grid size-6 place-items-center rounded font-schild text-sm font-bold ${ABC_STIL[klasse]}`}
      title={`ABC-Klasse ${klasse}`}
    >
      {klasse}
    </span>
  );
}

/** Der gelbe „Reduziert“-Aufkleber – das Erkennungszeichen der App. */
export function RabattAufkleber({ prozent: p, klein = false }: { prozent: number; klein?: boolean }) {
  if (p <= 0) return null;
  return (
    <span
      className={`inline-block -rotate-3 bg-etikett font-schild font-bold leading-none text-tinte shadow-[1px_1px_0_#1b243033] ${
        klein ? 'rounded-sm px-1.5 py-0.5 text-sm' : 'rounded px-2 py-1 text-base'
      }`}
    >
      −{p} %
    </span>
  );
}

export function Kennzahl({
  wert,
  name,
  hinweis,
  hervorheben = false,
}: {
  wert: ReactNode;
  name: string;
  hinweis?: ReactNode;
  hervorheben?: boolean;
}) {
  return (
    <div className={`px-4 py-3 ${hervorheben ? 'bg-etikett/25' : ''}`}>
      <div className="font-schild text-3xl font-bold tabular-nums">{wert}</div>
      <div className="text-sm text-grau">{name}</div>
      {hinweis && <div className="mt-0.5 text-xs text-grau">{hinweis}</div>}
    </div>
  );
}

export function Quote({ anteil }: { anteil: number }) {
  return <>{prozent(anteil)}</>;
}

/** Modaler Dialog auf Basis des nativen <dialog>-Elements (Fokus und Esc gibt es geschenkt). */
export function Dialog({
  offen,
  titel,
  onSchliessen,
  children,
}: {
  offen: boolean;
  titel: string;
  onSchliessen: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (offen && !d.open) d.showModal();
    if (!offen && d.open) d.close();
  }, [offen]);

  return (
    <dialog
      ref={ref}
      onClose={onSchliessen}
      onClick={(e) => e.target === ref.current && onSchliessen()}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg border border-linie bg-flaeche p-0 text-tinte backdrop:bg-tinte/40"
    >
      {offen && (
        <div className="p-5">
          <h2 className="mb-4 text-2xl font-bold">{titel}</h2>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Feld({ name, children, hinweis }: { name: string; children: ReactNode; hinweis?: string }) {
  return (
    <label className="block">
      <span className="feldname">{name}</span>
      {children}
      {hinweis && <span className="mt-1 block text-xs text-grau">{hinweis}</span>}
    </label>
  );
}
