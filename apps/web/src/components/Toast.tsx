// Kurze Rückmeldungen nach Aktionen („Wareneingang gebucht“).
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';

interface Meldung {
  id: string;
  text: string;
  istFehler: boolean;
}

type FuehreAus = <T>(aktion: () => Promise<T>, erfolg: (ergebnis: T) => string) => Promise<boolean>;

const AktionKontext = createContext<FuehreAus>(async () => false);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [meldungen, setMeldungen] = useState<Meldung[]>([]);
  const leiste = useRef<HTMLDivElement>(null);

  const zeige = useCallback((text: string, istFehler: boolean) => {
    const id = crypto.randomUUID?.() ?? String(performance.now());
    setMeldungen((alle) => [...alle.slice(-2), { id, text, istFehler }]);
    setTimeout(() => setMeldungen((alle) => alle.filter((m) => m.id !== id)), istFehler ? 7000 : 4000);
  }, []);

  // Offene Dialoge liegen über allem anderen. Als frisch geöffnetes Popover liegt die Meldung wieder darüber.
  useEffect(() => {
    leiste.current?.hidePopover();
    if (meldungen.length > 0) leiste.current?.showPopover();
  }, [meldungen]);

  const fuehreAus = useCallback<FuehreAus>(
    async (aktion, erfolg) => {
      try {
        zeige(erfolg(await aktion()), false);
        return true;
      } catch (fehler) {
        zeige(fehler instanceof Error ? fehler.message : 'Das hat nicht geklappt', true);
        return false;
      }
    },
    [zeige],
  );

  return (
    <AktionKontext.Provider value={fuehreAus}>
      {children}
      <div
        ref={leiste}
        popover="manual"
        className="pointer-events-none fixed inset-x-0 top-auto bottom-20 m-0 w-full flex-col items-center gap-2 border-0 bg-transparent px-4 open:flex lg:bottom-6"
        aria-live="polite"
      >
        {meldungen.map((m) => (
          <div
            key={m.id}
            className={`max-w-md rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${m.istFehler ? 'bg-[#a5152f]' : 'bg-[#24132d] dark:bg-[#4a3357]'}`}
          >
            {m.text}
          </div>
        ))}
      </div>
    </AktionKontext.Provider>
  );
}

/**
 * Führt eine Buchung aus und meldet das Ergebnis: bei Erfolg den Text aus `erfolg`, sonst die Fehlermeldung.
 * Liefert true, wenn es geklappt hat.
 */
export const useAktion = () => useContext(AktionKontext);
