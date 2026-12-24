import "server-only";
import { hasAdmin } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { dnaFromTags, dnaSearchText } from "@/lib/music/dna";
import { FAMILIES, genreLabel, resolveGenre } from "@/lib/music/genres";
import { isFinalDna, type MusicalDNA } from "@/lib/music/types";
import { adminClient } from "@/lib/supabase/server";
import { countryName } from "./countries";
import { cached, musicbrainz, NotFound } from "./http";
import { escapeLucene, filterClauses, fuzzyClause, genreClause, interpret, nameClause, type SearchFilters } from "./query";
import { commonsPhoto, photosByMbid, sitewideArtists, topTracks, wikidataFacts, wikipediaIntro } from "./sources";
import { noteFor } from "./note";
import type { Artist, ArtistCard, SearchResult } from "./types";
import { LOCAL_ARTISTS, type LocalArtist } from "./artists";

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
function searchLocalArtists(query: string): ArtistCard[] {
  const normalized = query
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  if (!normalized) return [];

  return LOCAL_ARTISTS
    .filter((artist: LocalArtist) => {
      const names = [artist.name, ...artist.aliases];

      return names.some((name) =>
        name
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .includes(normalized)
      );
    })
   .map((artist: LocalArtist) => ({
      mbid: artist.musicbrainzId ?? `local:${artist.id}`,
      name: artist.name,
      disambiguation: null,
      type: artist.type,
      country: artist.country,
      area: null,
      begin: artist.begin,
      end: artist.end,
     tags: artist.genres,
      imageUrl: null,
    }));
}
async function withPhotos(cards: ArtistCard[]): Promise<ArtistCard[]> {
  if (!cards.length) return cards;
  const ids = cards.map((c) => c.mbid).sort();
  try {
    const photos = await cached(`fotos:${ids.join(",")}`, 7 * DAY, () => photosByMbid(ids));
    return cards.map((c) => ({ ...c, imageUrl: photos[c.mbid] ?? c.imageUrl }));
  } catch (e) {
    console.error("[sonora] fotos:", (e as Error).message);
    return cards; // sem foto, o card mostra a onda do artista
  }
}

// ───────────── Busca ─────────────

async function mbSearch(query: string, page: number, size = PAGE_SIZE) {
  return cached(`busca:${size}:${page}:${query}`, DAY, async () => {
    const r = await musicbrainz<{ count: number; artists?: MbArtist[] }>("artist", { query, limit: size, offset: (page - 1) * size });
    // Entre homônimos com a mesma nota, os mais etiquetados pela comunidade vêm primeiro.
    const artists: (ArtistCard & { score: number; votes: number })[] = (r.artists ?? [])
      .map((a) => ({ ...toCard(a), score: Number(a.score ?? 0), votes: (a.tags ?? []).reduce((s, t) => s + Math.max(0, t.count), 0) }))
      .sort((x, y) => y.score - x.score || y.votes - x.votes);
    return { total: r.count, artists };
  });
}

export async function searchArtists(f: SearchFilters): Promise<SearchResult> {
  const q = f.q.trim();
  const clauses = filterClauses(f);
  const page = Math.min(Math.max(1, f.pagina), 40);
  const empty: SearchResult = { artists: [], total: 0, pagina: page, porTracos: [], leitura: null, sugestao: null, aproximada: false };
  if (!q && !clauses.length) return empty;
  if (!q) {
    const r = await mbSearch(clauses.join(" AND "), page);
    return { ...empty, artists: await withPhotos(r.artists), total: r.total };
  }

  const read = interpret(q);
  const descriptive = !!(read.genero || read.pais || read.decada);
 const localArtists = searchLocalArtists(q).filter((artist) => {
  if (f.pais && artist.country !== f.pais) return false;
  if (f.tipo && artist.type !== f.tipo) return false;
  if (f.genero && !artist.tags.some((tag) => fold(tag).includes(fold(f.genero!)))) return false;
  return true;
});

let byName = await mbSearch([nameClause(q), ...clauses].join(" AND "), page);

const localResults = localArtists
  .filter(
    (local) => !byName.artists.some((external) => fold(external.name) === fold(local.name))
  )
  .map((artist) => ({
    ...artist,
    score: 0,
    votes: 0,
  }));

if (page === 1 && localResults.length) {
  byName = {
    ...byName,
    artists: [...localResults, ...byName.artists],
    total: byName.total + localResults.length,
  };
}
  let approximate = false;
  if (!byName.total && page === 1 && fuzzyClause(q) && !(descriptive && !read.resto)) {
    byName = await mbSearch([fuzzyClause(q), ...clauses].join(" AND "), 1);
    approximate = byName.total > 0;
  }
  const exact = byName.artists.some((a) => fold(a.name) === fold(q));

  // "rock psicodélico brasileiro anos 70": quando a frase descreve um som, busca pelo som.
  if (descriptive && !exact && !read.resto) {
    const asFilters = filterClauses({ genero: f.genero || read.genero || "", pais: f.pais || read.pais || "", decada: f.decada || read.decada || "", tipo: f.tipo });
    const r = await mbSearch(asFilters.join(" AND "), page);
    if (r.artists.length)
      return {
        ...empty, artists: await withPhotos(r.artists), total: r.total, porTracos: page === 1 ? await byTraits(q) : [],
        leitura: readingLabel(read),
      };
  }
  const shown = new Set(byName.artists.map((a) => a.mbid));
  const traits = page === 1 ? (await byTraits(q)).filter((a) => !shown.has(a.mbid)) : [];
  return {
    ...empty, artists: await withPhotos(byName.artists), total: byName.total, porTracos: traits, aproximada: approximate,
    // Existe um artista chamado "Trap", mas talvez a pessoa quisesse o gênero.
    sugestao: descriptive && !read.resto ? { genero: read.genero ?? "", pais: read.pais ?? "", decada: read.decada ?? "", texto: readingLabel(read) } : null,
  };
}

