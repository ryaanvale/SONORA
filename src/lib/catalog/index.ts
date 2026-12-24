import "server-only";
import { hasAdmin } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { affinityOf, vectorDistance } from "@/lib/music/affinity";
import { dnaFromTags, dnaSearchText } from "@/lib/music/dna";
import { FAMILIES, genreLabel, resolveGenre } from "@/lib/music/genres";
import { isFinalDna, type MusicalDNA } from "@/lib/music/types";
import { adminClient } from "@/lib/supabase/server";
import { countryName } from "./countries";
import { cached, musicbrainz, NotFound } from "./http";
import { localById, localByMbid, localCard, localProfile, searchLocal } from "./local";
import { eraLabel, escapeLucene, filterClauses, fuzzyClause, genreClause, interpret, nameClause, type SearchFilters } from "./query";
import { commonsPhoto, photosByMbid, similarArtists, sitewideArtists, topTracks, wikidataFacts, wikipediaIntro } from "./sources";
import { noteFor } from "./note";
import type { Artist, ArtistCard, SearchResult } from "./types";

const DAY = 86400;
export const PAGE_SIZE = 24;
const FRESH_MS = 21 * DAY * 1000;

type MbTag = { name: string; count: number };
type MbArtist = {
  id: string; name: string; "sort-name"?: string; disambiguation?: string; type?: string; country?: string; score?: number;
  area?: { name?: string } | null; "life-span"?: { begin?: string | null; end?: string | null; ended?: boolean | null };
  tags?: MbTag[]; genres?: MbTag[];
  relations?: { type: string; "target-type"?: string; direction?: string; url?: { resource: string }; artist?: { id: string; name: string } }[];
};

const toCard = (a: MbArtist, image: string | null = null): ArtistCard => ({
  mbid: a.id, name: a.name, disambiguation: a.disambiguation || null, type: a.type ?? null, country: a.country ?? null, area: a.area?.name ?? null,
  begin: a["life-span"]?.begin ?? null, end: a["life-span"]?.end ?? null,
  tags: (a.tags ?? []).filter((t) => t.count > 0 && resolveGenre(t.name)).sort((x, y) => y.count - x.count).slice(0, 3).map((t) => genreLabel(t.name)),
  imageUrl: image,
});

// Fotos já conhecidas, por artista. Assim uma busca nova só pergunta pelos que faltam.
const photoMemory = new Map<string, { url: string | null; until: number }>();
let photosPausedUntil = 0;

async function withPhotos<T extends ArtistCard>(cards: T[]): Promise<T[]> {
  const now = Date.now();
  const need = [...new Set(cards.map((c) => c.mbid))].filter((id) => !((photoMemory.get(id)?.until ?? 0) > now)).sort();
  if (need.length && now >= photosPausedUntil) {
    try {
      const photos = await cached(`fotos:${need.join(",")}`, 7 * DAY, () => photosByMbid(need));
      if (photoMemory.size > 5000) photoMemory.clear();
      for (const id of need) photoMemory.set(id, { url: photos[id] ?? null, until: now + DAY * 1000 });
    } catch (e) {
      // Sem foto, o card mostra a onda do artista. A pausa evita que cada busca espere de novo pela fonte fora do ar.
      photosPausedUntil = Date.now() + 30_000;
      console.error("[sonora] fotos:", (e as Error).message);
    }
  }
  return cards.map((c) => ({ ...c, imageUrl: photoMemory.get(c.mbid)?.url ?? c.imageUrl }));
}

// ───────────── Busca ─────────────

const votesOf = (a: MbArtist) => (a.tags ?? []).reduce((s, t) => s + Math.max(0, t.count), 0);
/** A nota do MusicBrainz mede só o texto; os votos da comunidade desempatam notas próximas. */
const relevance = (score: number, votes: number) => score + Math.min(12, 3 * Math.log2(1 + votes));

type Found = ArtistCard & { score: number; votes: number };

async function mbSearch(query: string, page: number, size = PAGE_SIZE) {
  return cached(`busca:${size}:${page}:${query}`, DAY, async () => {
    const r = await musicbrainz<{ count: number; artists?: MbArtist[] }>("artist", { query, limit: size, offset: (page - 1) * size });
    const artists: Found[] = (r.artists ?? [])
      .map((a) => ({ ...toCard(a), score: Number(a.score ?? 0), votes: votesOf(a) }))
      .sort((x, y) => relevance(y.score, y.votes) - relevance(x.score, x.votes));
    return { total: r.count, artists };
  }, { stale: true });
}

