// Säulendiagramm ohne Bibliothek: HTML und CSS reichen dafür und sparen rund 400 kB JavaScript.
interface Balken {
  schluessel: string;
  /** Beschriftung auf der Achse */
  name: string;
  /** ausführlicher Name in der Einblendung */
  titel: string;
  wert: number;
}

/** Runde Achsenwerte (1, 2, 2,5 oder 5 × Zehnerpotenz), sodass der größte Wert hineinpasst. */
export function achsenwerte(max: number, schritte = 4): number[] {
  if (max <= 0) return [0, 1];
  const roh = max / schritte;
  const potenz = 10 ** Math.floor(Math.log10(roh));
  const schritt = [1, 2, 2.5, 5, 10].map((f) => f * potenz).find((s) => s >= roh)!;
  return Array.from({ length: Math.ceil(max / schritt) + 1 }, (_, i) => i * schritt);
}

export function Balkendiagramm({
  daten,
  format,
  achsenformat = format,
  beschreibung,
}: {
  daten: Balken[];
  format: (wert: number) => string;
  achsenformat?: (wert: number) => string;
  beschreibung: string;
}) {
  const achse = achsenwerte(Math.max(...daten.map((d) => d.wert)));
  const max = achse.at(-1)!;
  const jedeWievielte = Math.ceil(daten.length / 7);

  return (
    <figure className="relative">
      <figcaption className="sr-only">{beschreibung}</figcaption>
      <div className="flex gap-3" aria-hidden>
        <div className="relative w-14 shrink-0 text-right text-xs text-grau tabular-nums">
          {achse.map((w) => (
            <span key={w} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(w / max) * 100}%` }}>
              {achsenformat(w)}
            </span>
          ))}
        </div>
        <div className="relative h-52 flex-1">
          {achse.map((w) => (
            <div
              key={w}
              className="absolute inset-x-0 border-t border-linie"
              style={{ bottom: `${(w / max) * 100}%` }}
            />
          ))}
          <div className="absolute inset-0 flex">
            {daten.map((d, i) => (
              <div key={d.schluessel} className="group relative flex h-full flex-1 items-end justify-center px-px">
                <div
                  className="w-full max-w-6 rounded-t bg-reihe-1 group-hover:bg-akzent"
                  style={{ height: `${(Math.max(0, d.wert) / max) * 100}%` }}
                />
                <div
                  className={`pointer-events-none absolute z-10 hidden rounded-md bg-[#24132d] px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg group-hover:block ${i > daten.length / 2 ? 'right-1/2' : 'left-1/2'}`}
                  style={{ bottom: `calc(${(Math.max(0, d.wert) / max) * 100}% + 6px)` }}
                >
                  <strong className="block text-sm">{format(d.wert)}</strong>
                  {d.titel}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-2 ml-17 flex text-xs text-grau tabular-nums" aria-hidden>
        {daten.map((d, i) => (
          <span key={d.schluessel} className="flex flex-1 justify-center">
            {i % jedeWievielte === 0 && (
              <span className="w-0 text-center">
                <span className="inline-block -translate-x-1/2 whitespace-nowrap">{d.name}</span>
              </span>
            )}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{beschreibung}</caption>
        <tbody>
          {daten.map((d) => (
            <tr key={d.schluessel}>
              <th scope="row">{d.titel}</th>
              <td>{format(d.wert)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
