import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';

type Thema = 'hell' | 'dunkel';

/** Schaltet zwischen hell und dunkel um. Der Startwert kommt aus index.html (gespeichert oder vom System). */
export function Farbschema({ className }: { className: string }) {
  const [thema, setThema] = useState(() => document.documentElement.dataset.thema as Thema);
  const naechstes: Thema = thema === 'hell' ? 'dunkel' : 'hell';

  function wechsle() {
    document.documentElement.dataset.thema = naechstes;
    setThema(naechstes);
    try {
      localStorage.setItem('thema', naechstes);
    } catch {
      // Ohne Browserspeicher gilt die Wahl nur bis zum Neuladen.
    }
  }

  const Icon = thema === 'hell' ? Moon : Sun;
  return (
    <button type="button" onClick={wechsle} className={className}>
      <Icon className="size-5 shrink-0" aria-hidden />
      {naechstes === 'dunkel' ? 'Dunkel' : 'Hell'}
    </button>
  );
}