const cardOnly = ({ score: _s, votes: _v, ...card }: Found): ArtistCard => card;
const MAX_PAGE = 40;
const NOTHING: SearchResult = { artists: [], total: 0, pagina: 1, porTracos: [], leitura: null, sugestao: null, aproximada: false, parcial: false };

export async function searchArtists(f: SearchFilters): Promise<SearchResult> {
  const q = f.q.trim().replace(/\s+/g, " ");
  const page = Math.min(Math.max(1, Math.floor(f.pagina) || 1), MAX_PAGE);
  try {
    return await searchCatalog({ ...f, q }, page);
  } catch (e) {
    // MusicBrainz fora do ar: o catálogo local responde o que souber, e a tela avisa.
    const local = page === 1 && e instanceof AppError ? offlineSearch({ ...f, q }) : [];
    if (!local.length) throw e;
    return { ...NOTHING, artists: await withPhotos(local), total: local.length, parcial: true };
  }
}

function offlineSearch(f: SearchFilters) {
  const byName = searchLocal(f).map((x) => x.card);
  if (byName.length || !f.q) return byName;
  const read = interpret(f.q);
  if (read.resto || !(read.genero || read.pais || read.decada)) return [];
  return searchLocal({ q: "", tipo: f.tipo, genero: f.genero || read.genero || "", pais: f.pais || read.pais || "", decada: f.decada || read.decada || "" }).map((x) => x.card);
}

async function searchCatalog(f: SearchFilters, page: number): Promise<SearchResult> {
  const { q } = f;
  const clauses = filterClauses(f);
  const empty: SearchResult = { ...NOTHING, pagina: page };
  if (!q && !clauses.length) return empty;
  if (!q) {
    const r = await mbSearch(clauses.join(" AND "), page);
    return { ...empty, artists: await withPhotos(r.artists.map(cardOnly)), total: r.total };
  }

  const read = interpret(q);
  const descriptive = !!(read.genero || read.pais || read.decada);
  const onlySound = descriptive && !read.resto;
  const nameQuery = [nameClause(q), ...clauses].join(" AND ");
  const local = searchLocal(f);
  let byName = await mbSearch(nameQuery, page);
  let approximate = false;
  if (!byName.total && !local.length && !onlySound && fuzzyClause(q)) {
    byName = await mbSearch([fuzzyClause(q), ...clauses].join(" AND "), page);
    approximate = byName.total > 0;
  }

  // "rock psicodélico brasileiro anos 70": quando a frase descreve um som, busca pelo som.
  // A decisão vem sempre da primeira página, para que as seguintes continuem a mesma lista.
  if (onlySound) {
    const first = page === 1 ? byName : await mbSearch(nameQuery, 1);
    const exact = local.some((l) => l.exato) || first.artists.some((a) => fold(a.name) === fold(q));
    if (!exact) {
      const asFilters = filterClauses({ genero: f.genero || read.genero || "", pais: f.pais || read.pais || "", decada: f.decada || read.decada || "", tipo: f.tipo });
      const r = await mbSearch(asFilters.join(" AND "), page);
      if (r.total)
        return {
          ...empty, artists: await withPhotos(r.artists.map(cardOnly)), total: r.total, porTracos: page === 1 ? await byTraits(q) : [],
          leitura: readingLabel(read),
        };
    }
  }

  const { artists, extra } = page === 1 ? mergeLocal(byName.artists.map(cardOnly), local, q) : { artists: byName.artists.map(cardOnly), extra: 0 };
  const shown = new Set(artists.map((a) => a.mbid));
  const [withImages, traits] = await Promise.all([withPhotos(artists), page === 1 ? byTraits(q) : []]);
  return {
    ...empty, artists: withImages, total: byName.total + extra, porTracos: traits.filter((a) => !shown.has(a.mbid)), aproximada: approximate,
    // Existe um artista chamado "Trap", mas talvez a pessoa quisesse o gênero.
    sugestao: onlySound ? { genero: read.genero ?? "", pais: read.pais ?? "", decada: read.decada ?? "", texto: readingLabel(read) } : null,
  };
}

/**
 * Junta o catálogo local ao resultado: nome ou apelido exato vai para o topo; quem só
 * começa igual entra depois dos nomes exatos. O dado do MusicBrainz prevalece quando existe.
 */
