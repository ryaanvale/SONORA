import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOCAL_ARTISTS } from "@/lib/catalog/artists";
import { searchLocal } from "@/lib/catalog/local";
import type { Artist } from "@/lib/catalog/types";
import { resolveGenre } from "@/lib/music/genres";

const RAUL = "c4efd92a-5692-41d5-91bb-b23d4b75e735";
const filters = { q: "", genero: "", pais: "", decada: "", tipo: "", pagina: 1 };
const id = (n: number) => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;
type Mb = { id: string; name: string; score?: number; country?: string; type?: string; tags?: { name: string; count: number }[] };
type Catalog = typeof import("@/lib/catalog");

let catalog: Catalog;
let mb: (path: string, query: string, offset: number) => { count?: number; artists?: Mb[] } | number;
let queries: string[];
let labs: unknown[] | number;
const reply = (x: object | number) => (typeof x === "number" ? new Response("{}", { status: x }) : Response.json(x));

beforeEach(async () => {
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY", "LISTENBRAINZ_TOKEN"]) vi.stubEnv(k, "");
  vi.stubEnv("MUSICBRAINZ_INTERVAL_MS", "0");
  queries = [];
  labs = [];
  mb = () => ({ count: 0, artists: [] });
  vi.stubGlobal("fetch", vi.fn(async (input: string) => {
    const u = new URL(input);
    if (u.host === "musicbrainz.org") {
      const query = u.searchParams.get("query") ?? "";
      queries.push(query || u.pathname);
      return reply(mb(u.pathname.replace("/ws/2/", ""), query, Number(u.searchParams.get("offset"))));
    }
    if (u.host === "labs.api.listenbrainz.org") return reply(labs);
    if (u.host === "api.listenbrainz.org") return reply(401);
    return reply({ results: { bindings: [] } });
  }));
  catalog = await import("@/lib/catalog");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("catálogo local", () => {
  it("tem identificadores válidos, únicos e gêneros conhecidos", () => {
    const ids = LOCAL_ARTISTS.map((a) => a.musicbrainzId);
    for (const x of ids) expect(x).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of LOCAL_ARTISTS) expect(a.genres.some((g) => resolveGenre(g)), a.name).toBe(true);
  });
  it("acha por apelido, sem acento, e do começo das palavras", () => {
    const names = (q: string) => searchLocal({ ...filters, q }).map((x) => x.card.name);
    expect(names("raulzito")).toEqual(["Raul Seixas"]);
    expect(names("LEGIAO")).toEqual(["Legião Urbana"]);
    expect(names("eixas")).toEqual([]);
    expect(names("ra")).toEqual([]);
  });
  it("respeita todos os filtros, inclusive a época", () => {
    const n = (f: object) => searchLocal({ ...filters, q: "sepultura", ...f }).length;
    expect([n({}), n({ tipo: "group" }), n({ tipo: "person" }), n({ pais: "US" }), n({ decada: "1980" }), n({ decada: "1950" }), n({ genero: "heavy metal" }), n({ genero: "samba" })]).toEqual([1, 1, 0, 0, 1, 0, 1, 0]);
  });
});

describe("busca", () => {
  it("põe o apelido exato no topo sem repetir quem já veio do MusicBrainz", async () => {
    mb = () => ({ count: 2, artists: [{ id: id(1), name: "Raulzito e os Panteras", score: 100 }, { id: RAUL, name: "Raul Seixas", score: 60 }] });
    const r = await catalog.searchArtists({ ...filters, q: "Raulzito" });
    expect(r.artists.map((a) => a.mbid)).toEqual([RAUL, id(1)]);
    expect(r.total).toBe(2);
  });
  it("mantém a busca aproximada nas páginas seguintes", async () => {
    mb = (_, q, offset) => (q.includes("~") ? { count: 30, artists: [{ id: id(offset + 1), name: "Parecido" }] } : { count: 0, artists: [] });
    const r = await catalog.searchArtists({ ...filters, q: "Paresido", pagina: 2 });
    expect(r).toMatchObject({ aproximada: true, total: 30, pagina: 2 });
    expect(r.artists[0].mbid).toBe(id(25));
  });
  it("não troca de lista entre a página 1 e a 2 quando o gênero também é nome de artista", async () => {
    mb = (_, q, offset) => (q.startsWith("(artist:") ? { count: 40, artists: [{ id: id(offset + 1), name: offset ? "Trap Outro" : "Trap" }] } : { count: 9, artists: [{ id: id(999), name: "Som" }] });
    const r = await catalog.searchArtists({ ...filters, q: "trap", pagina: 2 });
    expect(r.leitura).toBeNull();
    expect(r.artists[0].name).toBe("Trap Outro");
  });
  it("com o MusicBrainz fora, responde com o catálogo local e avisa", async () => {
    mb = () => 500;
    expect(await catalog.searchArtists({ ...filters, q: "djavan" })).toMatchObject({ parcial: true, total: 1 });
    expect((await catalog.searchArtists({ ...filters, q: "tropicália" })).artists.map((a) => a.name)).toContain("Gilberto Gil");
    await expect(catalog.searchArtists({ ...filters, q: "Orochi" })).rejects.toMatchObject({ code: "catalogo_fora" });
  });
  it("resolve nomes conhecidos sem consultar o MusicBrainz", async () => {
    expect(await catalog.findByName("Raul Seixas", "BR")).toMatchObject({ mbid: RAUL });
    expect(queries).toEqual([]);
  });
});

describe("perfil", () => {
  it("sem token do ListenBrainz, o perfil não fica marcado como incompleto", async () => {
    mb = (p) => (p.startsWith("artist/") ? ({ id: id(5), name: "Alguém", tags: [{ name: "samba", count: 3 }] } as never) : ({ "release-groups": [], "release-group-count": 0 } as never));
    expect((await catalog.getArtist(id(5))).missing).toEqual([]);
  });
  it("segue cadastros unidos para o identificador definitivo", async () => {
    mb = (p) => (p.startsWith("artist/") ? ({ id: id(7), name: "Unido" } as never) : ({} as never));
    expect((await catalog.getArtist(id(6))).mbid).toBe(id(7));
  });
  it("endereço local leva ao MBID e, sem fontes, mostra o mínimo com aviso", async () => {
    mb = () => 500;
    const { artist, dna } = await catalog.artistWithDna("local%3Araul-seixas");
    expect(artist).toMatchObject({ mbid: RAUL, missing: ["MusicBrainz"], activeFrom: null });
    expect(dna?.generos[0].nome).toBe("Rock brasileiro");
    await expect(catalog.getArtist("local:ninguem")).rejects.toMatchObject({ status: 404 });
  });
  it("uma releitura parcial não apaga o que já estava guardado", () => {
    const base = { mbid: id(1), bio: null, imageUrl: null, instruments: [], influences: [], albums: [], albumTotal: 0, tracks: [], activeFrom: null, activeTo: null } as unknown as Artist;
    const old = { ...base, bio: "texto", tracks: [{ title: "a" }], albums: [{ title: "d" }], albumTotal: 1 } as unknown as Artist;
    const r = catalog.keepSaved({ ...base, missing: ["Wikidata", "Discografia", "Fotografia"] }, old);
    expect(r).toMatchObject({ bio: "texto", albumTotal: 1, tracks: [], missing: ["Fotografia"] });
  });
});

describe("recomendações", () => {
  const me = { mbid: id(1), country: "BR", weightedTags: [{ name: "samba", count: 9 }, { name: "mpb", count: 4 }], relations: [{ mbid: id(2), name: "Parceiro", relation: "Integrante de" }] } as unknown as Artist;
  const mbArtist = (n: number, tags: [string, number][], country = "BR"): Mb => ({ id: id(n), name: `A${n}`, country, tags: tags.map(([name, count]) => ({ name, count })) });

  it("ordena a cena por semelhança e deixa de fora o próprio, parceiros e já mostrados", async () => {
    mb = () => ({ artists: [mbArtist(1, [["samba", 1]]), mbArtist(2, [["samba", 1]]), mbArtist(3, [["samba", 1], ["techno", 8]], "US"), mbArtist(4, [["samba", 5], ["mpb", 3]]), mbArtist(5, [["samba", 5], ["mpb", 3]]), mbArtist(6, [["samba", 2]])] });
    const r = await catalog.sameScene(me, [id(5)]);
    expect(r.map((a) => a.mbid)).toEqual([id(4), id(6), id(3)]);
  });
  it("artistas ouvidos juntos vêm por pontuação, no máximo seis", async () => {
    labs = Array.from({ length: 9 }, (_, i) => ({ artist_mbid: id(i + 1), name: `S${i + 1}`, comment: "", type: "Group", score: i }));
    const r = await catalog.heardTogether(id(1));
    expect(r.map((a) => a.mbid)).toEqual([9, 8, 7, 6, 5, 4].map(id));
  });
});
