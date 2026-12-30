import { Suspense } from 'react';
import { NavLink, Outlet } from 'react-router';
import { ClipboardList, PackagePlus, ShoppingCart, Sun, Timer } from 'lucide-react';
import { useDashboard } from '../lib/queries.ts';
import { Laden } from './ui.tsx';

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="size-8" />
      <div>
        <div className="font-schild text-2xl font-bold leading-none">RegalRadar</div>
        <div className="text-xs text-grau">Demo-Filiale Karlsruhe</div>
      </div>
    </div>
  );
}

export function Layout() {
  const { data } = useDashboard();
  const k = data?.kennzahlen;

  const navigation = [
    { an: '/', text: 'Heute', icon: Sun, zahl: undefined },
    { an: '/bestand', text: 'Bestand', icon: ClipboardList, zahl: undefined },
    { an: '/mhd', text: 'MHD-Monitor', icon: Timer, zahl: k ? k.chargenAbgelaufen + k.chargenKritisch : undefined },
    {
      an: '/nachbestellen',
      text: 'Nachbestellen',
      icon: ShoppingCart,
      zahl: k ? k.nachbestellen + k.offeneBestellungen : undefined,
    },
    { an: '/wareneingang', text: 'Wareneingang', icon: PackagePlus, zahl: undefined },
  ];

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <a
        href="#inhalt"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-flaeche focus:p-2"
      >
        Zum Inhalt springen
      </a>
      <aside className="border-b border-linie bg-flaeche lg:sticky lg:top-0 lg:h-screen lg:border-r lg:border-b-0">
        <div className="px-4 py-4 lg:px-5 lg:py-6">
          <Logo />
        </div>
        <nav aria-label="Hauptnavigation" className="overflow-x-auto px-2 pb-2 lg:px-3">
          <ul className="flex gap-1 lg:flex-col">
            {navigation.map(({ an, text, icon: Icon, zahl }) => (
              <li key={an}>
                <NavLink
                  to={an}
                  end={an === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap ${
                      isActive ? 'bg-regal text-white' : 'text-tinte hover:bg-papier'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon className="size-4.5 shrink-0" aria-hidden />
                      <span className="flex-1">{text}</span>
                      {!!zahl && (
                        <span
                          className={`rounded-full px-1.5 text-xs font-semibold tabular-nums ${isActive ? 'bg-white text-regal' : 'bg-etikett text-tinte'}`}
                          aria-label={`${zahl} offen`}
                        >
                          {zahl}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <main id="inhalt" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <Suspense fallback={<Laden />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