function mergeLocal(found: ArtistCard[], local: { card: ArtistCard; exato: boolean }[], q: string) {
  const known = new Map(found.map((a) => [a.mbid, a]));
  const top = local.filter((l) => l.exato).map((l) => known.get(l.card.mbid) ?? l.card);
  const more = local.filter((l) => !l.exato && !known.has(l.card.mbid)).map((l) => l.card);
  const pinned = new Set(top.map((a) => a.mbid));
  const others = found.filter((a) => !pinned.has(a.mbid));
  const isSame = (a: ArtistCard) => fold(a.name) === fold(q);
  return {
    artists: [...top, ...others.filter(isSame), ...more, ...others.filter((a) => !isSame(a))],
    extra: local.filter((l) => !known.has(l.card.mbid)).length,
  };
}

const readingLabel = (r: { genero?: string; pais?: string; decada?: string }) => [r.genero && genreLabel(r.genero), countryName(r.pais), r.decada && eraLabel(r.decada)].filter(Boolean).join(", ");

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const plain = (s: string) => fold(s).replace(/[^\p{L}\p{N}]+/gu, "");

async function byTraits(q: string): Promise<ArtistCard[]> {
  if (!hasAdmin() || q.length < 4) return [];
  const { data, error } = await adminClient().rpc("search_artists_by_traits", { p_query: q, p_limit: 8 });
  if (error) {
    console.error("[sonora] traços:", error.message);
    return [];
  }
  type Row = { mbid: string; name: string; disambiguation: string | null; type: string | null; country: string | null; area: string | null; begin_date: string | null; end_date: string | null; image_url: string | null };
  return ((data ?? []) as Row[]).map((r) => ({ mbid: r.mbid, name: r.name, disambiguation: r.disambiguation, type: r.type, country: r.country, area: r.area, begin: r.begin_date, end: r.end_date, tags: [], imageUrl: r.image_url }));
}

/** Melhor resultado para um nome: usado pelas combinações sugeridas. O país desempata homônimos. */
export async function findByName(name: string, country = ""): Promise<(ArtistCard & { note: string | null }) | null> {
  // As combinações sugeridas usam nomes conhecidos: abrem na hora, sem gastar a fila do MusicBrainz.
  const known = searchLocal({ q: name, genero: "", pais: country, decada: "", tipo: "" }).find((x) => x.exato)?.card;
  if (known) {
    const [card] = await withPhotos([known]);
    return { ...card, note: noteFor(card) };
  }
  const r = await mbSearch(nameClause(name), 1, 12);
  const same = r.artists.filter((a) => plain(a.name) === plain(name));
  const rank = (a: (typeof same)[number]) => (country && a.country === country ? 1000 : 0) + a.votes;
  const hit = same.sort((x, y) => rank(y) - rank(x))[0] ?? r.artists[0];
  if (!hit) return null;
  const [card] = await withPhotos([cardOnly(hit)]);
  return { ...card, note: noteFor(card) };
}

type Candidate = { card: ArtistCard; tags: MbTag[]; votes: number };

async function candidates(query: string): Promise<Candidate[]> {
  return cached(`cena:${query}`, 3 * DAY, async () => {
    const r = await musicbrainz<{ artists?: MbArtist[] }>("artist", { query, limit: 60 });
    return (r.artists ?? []).map((a) => ({ card: toCard(a), tags: (a.tags ?? []).filter((t) => t.count > 0 && resolveGenre(t.name)).map(({ name, count }) => ({ name, count })), votes: votesOf(a) }));
  }, { stale: true });
}

/**
 * Ordena candidatos pela semelhança com o artista: DNA próximo, etiquetas em comum e, com
 * peso pequeno, o quanto a comunidade já catalogou o candidato.
 */
export function rankScene(a: Pick<Artist, "weightedTags" | "country">, pool: Candidate[]): ArtistCard[] {
  const mine = dnaFromTags(a.weightedTags, { country: a.country })?.vetor;
  const tags = new Set(a.weightedTags.map((t) => fold(t.name)));
  const score = (c: Candidate) => {
    const dna = dnaFromTags(c.tags, { country: c.card.country })?.vetor;
    const shared = c.tags.filter((t) => tags.has(fold(t.name))).length;
    return (mine && dna ? affinityOf(vectorDistance(mine, dna)) : 0) + 30 * (shared / Math.max(1, Math.min(tags.size, 5))) + Math.min(20, 4 * Math.log2(1 + c.votes)) + (a.country && c.card.country === a.country ? 6 : 0);
  };
  return pool.map((c) => ({ c, s: score(c) })).sort((x, y) => y.s - x.s).map((x) => x.c.card);
}

