// Das Regaletikett: weiß für normale, gelb für reduzierte Ware. Mit echtem, scannbarem Barcode.
import { ean13Muster } from '../lib/barcode.ts';
import { datum, euro } from '../lib/format.ts';

export function Barcode({ ean }: { ean: string }) {
  const muster = ean13Muster(ean);
  if (!muster) return <span className="text-xs tabular-nums">{ean}</span>;
  // Zusammenhängende Striche als ein Rechteck zeichnen
  const pfad = [...muster.matchAll(/1+/g)].map((m) => `M${m.index} 0h${m[0].length}v40h-${m[0].length}z`).join('');
  return (
    <span className="inline-block text-center">
      <svg
        viewBox="-9 0 113 40"
        className="h-9 w-32"
        role="img"
        aria-label={`Barcode ${ean}`}
        preserveAspectRatio="none"
      >
        <path d={pfad} fill="currentColor" shapeRendering="crispEdges" />
      </svg>
      <span className="mt-1 block text-[0.65rem] leading-none tracking-[0.18em] tabular-nums">{ean}</span>
    </span>
  );
}

/** Preis wie auf dem Preisschild: große Euro, hochgestellte Cent. */
export function Preis({ cent, className = '' }: { cent: number; className?: string }) {
  const [ganze, rest] = (cent / 100).toFixed(2).split('.');
  return (
    <span className={`inline-flex items-start leading-[0.8] tabular-nums schmal-extra ${className}`}>
      <span className="sr-only">{euro(cent)}</span>
      <span aria-hidden>{ganze}</span>
      <span aria-hidden className="ml-[0.06em] text-[0.55em]">
        {rest}
      </span>
    </span>
  );
}

export function Etikett({
  name,
  ean,
  preisCent,
  reduziert,
}: {
  name: string;
  ean: string;
  preisCent: number;
  reduziert?: { prozent: number; preisCent: number; mhd: string };
}) {
  return (
    // Ein Etikett ist Papier: Es bleibt auch im Dunkelmodus hell.
    <div
      className={`flex w-72 flex-col justify-between gap-3 rounded-md px-4 py-3 text-[#24132d] shadow-schild print:border print:border-black/30 print:shadow-none ${reduziert ? 'bg-etikett' : 'bg-white'}`}
      style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="text-lg leading-tight text-balance schmal">{name}</div>
        {reduziert && (
          <div className="shrink-0 rounded-sm bg-[#24132d] px-1.5 py-1 text-lg leading-none text-etikett schmal">
            −{reduziert.prozent} %
          </div>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="text-xs leading-snug">
          <Barcode ean={ean} />
        </div>
        <div className="text-right">
          {reduziert && <div className="mb-1.5 text-sm line-through">{euro(preisCent)}</div>}
          <Preis cent={reduziert?.preisCent ?? preisCent} className="text-6xl" />
        </div>
      </div>
      {reduziert && <div className="text-xs font-semibold">Mindestens haltbar bis {datum(reduziert.mhd, true)}</div>}
    </div>
  );
}
