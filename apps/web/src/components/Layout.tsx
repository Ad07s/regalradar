import {
  ChartColumn,
  ClipboardCheck,
  House,
  type LucideIcon,
  Menu,
  PackagePlus,
  ShoppingCart,
  Timer,
  Warehouse,
} from 'lucide-react';
import { Suspense, useState } from 'react';
import { NavLink, Outlet, ScrollRestoration } from 'react-router';
import { IST_DEMO } from '../lib/api.ts';
import { useDashboard } from '../lib/queries.ts';
import { Farbschema } from './Farbschema.tsx';
import { Dialog, Laden } from './ui.tsx';

interface Ziel {
  an: string;
  text: string;
  icon: LucideIcon;
  offen?: number;
}

/** So viele Ziele passen auf dem Handy in die untere Leiste, der Rest steckt hinter „Mehr“. */
const ZIELE_UNTEN = 4;

export function Layout() {
  const [mehrOffen, setMehrOffen] = useState(false);
  const k = useDashboard().data?.kennzahlen;
  const ziele: Ziel[] = [
    { an: '/', text: 'Heute', icon: House },
    { an: '/mhd', text: 'MHD-Monitor', icon: Timer, offen: k && k.chargenAbgelaufen + k.rabattOffen },
    { an: '/bestand', text: 'Bestand', icon: Warehouse },
    { an: '/bestellen', text: 'Bestellen', icon: ShoppingCart, offen: k && k.nachbestellen + k.offeneBestellungen },
    { an: '/wareneingang', text: 'Wareneingang', icon: PackagePlus },
    { an: '/inventur', text: 'Inventur', icon: ClipboardCheck },
    { an: '/auswertung', text: 'Auswertung', icon: ChartColumn },
  ];

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_1fr] print:block">
      <ScrollRestoration />
      <a
        href="#inhalt"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-flaeche focus:p-3"
      >
        Zum Inhalt springen
      </a>

      <aside className="nicht-drucken bg-leiste text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="flex items-center gap-3 px-4 py-3 lg:px-5 lg:pt-7 lg:pb-8">
          <img
            src={`${import.meta.env.BASE_URL}favicon.svg`}
            alt=""
            className="size-9 rounded-lg ring-1 ring-white/20"
          />
          <div>
            <div className="text-2xl leading-none schmal">RegalRadar</div>
            <div className="mt-0.5 text-xs text-white/65">Demo-Filiale Karlsruhe</div>
          </div>
        </div>
        <nav aria-label="Hauptnavigation" className="hidden flex-1 px-3 lg:block">
          <ul className="space-y-1">
            {ziele.map((z) => (
              <li key={z.an}>
                <NavLink
                  to={z.an}
                  end={z.an === '/'}
                  className={({ isActive }) =>
                    `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium ${isActive ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/8 hover:text-white'}`
                  }
                >
                  <z.icon className="size-5 shrink-0" aria-hidden />
                  <span className="flex-1">{z.text}</span>
                  <Zaehler anzahl={z.offen} />
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        {IST_DEMO && (
          <p className="mx-6 mb-4 hidden text-xs text-white/65 lg:block">
            Live-Demo: Alles läuft in deinem Browser. Neu laden setzt die Daten zurück.
          </p>
        )}
        <Farbschema className="mx-3 mb-4 hidden min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-white/75 hover:bg-white/8 hover:text-white lg:flex" />
      </aside>

      <main
        id="inhalt"
        className="mx-auto w-full min-w-0 max-w-7xl px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-10 lg:pb-16 print:p-0"
      >
        <Suspense fallback={<Laden />}>
          <Outlet />
        </Suspense>
      </main>

      <nav
        aria-label="Hauptnavigation"
        className="nicht-drucken fixed inset-x-0 bottom-0 z-40 border-t border-linie bg-flaeche pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {ziele.slice(0, ZIELE_UNTEN).map((z) => (
            <li key={z.an}>
              <NavLink
                to={z.an}
                end={z.an === '/'}
                className={({ isActive }) =>
                  `relative flex h-16 flex-col items-center justify-center gap-1 text-[0.7rem] font-medium ${isActive ? 'text-akzent' : 'text-grau'}`
                }
              >
                <z.icon className="size-5.5" aria-hidden />
                {z.text.replace('-Monitor', '')}
                <span className="absolute top-1.5 left-1/2 ml-1.5">
                  <Zaehler anzahl={z.offen} />
                </span>
              </NavLink>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setMehrOffen(true)}
              className="flex h-16 w-full flex-col items-center justify-center gap-1 text-[0.7rem] font-medium text-grau"
            >
              <Menu className="size-5.5" aria-hidden />
              Mehr
            </button>
          </li>
        </ul>
      </nav>

      <Dialog offen={mehrOffen} titel="Mehr" onSchliessen={() => setMehrOffen(false)}>
        <ul className="-mx-2">
          {ziele.slice(ZIELE_UNTEN).map((z) => (
            <li key={z.an}>
              <NavLink
                to={z.an}
                onClick={() => setMehrOffen(false)}
                className="flex min-h-12 items-center gap-3 rounded-lg px-2 font-medium hover:bg-vertieft"
              >
                <z.icon className="size-5 text-akzent" aria-hidden />
                {z.text}
              </NavLink>
            </li>
          ))}
          <li>
            <Farbschema className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 font-medium hover:bg-vertieft" />
          </li>
        </ul>
      </Dialog>
    </div>
  );
}

function Zaehler({ anzahl }: { anzahl: number | undefined }) {
  if (!anzahl) return null;
  return (
    <span className="rounded-sm bg-etikett px-1.5 py-0.5 text-xs leading-none text-etikett-tinte tabular-nums schmal">
      {anzahl}
      <span className="sr-only"> offen</span>
    </span>
  );
}