/** Artistas da mesma cena: mesmos gêneros principais e, quando dá, mesmo país. */
export async function sameScene(a: Artist, exclude: string[] = []): Promise<ArtistCard[]> {
  const [g1, g2] = a.weightedTags.filter((t) => resolveGenre(t.name)).map((t) => `tag:"${escapeLucene(t.name)}"`);
  if (!g1) return [];
  const skip = new Set([a.mbid, ...exclude, ...a.relations.map((r) => r.mbid)]);
  const both = g2 ? `(${g1}^2 AND ${g2})` : g1;
  // Da cena mais específica para a mais ampla, parando assim que houver o bastante.
  const queries = [...new Set([a.country && `${both} AND country:${a.country}`, both, a.country && `${g1} AND country:${a.country}`].filter((x): x is string => !!x))];
  const found: ArtistCard[] = [];
  for (const query of queries) {
    try {
      for (const card of rankScene(a, await candidates(query))) {
        if (found.length >= 6) break;
        if (!skip.has(card.mbid)) { skip.add(card.mbid); found.push(card); }
      }
    } catch (e) {
      if (!found.length) throw e;
      break;
    }
    if (found.length >= 3) break;
  }
  return withPhotos(found);
}

/** Quem é ouvido nas mesmas sessões, segundo o ListenBrainz. Independe da fila do MusicBrainz. */
export async function heardTogether(mbid: string): Promise<ArtistCard[]> {
  const list = await cached(`similares:${mbid}`, (v) => (v.length ? 7 * DAY : DAY), () => similarArtists(mbid).then((xs) => xs.slice(0, 12)), { stale: true });
  return withPhotos(list.slice(0, 6).map((a) => ({ mbid: a.mbid, name: a.name, disambiguation: a.comment, type: a.type, country: null, area: null, begin: null, end: null, tags: [], imageUrl: null })));
}

// ───────────── Home ─────────────

export async function popularArtists(): Promise<(ArtistCard & { listens: number })[]> {
  const top = await cached("home:populares", (v) => (v.length ? DAY / 2 : 600), () => sitewideArtists(12), { stale: true });
  const cards = top.map((a) => ({ mbid: a.mbid, name: a.name, disambiguation: null, type: null, country: null, area: null, begin: null, end: null, tags: [], imageUrl: null }));
  return (await withPhotos(cards)).map((c, i) => ({ ...c, listens: top[i].listens }));
}

const DISCOVERY = ["tropicália", "afrobeat", "choro", "manguebeat", "trip hop", "forró", "ambient", "bossa nova", "post-punk", "cumbia", "samba", "psychedelic rock", "tango", "soul"];

/** Uma cena diferente por dia, numa página pouco visitada do catálogo. */
export async function dailyDiscovery() {
  const day = Math.floor(Date.now() / 86400000);
  const genre = DISCOVERY[day % DISCOVERY.length];
  const query = `${genreClause(genre)} AND (type:person OR type:group)`;
  let r = await mbSearch(query, 1 + (day % 3), 24);
  if (r.artists.length < 6) r = await mbSearch(query, 1, 24);
  return { genre, label: genreLabel(genre), artists: await withPhotos(r.artists.slice(0, 6).map(cardOnly)) };
}

// ───────────── Perfil ─────────────

const RELATIONS: Record<string, [string, string]> = {
  // [quando o artista é a origem, quando é o destino]
  "member of band": ["Integrante de", "Integrante"],
  collaboration: ["Colaboração", "Colaboração"],
  "is person": ["Também conhecido como", "Também conhecido como"],
  "supporting musician": ["Músico de apoio de", "Músico de apoio"],
  "vocal supporting musician": ["Vocal de apoio de", "Vocal de apoio"],
  "instrumental supporting musician": ["Músico de apoio de", "Músico de apoio"],
  founder: ["Fundou", "Fundado por"],
  tribute: ["Tributo a", "Tributo"],
  teacher: ["Professor de", "Aluno de"],
  subgroup: ["Subgrupo de", "Subgrupo"],
};

