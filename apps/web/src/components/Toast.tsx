// Kurze Rückmeldungen nach Aktionen („Wareneingang gebucht“).
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

type Art = 'erfolg' | 'fehler';
interface Meldung {
  id: number;
  text: string;
  art: Art;
}

const ToastKontext = createContext<(text: string, art?: Art) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [meldungen, setMeldungen] = useState<Meldung[]>([]);

  const zeige = useCallback((text: string, art: Art = 'erfolg') => {
    const id = Date.now() + Math.random();
    setMeldungen((m) => [...m, { id, text, art }]);
    setTimeout(() => setMeldungen((m) => m.filter((x) => x.id !== id)), art === 'fehler' ? 6000 : 3500);
  }, []);

  return (
    <ToastKontext.Provider value={zeige}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4"
        aria-live="polite"
      >
        {meldungen.map((m) => (
          <div
            key={m.id}
            role={m.art === 'fehler' ? 'alert' : 'status'}
            className={`pointer-events-auto max-w-md rounded-md px-4 py-2.5 text-sm font-medium shadow-lg ${
              m.art === 'fehler' ? 'bg-ampel-rot text-white' : 'bg-tinte text-white'
            }`}
          >
            {m.text}
          </div>
        ))}
      </div>
    </ToastKontext.Provider>
  );
}

export const useToast = () => useContext(ToastKontext);

/** Fehlermeldung aus einer fehlgeschlagenen Aktion als Text. */
export const fehlertext = (e: unknown) => (e instanceof Error ? e.message : 'Aktion fehlgeschlagen');
