// Druckansicht: gelbe Etiketten für alle reduzierten Chargen.
import { ArrowLeft, Printer } from 'lucide-react';
import { Link } from 'react-router';
import { Etikett } from '../components/Etikett.tsx';
import { Abschnitt, Fehlerhinweis, Laden, Leer, Seitenkopf } from '../components/ui.tsx';
import { useMhdListe } from '../lib/queries.ts';

export function EtikettenSeite() {
  const { data, isPending, error } = useMhdListe();
  if (isPending) return <Laden />;
  if (error) return <Fehlerhinweis fehler={error} />;
  const reduziert = data.filter((m) => m.rabattProzent > 0 && m.restTage >= 0);

  return (
    <>
      <div className="nicht-drucken">
        <Link to="/mhd" className="textknopf mb-4">
          <ArrowLeft className="size-4" aria-hidden /> MHD-Monitor
        </Link>
        <Seitenkopf
          titel="Etiketten"
          text="Ein Etikett je reduzierter Charge. Der Barcode ist echt und lässt sich scannen."
          aktionen={
            reduziert.length > 0 && (
              <button type="button" className="knopf-primaer" onClick={() => window.print()}>
                <Printer className="size-4" aria-hidden /> Drucken
              </button>
            )
          }
        />
      </div>
      {reduziert.length === 0 ? (
        <Abschnitt>
          <Leer>
            Zurzeit ist keine Ware reduziert. Setze im MHD-Monitor einen Rabatt, dann erscheint hier das Etikett.
          </Leer>
        </Abschnitt>
      ) : (
        <ul className="flex flex-wrap gap-4">
          {reduziert.map((m) => (
            <li key={m.chargeId} className="break-inside-avoid">
              <Etikett
                name={m.artikelName}
                ean={m.ean}
                preisCent={m.verkaufspreisCent}
                reduziert={{ prozent: m.rabattProzent, preisCent: m.preisNachRabattCent, mhd: m.mhd }}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