const MBID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Aceita MBID em qualquer caixa e os endereços "local:raul-seixas", que levam ao artista verdadeiro. */
function canonicalId(raw: string) {
  let id = raw;
  try {
    id = decodeURIComponent(raw);
  } catch {}
  if (id.startsWith("local:")) id = localById(id.slice(6))?.musicbrainzId ?? "";
  id = id.toLowerCase();
  if (!MBID.test(id)) throw new AppError("Artista não encontrado.", 404, "nao_encontrado");
  return id;
}

/** O artista devolvido pode ter outro mbid quando o MusicBrainz uniu dois cadastros: use sempre artist.mbid. */
export async function getArtist(rawId: string): Promise<Artist> {
  const mbid = canonicalId(rawId);
  const saved = await readArtist(mbid);
  if (saved && saved.fresh) return saved.artist;
  try {
    // Leitura parcial vale por dois minutos; completa fica na tabela de artistas ou, sem banco, seis horas em memória.
    const { artist } = await cached(`perfil:${mbid}`, (v) => (!v.complete ? 120 : hasAdmin() ? 0 : 6 * 3600), async () => {
      const read = await fetchArtist(mbid);
      const complete = !read.artist.missing.length;
      const merged = saved ? keepSaved(read.artist, saved.artist) : read.artist;
      await saveArtist(merged, read.wikidataId, complete, !!saved);
      return { artist: merged, complete };
    });
    return artist;
  } catch (e) {
    if (e instanceof NotFound) throw new AppError("Este artista não existe no catálogo.", 404, "nao_encontrado");
    if (saved) return saved.artist; // dado antigo é melhor que nenhum
    const local = localByMbid(mbid);
    if (local) {
      const [{ imageUrl }] = await withPhotos([localCard(local)]);
      return { ...localProfile(local), imageUrl };
    }
    throw e;
  }
}

/** Quando uma fonte falha na releitura, o que já estava guardado dela continua valendo. */
export function keepSaved(now: Artist, old: Artist): Artist {
  const out = { ...now };
  const kept = new Set<string>();
  const keep = (label: string, has: boolean, fields: Partial<Artist>) => {
    if (!now.missing.includes(label) || !has) return;
    Object.assign(out, fields);
    kept.add(label);
  };
  const bio = { bio: old.bio, bioUrl: old.bioUrl, bioLang: old.bioLang };
  const photo = { imageUrl: old.imageUrl, imageCredit: old.imageCredit, imageLicense: old.imageLicense, imageSourceUrl: old.imageSourceUrl };
  keep("Discografia", !!old.albums.length, { albums: old.albums, albumTotal: old.albumTotal });
  keep("Músicas mais ouvidas", !!old.tracks.length, { tracks: old.tracks });
  // Biografia e fotografia são encontradas através do Wikidata.
  keep("Wikidata", !!(old.bio || old.imageUrl || old.instruments.length || old.influences.length), {
    ...bio, ...photo, instruments: old.instruments, influences: old.influences, activeFrom: old.activeFrom ?? now.activeFrom, activeTo: old.activeTo ?? now.activeTo,
  });
  keep("Biografia", !!old.bio, bio);
  keep("Fotografia", !!old.imageUrl, photo);
  out.missing = now.missing.filter((m) => !kept.has(m));
  return out;
}

