import { DIMENSIONS, TRAITS, type MixArtist, type TraitId, type Vector } from "./types";

/** Para ampliar o limite, mude este número e acrescente cores em COLORS (wave.ts). */
export const MAX_ARTISTS = 5;
export const MIN_ARTISTS = 2;

export type GenreMode = "auto" | "primeiro" | "segundo" | "equilibrado" | "personalizado";
export type RhythmMode = "livre" | "lento" | "moderado" | "acelerado";

export type FusedTrait = { texto: string; forca: number; de: number[] };
export type Bridge = { traco: TraitId; a: { artista: number; texto: string }; b: { artista: number; texto: string } };

export type Fusion = {
  vetor: Vector;
  identidade: string;
  generos: { nome: string; peso: number; de: number[] }[];
  bpm: number;
  pulsos: { artista: number; tipico: number; leitura: "igual" | "meio-tempo" | "dobrado"; desvio: number }[];
  afinidade: number;
  tracos: Record<TraitId, FusedTrait[]>;
  pontes: Bridge[];
  comuns: { traco: TraitId; texto: string }[];
  tensoes: { dimensao: string; diferenca: number; alto: number; baixo: number }[];
};

/** Muda o peso de um artista e redistribui o resto na proporção atual. A soma é sempre 100. */
export function rebalance(weights: number[], index: number, value: number): number[] {
  if (weights.length === 1) return [100];
  const min = 5;
  const v = Math.round(Math.min(100 - min * (weights.length - 1), Math.max(min, value)));
  const others = weights.map((w, i) => (i === index ? 0 : Math.max(w, 0.01)));
  const sum = others.reduce((a, b) => a + b, 0);
  const spare = 100 - v - min * (weights.length - 1);
  const raw = others.map((w, i) => {
    if (i === index) return v;
    const above = others.reduce((s, o, j) => (j === index ? s : s + Math.max(o - min, 0)), 0);
    return min + (above > 0 ? (Math.max(w - min, 0) / above) * spare : (w / sum) * spare);
  });
  return toHundred(raw);
}

export const equalWeights = (n: number) => toHundred(Array.from({ length: n }, () => 100 / n));

/** Arredonda para inteiros mantendo a soma em 100 (método dos maiores restos). */
export function toHundred(raw: number[]): number[] {
  const sum = raw.reduce((a, b) => a + b, 0) || 1;
  const scaled = raw.map((r) => (r / sum) * 100);
  const floors = scaled.map((r) => Math.floor(r + 1e-9));
  let rest = 100 - floors.reduce((a, b) => a + b, 0);
  const order = scaled.map((r, i) => ({ i, f: r - floors[i] })).sort((a, b) => b.f - a.f);
  for (const o of order) if (rest-- > 0) floors[o.i]++;
  return floors;
}

const RANGES: Record<RhythmMode, [number, number]> = { livre: [62, 178], lento: [56, 84], moderado: [85, 119], acelerado: [120, 178] };

/**
 * Encontra o andamento em que os artistas convivem. A distância é medida em
 * oitavas rítmicas: 70 e 140 BPM são o mesmo pulso sentido em metade ou dobro,
 * por isso um rock a 126 e um trap a 140 não viram simplesmente a média. Quando
 * duas leituras quase empatam (86 ou 171, por exemplo), vence a mais perto de 100.
 */
export function fuseBpm(items: { tipico: number; weight: number }[], mode: RhythmMode = "livre") {
  const [lo, hi] = RANGES[mode];
  const cost = (b: number) => items.reduce((sum, it) => {
    const options = [0, -1, 1].map((o) => Math.log2(b / it.tipico) - o).map((d, i) => d * d + (i ? 0.02 : 0));
    return sum + (it.weight / 100) * Math.min(...options);
  }, 0);
  const lowest = (from: number, to: number) => {
    let best = 0;
    for (let b = Math.max(lo, Math.ceil(from)); b <= Math.min(hi, to); b++) if (!best || cost(b) < cost(best) - 1e-9) best = b;
    return best;
  };
  const best = lowest(lo, hi);
  const far = (b: number) => Math.abs(Math.log2(b / 100));
  // a mesma pulsação uma oitava abaixo ou acima, se servir quase tão bem e for mais natural de sentir
  const twin = [best / 2, best * 2].map((b) => lowest(b * 0.9, b * 1.1)).find((b) => b && cost(b) - cost(best) < 0.01 && far(b) < far(best));
  return twin ?? best;
}

function reading(bpm: number, tipico: number) {
  const opts = [
    { leitura: "igual" as const, eq: tipico },
    { leitura: "meio-tempo" as const, eq: tipico * 2 },
    { leitura: "dobrado" as const, eq: tipico / 2 },
  ];
  const best = opts.reduce((a, b) => (Math.abs(Math.log2(bpm / b.eq)) + 0.02 < Math.abs(Math.log2(bpm / a.eq)) ? b : a));
  return { leitura: best.leitura, desvio: Math.round((bpm / best.eq - 1) * 100) };
}

