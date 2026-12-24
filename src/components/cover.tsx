import type { Cover } from "@/lib/music/song";
import type { Vector } from "@/lib/music/types";
import { wave, wavePath } from "@/lib/music/wave";

export const PALETTES: { nome: string; fundo: string; tons: [string, string, string] }[] = [
  { nome: "Ultravioleta", fundo: "#1a0b3d", tons: ["#8a5bff", "#cdbbff", "#f27bd8"] },
  { nome: "Prata", fundo: "#d9d5e6", tons: ["#1a0b3d", "#6b3df0", "#8b86a0"] },
  { nome: "Lilás", fundo: "#cdbbff", tons: ["#3a1490", "#000000", "#ffffff"] },
  { nome: "Orquídea", fundo: "#5c0f4c", tons: ["#ffb3ec", "#f27bd8", "#ffd9c7"] },
  { nome: "Índigo", fundo: "#0d1a4f", tons: ["#6e9bff", "#dfe8ff", "#9a6bff"] },
  { nome: "Noite", fundo: "#000000", tons: ["#f0eef5", "#8a5bff", "#6d6780"] },
];
export const SHAPES: { id: Cover["forma"]; nome: string }[] = [
  { id: "ondas", nome: "Ondas" },
  { id: "sulcos", nome: "Sulcos" },
  { id: "espectro", nome: "Espectro" },
  { id: "interferencia", nome: "Interferência" },
];

const mixOf = (artists: { weight: number; vector: Vector }[]) => Array.from({ length: 10 }, (_, i) => artists.reduce((s, a) => s + (a.weight / 100) * (a.vector[i] ?? 50), 0));

/** Capa desenhada a partir do DNA da fusão: cada música tem a sua. */
export function CoverArt({ cover, artists, className, title }: { cover: Cover; artists: { weight: number; vector: Vector }[]; className?: string; title?: string }) {
  const p = PALETTES[cover.paleta] ?? PALETTES[0];
  const f = mixOf(artists);
  const s = (cover.semente % 997) / 60;
  const [c0, c1, c2] = p.tons;
  let art: React.ReactNode;
  if (cover.forma === "ondas") {
    art = (
      <g transform="rotate(-28 200 200)">
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} transform={`translate(-80 ${i * 62 - 130})`} d={wavePath(f, 560, 170, { phase: s + i * 0.42, taper: false, amp: 0.4, samples: 120 })} fill="none" stroke={[c0, c1, c0, c2][i % 4]} strokeWidth={[34, 12, 20, 8][i % 4]} strokeLinejoin="round" />
        ))}
      </g>
    );
  } else if (cover.forma === "sulcos") {
    const w = wave(f, 181, s);
    const env = (i: number) => Math.sin((Math.PI * i) / 180) ** 0.5;
    art = Array.from({ length: 13 }, (_, k) => {
      const base = 26 + k * 17;
      const d = Array.from({ length: 181 }, (_, i) => {
        const a = (i / 180) * Math.PI * 2 + s;
        const r = base + w[i] * env(i) * (6 + k * 2.100);
        return `${i ? "L" : "M"}${(200 + Math.cos(a) * r).toFixed(1)} ${(200 + Math.sin(a) * r).toFixed(1)}`;
      }).join("");
      return <path key={k} d={`${d}Z`} fill="none" stroke={k % 5 === 1 ? c1 : k % 7 === 4 ? c2 : c0} strokeWidth={k % 5 === 1 ? 5 : 2.500} />;
    });
  } else if (cover.forma === "espectro") {
    const w = wave(f, 25, s);
    art = w.map((y, i) => {
      const h = 40 + Math.abs(y) * 330;
      return <rect key={i} x={i * 16 + 2} y={200 - h / 2} width={11} height={h} fill={i % 7 === 3 ? c1 : i % 11 === 6 ? c2 : c0} />;
    });
  } else {
    art = artists.flatMap((a, k) =>
      Array.from({ length: 13 }, (_, i) => (
        <circle key={`${k}-${i}`} cx={200 + Math.cos(s + (k / artists.length) * Math.PI * 2) * 74} cy={200 + Math.sin(s + (k / artists.length) * Math.PI * 2) * 74} r={10 + i * (12 + a.weight / 14)} fill="none" stroke={p.tons[k % 3]} strokeWidth={2 + a.weight / 22} opacity={0.9} />
      )),
    );
  }
  return (
    <svg viewBox="0 0 400 400" className={className} role="img" aria-label={title ? `Capa de ${title}` : "Capa"} preserveAspectRatio="xMidYMid slice">
      <rect width="400" height="400" fill={p.fundo} />
      {art}
    </svg>
  );
}