async function fetchArtist(requested: string): Promise<{ artist: Artist; wikidataId: string | null }> {
  const missing: string[] = [];
  const attempt = async <T,>(label: string, p: Promise<T>, fallback: T): Promise<T> => {
    try {
      return await p;
    } catch (e) {
      console.error(`[sonora] ${label}:`, (e as Error).message);
      missing.push(label);
      return fallback;
    }
  };

  const a = await musicbrainz<MbArtist>(`artist/${requested}`, { inc: "genres tags url-rels artist-rels" });
  const mbid = a.id; // difere do pedido quando o cadastro foi unido a outro
  const urls = (a.relations ?? []).filter((r) => r.url).map((r) => ({ tipo: r.type, url: r.url!.resource }));
  const wikidataId = urls.find((u) => u.tipo === "wikidata")?.url.match(/Q\d+$/)?.[0] ?? null;

  const [groups, tracks, wd] = await Promise.all([
    attempt<Discography>("Discografia", releaseGroups(mbid), { items: [], total: 0 }),
    attempt("Músicas mais ouvidas", topTracks(mbid), []),
    wikidataId ? attempt("Wikidata", wikidataFacts(wikidataId), null) : null,
  ]);
  const [bio, photo] = await Promise.all([
    wd?.wiki ? attempt("Biografia", wikipediaIntro(wd.wiki.lang, wd.wiki.title), null) : null,
    wd?.image ? attempt("Fotografia", commonsPhoto(wd.image), null) : null,
  ]);

  // "genres" são tags validadas pelo MusicBrainz; só na falta delas usamos as tags livres.
  const source = a.genres?.some((g) => g.count > 0) ? a.genres : (a.tags ?? []);
  const weightedTags = source.filter((t) => t.count > 0).sort((x, y) => y.count - x.count).slice(0, 16).map(({ name, count }) => ({ name, count }));

  const relations = new Map<string, Artist["relations"][number]>();
  for (const r of a.relations ?? []) {
    if (!r.artist || r.artist.id === mbid) continue;
    const label = RELATIONS[r.type]?.[r.direction === "backward" ? 1 : 0];
    if (label) relations.set(`${r.artist.id}:${label}`, { mbid: r.artist.id, name: r.artist.name, relation: label });
  }

  const artist: Artist = {
    ...toCard(a, photo?.url ?? null),
    tags: weightedTags.slice(0, 3).map((t) => genreLabel(t.name)),
    sortName: a["sort-name"] ?? null,
    ended: !!a["life-span"]?.ended,
    activeFrom: wd?.activeFrom ?? (a.type === "Group" ? yearOf(a["life-span"]?.begin) : null),
    activeTo: wd?.activeTo ?? (a["life-span"]?.ended ? yearOf(a["life-span"]?.end) : null),
    bio: bio?.text ?? null, bioUrl: bio?.url ?? null, bioLang: bio ? wd!.wiki!.lang : null,
    imageCredit: photo?.credit ?? null, imageLicense: photo?.license ?? null, imageSourceUrl: photo?.source ?? null,
    instruments: wd?.instruments ?? [], influences: wd?.influences ?? [],
    links: urls.filter((u) => /^https?:/.test(u.url) && ["official homepage", "bandcamp", "soundcloud", "youtube", "last.fm", "discogs", "free streaming", "streaming"].includes(u.tipo)).slice(0, 8),
    weightedTags, albums: groups.items, albumTotal: groups.total,
    tracks: tracks.slice(0, 10).map((t) => ({ mbid: t.recording_mbid, title: t.recording_name, release: t.release_name ?? null, lengthMs: t.length ?? null, listens: t.total_listen_count ?? 0 })),
    relations: [...relations.values()].slice(0, 40),
    missing,
  };
  return { artist, wikidataId };
}

const yearOf = (d?: string | null) => (d && /^\d{4}/.test(d) ? Number(d.slice(0, 4)) : null);

type Discography = { items: Artist["albums"]; total: number };

/** Lançamentos oficiais. Catálogos com mais de 100 são lidos em duas partes, com os álbuns primeiro. */
async function releaseGroups(mbid: string): Promise<Discography> {
  type RG = { id: string; title: string; "primary-type"?: string | null; "secondary-types"?: string[]; "first-release-date"?: string };
  const read = async (type: string) => {
    const r = await musicbrainz<{ "release-groups"?: RG[]; "release-group-count"?: number }>("release-group", { artist: mbid, type, limit: 100, "release-group-status": "website-default" });
    const list = r["release-groups"] ?? [];
    return { list, total: r["release-group-count"] ?? list.length };
  };
  let parts = [await read("album|ep|single")];
  if (parts[0].total > 100) parts = [await read("album|ep"), await read("single")];
  return {
    total: parts.reduce((n, p) => n + p.total, 0),
    items: parts
      .flatMap((p) => p.list)
      .map((g) => ({ mbid: g.id, title: g.title, primaryType: g["primary-type"] ?? null, secondaryTypes: g["secondary-types"] ?? [], date: g["first-release-date"] || null }))
      .sort((x, y) => (x.date ?? "9999").localeCompare(y.date ?? "9999")),
  };
}

// ───────────── Persistência ─────────────