export function fuse(artists: MixArtist[], opts: { genero?: GenreMode; generoPersonalizado?: string; ritmo?: RhythmMode } = {}): Fusion {
  const total = artists.reduce((s, a) => s + a.weight, 0) || 1;
  const w = artists.map((a) => a.weight / total);

  const vetor = DIMENSIONS.map((_, i) => Math.round(artists.reduce((s, a, k) => s + w[k] * a.dna.vetor[i], 0)));

  // Afinidade: distância média entre pares, ponderada pelo peso de cada par.
  let dist = 0;
  let pairs = 0;
  for (let i = 0; i < artists.length; i++)
    for (let j = i + 1; j < artists.length; j++) {
      const pw = w[i] * w[j];
      const d = Math.sqrt(artists[i].dna.vetor.reduce((s, v, k) => s + (v - artists[j].dna.vetor[k]) ** 2, 0) / DIMENSIONS.length);
      dist += pw * d;
      pairs += pw;
    }
  const afinidade = Math.round(Math.max(0, 100 - (pairs ? dist / pairs : 0) * 1.6));

  // Gêneros: o modo escolhido muda só quem nomeia a fusão, nunca os pesos dos controles.
  const gw = w.map((x, i) => {
    if (opts.genero === "primeiro") return i === 0 ? x + 1 : x;
    if (opts.genero === "segundo") return i === 1 ? x + 1 : x;
    if (opts.genero === "equilibrado") return 1 / w.length;
    return x;
  });
  const gsum = gw.reduce((a, b) => a + b, 0);
  const gm = new Map<string, { peso: number; de: Set<number> }>();
  artists.forEach((a, i) =>
    a.dna.generos.forEach((g) => {
      const cur = gm.get(g.nome) ?? { peso: 0, de: new Set<number>() };
      cur.peso += (gw[i] / gsum) * g.peso;
      cur.de.add(i);
      gm.set(g.nome, cur);
    }),
  );
  const generos = [...gm.entries()].map(([nome, v]) => ({ nome, peso: Math.round(v.peso), de: [...v.de] })).sort((a, b) => b.peso - a.peso).slice(0, 6);

  const tracos = Object.fromEntries(TRAITS.map(({ id }) => [id, fuseTrait(artists, w, id)])) as Fusion["tracos"];

  const comuns = TRAITS.flatMap(({ id }) => tracos[id].filter((t) => t.de.length > 1).map((t) => ({ traco: id, texto: t.texto })));

  // Pontes: o traço mais forte e exclusivo de cada lado, colocado frente a frente.
  const order = w.map((x, i) => ({ x, i })).sort((a, b) => b.x - a.x || a.i - b.i);
  const pontes: Bridge[] = [];
  if (order.length > 1)
    for (const id of ["instrumentos", "ritmo", "composicao", "tematicas", "atmosfera"] as TraitId[]) {
      const main = order[0].i;
      const other = order[1 + (pontes.length % (order.length - 1))].i;
      const only = (x: number, y: number) => artists[x].dna.tracos[id].find((t) => !artists[y].dna.tracos[id].some((o) => o.toLowerCase() === t.toLowerCase()));
      const a = only(main, other);
      const b = only(other, main);
      if (a && b) pontes.push({ traco: id, a: { artista: main, texto: a }, b: { artista: other, texto: b } });
    }

  const tensoes = DIMENSIONS.map((d, i) => {
    const vals = artists.map((a) => a.dna.vetor[i]);
    const hi = Math.max(...vals);
    const lo = Math.min(...vals);
    return { dimensao: d.nome, diferenca: hi - lo, alto: vals.indexOf(hi), baixo: vals.indexOf(lo) };
  }).filter((t) => t.diferenca >= 28).sort((a, b) => b.diferenca - a.diferenca).slice(0, 3);

  const bpm = fuseBpm(artists.map((a) => ({ tipico: a.dna.bpm.tipico, weight: (a.weight / total) * 100 })), opts.ritmo);

  return {
    vetor,
    identidade: nameIdentity(artists, gw, generos, opts),
    generos,
    bpm,
    pulsos: artists.map((a, i) => ({ artista: i, tipico: a.dna.bpm.tipico, ...reading(bpm, a.dna.bpm.tipico) })),
    afinidade,
    tracos,
    pontes,
    comuns: comuns.slice(0, 6),
    tensoes,
  };
}

function fuseTrait(artists: MixArtist[], w: number[], id: TraitId): FusedTrait[] {
  const m = new Map<string, FusedTrait>();
  artists.forEach((a, i) =>
    a.dna.tracos[id].forEach((texto, rank) => {
      const k = texto.toLowerCase();
      const cur = m.get(k) ?? { texto, forca: 0, de: [] };
      cur.forca += w[i] / (1 + rank * 0.35);
      cur.de.push(i);
      m.set(k, cur);
    }),
  );
  const all = [...m.values()].sort((x, y) => y.forca - x.forca);
  // Nenhum artista selecionado desaparece da fusão: o melhor traço de cada um entra
  // primeiro e o restante das vagas vai para os mais fortes.
  const chosen = new Set<FusedTrait>();
  artists.forEach((_, i) => {
    const own = all.find((t) => t.de.includes(i));
    if (own) chosen.add(own);
  });
  for (const t of all) if (chosen.size < 7) chosen.add(t);
  return [...chosen].sort((x, y) => y.forca - x.forca);
}

function nameIdentity(artists: MixArtist[], gw: number[], generos: { nome: string }[], opts: { genero?: GenreMode; generoPersonalizado?: string }) {
  if (opts.genero === "personalizado" && opts.generoPersonalizado?.trim()) return opts.generoPersonalizado.trim();
  const names: string[] = [];
  for (const { i } of gw.map((x, i) => ({ x, i })).sort((a, b) => b.x - a.x || a.i - b.i)) {
    const own = artists[i].dna.generos.find((g) => !names.includes(g.nome));
    if (own) names.push(own.nome);
    if (names.length === 3) break;
  }
  const list = names.length ? names : generos.map((g) => g.nome);
  if (list.length <= 1) return list[0] ?? "Fusão sem gênero dominante";
  const lower = (s: string) => (/^[A-Z&]{2,}/.test(s) || s === "R&B" || s === "MPB" ? s : s.charAt(0).toLowerCase() + s.slice(1));
  return `${list[0]} com ${list.slice(1).map(lower).join(" e ")}`;
}
