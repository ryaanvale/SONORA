import { genreLabel, PT_ALIASES, resolveGenre } from "@/lib/music/genres";
import { LOCAL_ARTISTS, type LocalArtist } from "./artists";
import { eraRange, strip, type SearchFilters } from "./query";
import type { Artist, ArtistCard } from "./types";

/**
 * Catálogo local: poucos artistas com identificador conferido. Serve para reconhecer
 * apelidos, abrir as combinações sugeridas sem esperar a fila e manter o básico
 * funcionando quando o MusicBrainz está fora. Nunca substitui a busca aberta.
 */
type Known = LocalArtist & { musicbrainzId: string };
const KNOWN = LOCAL_ARTISTS.filter((a): a is Known => !!a.musicbrainzId);

const fold = (s: string) => strip(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const names = (a: LocalArtist) => [a.name, ...a.aliases].map(fold);
const label = (g: string) => genreLabel(PT_ALIASES[g] ?? g);
const TYPES = { person: "Person", group: "Group" } as const;

export const localCard = (a: Known): ArtistCard => ({
  mbid: a.musicbrainzId, name: a.name, disambiguation: null, type: TYPES[a.type], country: a.country, area: null,
  begin: a.begin, end: a.end, tags: a.genres.slice(0, 3).map(label), imageUrl: null,
});

function passes(a: Known, f: Pick<SearchFilters, "genero" | "pais" | "decada" | "tipo">) {
  if (f.pais && a.country !== f.pais) return false;
  if (f.tipo && a.type !== f.tipo) return false;
  if (f.genero) {
    const wanted = resolveGenre(f.genero)?.profile.id;
    if (!wanted || !a.genres.some((g) => resolveGenre(g)?.profile.id === wanted)) return false;
  }
  const era = f.decada ? eraRange(f.decada)?.[a.type] : null;
  if (era) {
    const begin = Number(a.begin?.slice(0, 4));
    if (!begin || begin < era[0] || begin > era[1]) return false;
  }
  return true;
}

/** Procura por nome ou apelido, do começo de qualquer palavra. "exato" quando a grafia inteira bate. */
export function searchLocal(f: Pick<SearchFilters, "q" | "genero" | "pais" | "decada" | "tipo">): { card: ArtistCard; exato: boolean }[] {
  const q = fold(f.q);
  if (f.q.trim() && q.length < 3) return [];
  return KNOWN.filter((a) => passes(a, f))
    .filter((a) => !q || names(a).some((n) => ` ${n}`.includes(` ${q}`)))
    .map((a) => ({ card: localCard(a), exato: !!q && names(a).includes(q) }))
    .sort((x, y) => Number(y.exato) - Number(x.exato));
}

export const localByMbid = (mbid: string) => KNOWN.find((a) => a.musicbrainzId === mbid) ?? null;
export const localById = (id: string) => KNOWN.find((a) => a.id === id) ?? null;

const year = (d: string | null) => (d ? Number(d.slice(0, 4)) : null);

/** Perfil mínimo para quando nenhuma fonte responde. A página avisa o que ficou de fora. */
export function localProfile(a: Known): Artist {
  return {
    ...localCard(a),
    sortName: null, ended: !!a.end,
    activeFrom: a.type === "group" ? year(a.begin) : null, activeTo: a.type === "group" ? year(a.end) : null,
    bio: null, bioUrl: null, bioLang: null, imageCredit: null, imageLicense: null, imageSourceUrl: null,
    instruments: [], influences: [], links: [],
    // A lista vem do mais ao menos característico; o peso segue a ordem.
    weightedTags: a.genres.map((name, i) => ({ name, count: a.genres.length - i })),
    albums: [], albumTotal: 0, tracks: [], relations: [],
    missing: ["MusicBrainz"],
  };
}
