import { dnaFromTags } from "./music/dna";
import { fuse } from "./music/fusion";

type Side = { nome: string; busca?: string; pais: string; genero: string };
const side = (nome: string, pais: string, genero: string, busca?: string): Side => ({ nome, pais, genero, busca });

/**
 * Sugestões editoriais. O país desempata homônimos na busca e o gênero, o principal de
 * cada um no MusicBrainz, serve só para a prévia: ao abrir a combinação, a SONORA
 * procura os dois artistas no catálogo e refaz a conta com o DNA completo.
 */
const PAIRS: [Side, Side][] = [
  [side("Raul Seixas", "BR", "brazilian rock"), side("Orochi", "BR", "trap")],
  [side("Cartola", "BR", "samba"), side("Kendrick Lamar", "US", "conscious hip hop")],
  [side("Tim Maia", "BR", "soul"), side("Matuê", "BR", "trap")],
  [side("Nirvana", "US", "grunge"), side("The Weeknd", "CA", "contemporary r&b")],
  [side("Bob Marley", "JM", "reggae"), side("Charlie Brown Jr.", "BR", "alternative rock")],
  [side("Legião Urbana", "BR", "post-punk"), side("Djavan", "BR", "mpb")],
  [side("Mozart", "AT", "classical", "Wolfgang Amadeus Mozart"), side("Eminem", "US", "hip hop")],
  [side("Michael Jackson", "US", "pop"), side("Freddie Mercury", "GB", "rock")],
];

export const IDEAS = PAIRS.map((par) => {
  const dnas = par.map((p) => dnaFromTags([{ name: p.genero, count: 1 }])!);
  const f = fuse(par.map((p, i) => ({ mbid: p.nome, name: p.nome, weight: 50, dna: dnas[i] })));
  return {
    nomes: par.map((p) => p.nome),
    href: `/mix?${new URLSearchParams({ com: par.map((p) => p.busca ?? p.nome).join("|"), de: par.map((p) => p.pais).join("|") })}`,
    identidade: f.identidade,
    bpm: f.bpm,
    vetores: dnas.map((d) => d.vetor),
    fusao: f.vetor,
  };
});
