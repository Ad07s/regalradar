import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, createHashRouter, RouterProvider } from 'react-router';
import { Layout } from './components/Layout.tsx';
import { ToastProvider } from './components/Toast.tsx';
import './index.css';
import { IST_DEMO } from './lib/api.ts';
import { HeuteSeite } from './pages/HeuteSeite.tsx';
import { NichtGefundenSeite } from './pages/NichtGefundenSeite.tsx';

// Alle Seiten außer der Startseite werden erst geladen, wenn man sie öffnet.
const MhdSeite = lazy(() => import('./pages/MhdSeite.tsx').then((m) => ({ default: m.MhdSeite })));
const EtikettenSeite = lazy(() => import('./pages/EtikettenSeite.tsx').then((m) => ({ default: m.EtikettenSeite })));
const BestandSeite = lazy(() => import('./pages/BestandSeite.tsx').then((m) => ({ default: m.BestandSeite })));
const ArtikelDetailSeite = lazy(() =>
  import('./pages/ArtikelDetailSeite.tsx').then((m) => ({ default: m.ArtikelDetailSeite })),
);
const BestellenSeite = lazy(() => import('./pages/BestellenSeite.tsx').then((m) => ({ default: m.BestellenSeite })));
const WareneingangSeite = lazy(() =>
  import('./pages/WareneingangSeite.tsx').then((m) => ({ default: m.WareneingangSeite })),
);
const InventurSeite = lazy(() => import('./pages/InventurSeite.tsx').then((m) => ({ default: m.InventurSeite })));
const AuswertungSeite = lazy(() => import('./pages/AuswertungSeite.tsx').then((m) => ({ default: m.AuswertungSeite })));

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } });

// Die Demo liegt auf einem reinen Dateiserver. Der kennt nur index.html, deshalb steht die Seite dort hinter dem #.
const erstelleRouter = IST_DEMO ? createHashRouter : createBrowserRouter;

const router = erstelleRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <HeuteSeite /> },
      { path: 'mhd', element: <MhdSeite /> },
      { path: 'etiketten', element: <EtikettenSeite /> },
      { path: 'bestand', element: <BestandSeite /> },
      { path: 'artikel/:id', element: <ArtikelDetailSeite /> },
      { path: 'bestellen', element: <BestellenSeite /> },
      { path: 'wareneingang', element: <WareneingangSeite /> },
      { path: 'inventur', element: <InventurSeite /> },
      { path: 'auswertung', element: <AuswertungSeite /> },
      { path: '*', element: <NichtGefundenSeite /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);
