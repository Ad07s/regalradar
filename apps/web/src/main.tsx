import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { Layout } from './components/Layout.tsx';
import { ToastProvider } from './components/Toast.tsx';
import './index.css';
import { NichtGefundenSeite } from './pages/NichtGefundenSeite.tsx';

// Seiten werden erst geladen, wenn man sie öffnet (kleineres erstes Bundle).
const HeuteSeite = lazy(() => import('./pages/HeuteSeite.tsx').then((m) => ({ default: m.HeuteSeite })));
const BestandSeite = lazy(() => import('./pages/BestandSeite.tsx').then((m) => ({ default: m.BestandSeite })));
const ArtikelDetailSeite = lazy(() =>
  import('./pages/ArtikelDetailSeite.tsx').then((m) => ({ default: m.ArtikelDetailSeite })),
);
const MhdSeite = lazy(() => import('./pages/MhdSeite.tsx').then((m) => ({ default: m.MhdSeite })));
const NachbestellenSeite = lazy(() =>
  import('./pages/NachbestellenSeite.tsx').then((m) => ({ default: m.NachbestellenSeite })),
);
const WareneingangSeite = lazy(() =>
  import('./pages/WareneingangSeite.tsx').then((m) => ({ default: m.WareneingangSeite })),
);

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: true } },
});

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <HeuteSeite /> },
      { path: 'bestand', element: <BestandSeite /> },
      { path: 'artikel/:id', element: <ArtikelDetailSeite /> },
      { path: 'mhd', element: <MhdSeite /> },
      { path: 'nachbestellen', element: <NachbestellenSeite /> },
      { path: 'wareneingang', element: <WareneingangSeite /> },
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
