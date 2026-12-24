import { DIMENSIONS, type Vector } from "@/lib/music/types";
import { COLORS } from "@/lib/music/wave";

/** Cada linha é uma dimensão; pontos são os artistas, a barra clara é a fusão. */
export function DimensionChart({ series, fused }: { series: { name: string; vector: Vector }[]; fused?: Vector }) {
  return (
    <figure>
      {fused && (
        <figcaption className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {series.map((s, i) => <span key={i} className="flex items-center gap-2"><i className="size-2.5 rounded-full" style={{ background: COLORS[i] }} />{s.name}</span>)}
          <span className="flex items-center gap-2"><i className="h-3.5 w-1 rounded-sm bg-prata" />Fusão</span>
        </figcaption>
      )}
      <dl className="space-y-3">
        {DIMENSIONS.map((d, i) => {
          const vals = series.map((s) => s.vector[i]);
          const lo = Math.min(...vals);
          const hi = Math.max(...vals);
          return (
            <div key={d.id} className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-4 sm:grid-cols-[9.5rem_minmax(0,1fr)]">
              <dt className="text-sm">{d.nome}</dt>
              <dd>
                <div className="relative h-4" role="img" aria-label={[...series.map((s) => `${s.name}: ${s.vector[i]}`), fused && `Fusão: ${fused[i]}`].filter(Boolean).join(", ")}>
                  <span className="absolute inset-x-0 top-1/2 h-px bg-linha" />
                  <span className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-borda" style={series.length > 1 ? { left: `${lo}%`, width: `${hi - lo}%` } : { left: 0, width: `${hi}%`, background: COLORS[0] }} />
                  {vals.map((v, k) => <span key={k} title={`${series[k].name}: ${v}`} className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-preto" style={{ left: `${v}%`, background: COLORS[k] }} />)}
                  {fused && <span title={`Fusão: ${fused[i]}`} className="absolute top-0 h-4 w-1 -translate-x-1/2 rounded-sm bg-prata transition-[left] duration-150" style={{ left: `${fused[i]}%` }} />}
                </div>
                <div className="flex justify-between text-xs text-cinza" aria-hidden><span>{d.min}</span><span>{d.max}</span></div>
              </dd>
            </div>
          );
        })}
      </dl>
    </figure>
  );
}