async function readArtist(mbid: string): Promise<{ artist: Artist; fresh: boolean } | null> {
  if (!hasAdmin()) return null;
  const db = adminClient();
  const { data: a } = await db.from("artists").select("*").eq("mbid", mbid).maybeSingle();
  if (!a) return null;
  const [albums, tracks, relations] = await Promise.all([
    db.from("albums").select("*").eq("artist_mbid", mbid).order("release_date", { ascending: true }),
    db.from("tracks").select("*").eq("artist_mbid", mbid).order("position", { ascending: true }),
    db.from("artist_relations").select("*").eq("artist_mbid", mbid).order("related_name", { ascending: true }),
  ]);
  const failed = albums.error ?? tracks.error ?? relations.error;
  if (failed) {
    console.error("[sonora] leitura do artista:", failed.message);
    return null; // melhor reler da fonte do que mostrar um perfil sem discos como se estivesse completo
  }
  return {
    fresh: !!a.hydrated_at && Date.now() - Date.parse(a.hydrated_at) < FRESH_MS,
    artist: {
      mbid, name: a.name, disambiguation: a.disambiguation, type: a.type, country: a.country, area: a.area, begin: a.begin_date, end: a.end_date,
      tags: (a.tags as Artist["weightedTags"]).slice(0, 3).map((t) => genreLabel(t.name)), imageUrl: a.image_url, sortName: a.sort_name, ended: a.ended, activeFrom: a.active_from, activeTo: a.active_to,
      bio: a.bio, bioUrl: a.bio_url, bioLang: a.bio_lang, imageCredit: a.image_credit, imageLicense: a.image_license, imageSourceUrl: a.image_source_url,
      instruments: a.instruments, influences: a.influences, links: a.links, weightedTags: a.tags, albumTotal: a.release_total, missing: [],
      albums: (albums.data ?? []).map((x) => ({ mbid: x.mbid, title: x.title, primaryType: x.primary_type, secondaryTypes: x.secondary_types, date: x.release_date })),
      tracks: (tracks.data ?? []).map((x) => ({ mbid: x.mbid, title: x.title, release: x.release_name, lengthMs: x.length_ms, listens: Number(x.listen_count) })),
      relations: (relations.data ?? []).map((x) => ({ mbid: x.related_mbid, name: x.related_name, relation: x.relation })),
    },
  };
}

async function saveArtist(a: Artist, wikidataId: string | null, complete: boolean, known: boolean) {
  if (!hasAdmin()) return;
  const db = adminClient();
  const must = async (p: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await p;
    if (error) throw new Error(error.message);
  };
  try {
    await must(
      db.from("artists").upsert(
        {
          mbid: a.mbid, name: a.name, sort_name: a.sortName, disambiguation: a.disambiguation, type: a.type, country: a.country, area: a.area, begin_date: a.begin, end_date: a.end, ended: a.ended,
          active_from: a.activeFrom, active_to: a.activeTo, bio: a.bio, bio_url: a.bioUrl, bio_lang: a.bioLang, image_url: a.imageUrl, image_credit: a.imageCredit, image_license: a.imageLicense, image_source_url: a.imageSourceUrl,
          instruments: a.instruments, influences: a.influences, links: a.links, tags: a.weightedTags, release_total: a.albumTotal, wikidata_id: wikidataId, updated_at: new Date().toISOString(),
          // Leitura parcial não renova a data: o artista novo fica como não concluído e o já
          // conhecido continua vencido. Nos dois casos, a leitura é refeita numa próxima visita.
          ...(complete ? { hydrated_at: new Date().toISOString() } : known ? {} : { hydrated_at: null }),
        },
        { onConflict: "mbid" },
      ),
    );
    if (a.albums.length) await must(db.from("albums").upsert(a.albums.map((x) => ({ mbid: x.mbid, artist_mbid: a.mbid, title: x.title, primary_type: x.primaryType, secondary_types: x.secondaryTypes, release_date: x.date })), { onConflict: "artist_mbid,mbid" }));
    if (!a.missing.includes("Músicas mais ouvidas")) await must(db.from("tracks").delete().eq("artist_mbid", a.mbid));
    const seen = new Set<string>();
    const tracks = a.tracks.filter((t) => t.mbid && !seen.has(t.mbid) && seen.add(t.mbid));
    if (tracks.length) await must(db.from("tracks").upsert(tracks.map((t, i) => ({ mbid: t.mbid, artist_mbid: a.mbid, title: t.title, release_name: t.release, length_ms: t.lengthMs, listen_count: t.listens, position: i })), { onConflict: "artist_mbid,mbid" }));
    if (a.relations.length) await must(db.from("artist_relations").upsert(a.relations.map((r) => ({ artist_mbid: a.mbid, related_mbid: r.mbid, related_name: r.name, relation: r.relation })), { onConflict: "artist_mbid,related_mbid,relation" }));
    await saveGenres(a);
  } catch (e) {
    console.error("[sonora] não foi possível gravar o artista:", (e as Error).message);
  }
}

