import { Link } from 'react-router';

export function NichtGefundenSeite() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-4xl font-bold">Diese Seite gibt es nicht</h1>
      <p className="mt-2 text-grau">Vielleicht ein Tippfehler in der Adresse?</p>
      <Link to="/" className="knopf-primaer mt-6">
        Zur Übersicht
      </Link>
    </div>
  );
}
