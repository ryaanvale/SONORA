import { GENRES, resolveGenre } from "./genres";
import { DIMENSIONS, type MusicalDNA, type Vector } from "./types";

/** Distância média entre dois DNAs, na escala de 0 a 100 das dimensões. */
export const vectorDistance = (a: Vector, b: Vector) => Math.sqrt(a.reduce((s, v, k) => s + (v - b[k]) ** 2, 0) / DIMENSIONS.length);

/** Distância traduzida para afinidade, de 0 a 100. É a mesma régua mostrada na tela do Mix. */
export const affinityOf = (distance: number) => Math.round(Math.max(0, 100 - distance * 1.6));

export type GenreHint = { id: string; nome: string; afinidade: number };

/**
 * Gêneros para continuar a partir de um DNA: os mais parecidos que o artista ainda não
 * faz e os mais distantes, um por família, que rendem fusões de contraste.
 */
export function genreHints(dna: Pick<MusicalDNA, "vetor" | "generos" | "subgeneros">, n = 4): { proximos: GenreHint[]; contrastes: GenreHint[] } {
  const own = new Set([...dna.generos.map((g) => g.nome), ...dna.subgeneros].flatMap((x) => { const hit = resolveGenre(x); return hit?.exact ? [hit.profile.id] : []; }));
  const all = GENRES.filter((g) => !own.has(g.id))
    .map((g) => ({ g, d: vectorDistance(dna.vetor, g.vetor) }))
    .sort((x, y) => x.d - y.d);
  const hint = ({ g, d }: (typeof all)[number]): GenreHint => ({ id: g.id, nome: g.nome, afinidade: affinityOf(d) });
  const near = all.slice(0, n);
  const families = new Set<string>();
  const far = [...all].reverse().filter((x) => !near.includes(x) && !families.has(x.g.familia) && families.add(x.g.familia)).slice(0, n);
  return { proximos: near.map(hint), contrastes: far.map(hint) };
}
