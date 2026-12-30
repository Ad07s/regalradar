import { Link } from 'react-router';
import { Seitenkopf } from '../components/ui.tsx';

export function NichtGefundenSeite() {
  return (
    <>
      <Seitenkopf titel="Diese Seite gibt es nicht" text="Vielleicht hat sich die Adresse geändert." />
      <Link to="/" className="knopf-primaer">
        Zur Startseite
      </Link>
    </>
  );
}