const readingLabel = (r: { genero?: string; pais?: string; decada?: string }) => [r.genero && genreLabel(r.genero), countryName(r.pais), r.decada && `anos ${r.decada}`].filter(Boolean).join(", ");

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
  const r = await mbSearch(nameClause(name), 1, 12);
  const same = r.artists.filter((a) => plain(a.name) === plain(name));
  const rank = (a: (typeof same)[number]) => (country && a.country === country ? 1000 : 0) + a.votes;
  const hit = same.sort((x, y) => rank(y) - rank(x))[0] ?? r.artists[0];
  if (!hit) return null;
  const [card] = await withPhotos([hit]);
  return { ...card, note: noteFor(card) };
}

/** Artistas da mesma cena: mesmos gêneros principais e, quando dá, mesmo país. */
export async function sameScene(a: Artist): Promise<ArtistCard[]> {
  const [g1, g2] = a.weightedTags.filter((t) => resolveGenre(t.name)).map((t) => t.name);
  if (!g1) return [];
  const genres = g2 ? `(tag:"${escapeLucene(g1)}"^2 AND tag:"${escapeLucene(g2)}")` : `tag:"${escapeLucene(g1)}"`;
  const others = (xs: ArtistCard[]) => xs.filter((x) => x.mbid !== a.mbid).slice(0, 6);
  const local = a.country ? others((await mbSearch(`${genres} AND country:${a.country}`, 1)).artists) : [];
  const found = local.length >= 3 ? local : others([...local, ...(await mbSearch(genres, 1)).artists.filter((x) => !local.some((l) => l.mbid === x.mbid))]);
  return withPhotos(found);
}

// ───────────── Home ─────────────

export async function popularArtists(): Promise<(ArtistCard & { listens: number })[]> {
  const top = await cached("home:populares", DAY / 2, () => sitewideArtists(12));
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
  return { genre, label: genreLabel(genre), artists: await withPhotos(r.artists.slice(0, 6)) };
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

export async function getArtist(mbid: string): Promise<Artist> {
   if (mbid.startsWith("local:")) {
    const local = LOCAL_ARTISTS.find((artist) => artist.id === mbid.slice(6));

    if (!local) throw new AppError("Artista não encontrado.", 404, "nao_encontrado");

    const weightedTags = local.genres.map((name) => ({ name, count: 1 }));

    return {
      mbid,
      name: local.name,
      disambiguation: null,
      type: local.type === "group" ? "Group" : "Person",
      country: local.country,
      area: "Brasil",
      begin: local.begin,
      end: local.end,
      imageUrl: null,
      sortName: local.name,
      ended: !!local.end,
      activeFrom: yearOf(local.begin),
      activeTo: yearOf(local.end),
      bio: null,
      bioUrl: null,
      bioLang: null,
      imageCredit: null,
      imageLicense: null,
      imageSourceUrl: null,
      instruments: [],
      influences: [],
      links: [],
      weightedTags,
      tags: local.genres,
      albums: [],
      albumTotal: 0,
      tracks: [],
      relations: [],
      missing: [],
    };
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(mbid)) {
    throw new AppError("Artista não encontrado.", 404, "nao_encontrado");
  }

  const saved = await readArtist(mbid);
  if (saved && saved.fresh) return saved.artist;

  try {
    const { artist, wikidataId } = hasAdmin()
      ? await fetchArtist(mbid)
      : await cached(`artista:${mbid}`, 6 * 3600, () => fetchArtist(mbid));

    await saveArtist(artist, wikidataId);
    return artist;
  } catch (e) {
    if (e instanceof NotFound) {
      throw new AppError("Este artista não existe no catálogo.", 404, "nao_encontrado");
    }
    if (saved) return saved.artist;
    throw e;
  }
}
async function fetchArtist(mbid: string): Promise<{ artist: Artist; wikidataId: string | null }> {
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

  const a = await musicbrainz<MbArtist>(`artist/${mbid}`, { inc: "genres tags url-rels artist-rels" });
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
  if (!a?.hydrated_at) return null;
  const [albums, tracks, relations] = await Promise.all([
    db.from("albums").select("*").eq("artist_mbid", mbid).order("release_date", { ascending: true }),
    db.from("tracks").select("*").eq("artist_mbid", mbid).order("position", { ascending: true }),
    db.from("artist_relations").select("*").eq("artist_mbid", mbid).order("related_name", { ascending: true }),
  ]);
  return {
    fresh: Date.now() - Date.parse(a.hydrated_at) < FRESH_MS,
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

async function saveArtist(a: Artist, wikidataId: string | null) {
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
          // Leitura parcial fica marcada como não concluída e é refeita na próxima visita.
          hydrated_at: a.missing.length ? null : new Date().toISOString(),
        },
        { onConflict: "mbid" },
      ),
    );
    if (a.albums.length) await must(db.from("albums").upsert(a.albums.map((x) => ({ mbid: x.mbid, artist_mbid: a.mbid, title: x.title, primary_type: x.primaryType, secondary_types: x.secondaryTypes, release_date: x.date })), { onConflict: "artist_mbid,mbid" }));
    await must(db.from("tracks").delete().eq("artist_mbid", a.mbid));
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
  const saved = await readDna(mbid);
  if (isFinalDna(saved)) return { artist, dna: saved };
  const dna = dnaFromTags(artist.weightedTags, { instruments: artist.instruments, country: artist.country });
  if (dna && !saved) await saveDna(artist, dna);
  return { artist, dna };
}
