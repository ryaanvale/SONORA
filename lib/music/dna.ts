import { resolveGenre } from "./genres";
import { DIMENSIONS, TRAITS, type MusicalDNA, type TraitId } from "./types";

export type WeightedTag = { name: string; count: number };

export const clamp = (v: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));

/**
 * Calcula o DNA a partir dos gêneros catalogados, sem IA.
 * Cada gênero contribui na proporção dos votos que recebeu; os que só casam
 * parcialmente com um perfil conhecido valem metade.
 */
export function dnaFromTags(tags: WeightedTag[], o: { instruments?: string[]; country?: string | null } = {}): MusicalDNA | null {
  const instruments = o.instruments ?? [];
  // O MusicBrainz não tem um gênero "rock brasileiro"; quem diz isso é o país do artista.
  const local = (name: string) => (o.country === "BR" && resolveGenre(name)?.profile.id === "rock" ? "brazilian rock" : name);
  const hits = tags
    .filter((t) => t.count > 0)
    .map((t) => ({ tag: t, hit: resolveGenre(local(t.name)) }))
    .filter((x): x is { tag: WeightedTag; hit: NonNullable<ReturnType<typeof resolveGenre>> } => !!x.hit)
    .map((x) => ({ ...x, w: Math.sqrt(x.tag.count) * (x.hit.exact ? 1 : 0.5) }));
  if (!hits.length) return null;

  // Um gênero amplo ("rock") pesa menos quando há um específico da mesma família ("rock psicodélico").
  const broad = new Set(["rock", "pop", "electronic", "hip hop", "rap"]);
  for (const h of hits) {
    const specific = hits.some((o) => o.hit.profile.familia === h.hit.profile.familia && !broad.has(o.hit.profile.id));
    if (broad.has(h.hit.profile.id) && specific) h.w *= 0.5;
  }

  const byProfile = new Map<string, { p: (typeof hits)[number]["hit"]["profile"]; w: number }>();
  for (const h of hits) {
    const cur = byProfile.get(h.hit.profile.id);
    if (cur) cur.w += h.w;
    else byProfile.set(h.hit.profile.id, { p: h.hit.profile, w: h.w });
  }
  const ranked = [...byProfile.values()].sort((a, b) => b.w - a.w).slice(0, 6);
  const total = ranked.reduce((s, r) => s + r.w, 0);
  const share = ranked.map((r) => ({ p: r.p, w: r.w / total }));

  const vetor = DIMENSIONS.map((_, i) => Math.round(share.reduce((s, r) => s + r.w * r.p.vetor[i], 0)));

  // BPM: média geométrica dentro da mesma oitava rítmica do gênero principal (140 e 70 são o mesmo pulso).
  const ref = share[0].p.bpm[1];
  const near = (b: number) => [b / 2, b, b * 2].reduce((a, c) => (Math.abs(Math.log2(c / ref)) < Math.abs(Math.log2(a / ref)) ? c : a));
  const tipico = Math.round(Math.exp(share.reduce((s, r) => s + r.w * Math.log(near(r.p.bpm[1])), 0)));

  const tracos = Object.fromEntries(
    TRAITS.map(({ id }) => [id, topTraits(share.map((r) => ({ items: r.p.tracos[id], w: r.w })), 6)]),
  ) as Record<TraitId, string[]>;
  if (instruments.length) tracos.instrumentos = uniq([...instruments, ...tracos.instrumentos]).slice(0, 7);

  return {
    fonte: "generos",
    vetor,
    bpm: { min: Math.min(share[0].p.bpm[0], tipico), tipico, max: Math.max(share[0].p.bpm[2], tipico) },
    generos: share.map((r) => ({ nome: r.p.nome, peso: Math.round(r.w * 100) })),
    subgeneros: uniq(tags.filter((t) => t.count > 0 && !share.some((s) => s.p.id === t.name.toLowerCase())).map((t) => t.name)).slice(0, 8),
    tracos,
    contexto: null,
  };
}

function topTraits(groups: { items: string[]; w: number }[], limit: number) {
  const score = new Map<string, number>();
  for (const g of groups) g.items.forEach((item, i) => score.set(item, (score.get(item) ?? 0) + g.w / (1 + i * 0.35)));
  return [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([k]) => k);
}

const uniq = (xs: string[]) => {
  const seen = new Set<string>();
  return xs.filter((x) => !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase()));
};

export function dnaSearchText(dna: MusicalDNA, extra: string[] = []) {
  return [...dna.generos.map((g) => g.nome), ...dna.subgeneros, ...Object.values(dna.tracos).flat(), dna.contexto ?? "", ...extra].join(" ");
}