const slug = (s: string) => fold(s).replace(/&/g, "e").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Famílias viram gêneros; os nomes específicos do MusicBrainz viram subgêneros ligados a elas. */
async function saveGenres(a: Artist) {
  const db = adminClient();
  const known = a.weightedTags.flatMap((t) => {
    const hit = resolveGenre(t.name);
    return hit ? [{ tag: t, family: FAMILIES[hit.profile.familia] }] : [];
  });
  if (!known.length) return;
  const families = [...new Set(known.map((k) => k.family))];
  await db.from("genres").upsert(families.map((name) => ({ slug: slug(name), name })), { onConflict: "slug" });
  const { data: gs } = await db.from("genres").select("id,name").in("name", families);
  const idOf = new Map((gs ?? []).map((g) => [g.name as string, g.id as number]));
  const subs = new Map(known.map((k) => [slug(k.tag.name), { slug: slug(k.tag.name), name: genreLabel(k.tag.name), genre_id: idOf.get(k.family) ?? null }]));
  await db.from("subgenres").upsert([...subs.values()], { onConflict: "slug" });
  const { data: ss } = await db.from("subgenres").select("id,slug").in("slug", [...subs.keys()]);
  const subId = new Map((ss ?? []).map((s) => [s.slug as string, s.id as number]));
  const votes = new Map<string, number>();
  known.forEach((k) => votes.set(k.family, (votes.get(k.family) ?? 0) + k.tag.count));
  await db.from("artist_genres").upsert(families.filter((f) => idOf.has(f)).map((f) => ({ artist_mbid: a.mbid, genre_id: idOf.get(f)!, votes: votes.get(f)! })), { onConflict: "artist_mbid,genre_id" });
  const subVotes = new Map<number, number>();
  known.forEach((k) => { const id = subId.get(slug(k.tag.name)); if (id) subVotes.set(id, Math.max(subVotes.get(id) ?? 0, k.tag.count)); });
  await db.from("artist_subgenres").upsert([...subVotes].map(([subgenre_id, v]) => ({ artist_mbid: a.mbid, subgenre_id, votes: v })), { onConflict: "artist_mbid,subgenre_id" });
}

// ───────────── DNA ─────────────

const dnaMemory = new Map<string, MusicalDNA>();

export async function readDna(mbid: string): Promise<MusicalDNA | null> {
  if (!hasAdmin()) return dnaMemory.get(mbid) ?? null;
  const { data } = await adminClient().from("artist_dna").select("dna").eq("artist_mbid", mbid).maybeSingle();
  return (data?.dna as MusicalDNA) ?? null;
}

export async function saveDna(artist: Artist, dna: MusicalDNA) {
  if (!hasAdmin()) return void dnaMemory.set(artist.mbid, dna);
  const { error } = await adminClient().from("artist_dna").upsert(
    { artist_mbid: artist.mbid, source: dna.fonte, dna, updated_at: new Date().toISOString(), search_text: dnaSearchText(dna, [artist.name, countryName(artist.country) ?? ""]) },
    { onConflict: "artist_mbid" },
  );
  if (error) console.error("[sonora] dna:", error.message);
}

/** DNA salvo ou calculado agora a partir dos gêneros. Null quando o catálogo não tem gêneros para o artista. */
export async function artistWithDna(mbid: string): Promise<{ artist: Artist; dna: MusicalDNA | null }> {
  const artist = await getArtist(mbid);
  const saved = await readDna(artist.mbid);
  if (isFinalDna(saved)) return { artist, dna: saved };
  const dna = dnaFromTags(artist.weightedTags, { instruments: artist.instruments, country: artist.country });
  // Regrava quando os gêneros mudaram. O perfil mínimo do catálogo local não vai para o banco.
  const changed = !saved || saved.vetor.join() !== dna?.vetor.join();
  if (dna && changed && !artist.missing.includes("MusicBrainz")) await saveDna(artist, dna);
  return { artist, dna };
}
