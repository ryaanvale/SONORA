import "server-only";
import { env } from "@/lib/env";
import { getJson, NotFound } from "./http";

/** Foto e retorno em cards: uma única consulta SPARQL para vários artistas. */
export async function photosByMbid(mbids: string[]): Promise<Record<string, string>> {
  const ids = mbids.filter((m) => /^[0-9a-f-]{36}$/.test(m));
  if (!ids.length) return {};
  const query = `SELECT ?mbid (SAMPLE(?img) AS ?image) WHERE { VALUES ?mbid { ${ids.map((i) => `"${i}"`).join(" ")} } ?item wdt:P434 ?mbid; wdt:P18 ?img. } GROUP BY ?mbid`;
  const data = await getJson<{ results?: { bindings?: { mbid: { value: string }; image: { value: string } }[] } }>(
    `${env.sparqlUrl()}?${new URLSearchParams({ query, format: "json" })}`,
    { accept: "application/sparql-results+json", timeout: 6000 },
  );
  return Object.fromEntries((data.results?.bindings ?? []).map((b) => [b.mbid.value, thumb(b.image.value, 500)]));
}

/**
 * URL de miniatura do Commons a partir de Special:FilePath. O Wikimedia só aceita larguras
 * padronizadas (…250, 330, 500, 960, 1280…); outras recebem erro 429.
 */
export const thumb = (url: string, width: number) => `${url.replace(/^http:/, "https:").split("?")[0]}?width=${width}`;

type Snak = { mainsnak?: { datavalue?: { value: unknown } }; rank?: string };
type Entity = {
  labels?: Record<string, { value: string }>;
  sitelinks?: Record<string, { title: string }>;
  claims?: Record<string, Snak[]>;
};

export type WikidataFacts = {
  image: string | null;
  instruments: string[];
  influences: { name: string; wikidata: string }[];
  activeFrom: number | null;
  activeTo: number | null;
  wiki: { lang: "pt" | "en" | "es"; title: string } | null;
};

const entities = (ids: string[], props: string) =>
  getJson<{ entities?: Record<string, Entity> }>(
    `${env.wikidataUrl()}/w/api.php?${new URLSearchParams({ action: "wbgetentities", ids: ids.join("|"), props, languages: "pt-br|pt|en", format: "json" })}`,
  );

export async function wikidataFacts(id: string): Promise<WikidataFacts> {
  const e = (await entities([id], "claims|sitelinks")).entities?.[id];
  const values = (p: string) => (e?.claims?.[p] ?? []).filter((c) => c.rank !== "deprecated").map((c) => c.mainsnak?.datavalue?.value);
  const refs = (p: string) => values(p).map((v) => (v as { id?: string } | undefined)?.id).filter((x): x is string => !!x);
  const year = (p: string) => {
    const t = (values(p)[0] as { time?: string } | undefined)?.time;
    const y = t ? Number(t.slice(1, 5)) : NaN;
    return Number.isFinite(y) && y > 0 ? y : null;
  };
  const instruments = refs("P1303").slice(0, 8);
  const influences = refs("P737").slice(0, 12);
  const ask = [...new Set([...instruments, ...influences])];
  const names: Record<string, string> = {};
  if (ask.length) {
    const r = (await entities(ask, "labels")).entities ?? {};
    for (const k of ask) {
      const l = r[k]?.labels;
      const label = l?.["pt-br"]?.value ?? l?.pt?.value ?? l?.en?.value;
      if (label) names[k] = label;
    }
  }
  const image = values("P18")[0];
  const lang = (["pt", "en", "es"] as const).find((l) => e?.sitelinks?.[`${l}wiki`]);
  return {
    image: typeof image === "string" ? image : null,
    instruments: instruments.map((k) => names[k]).filter(Boolean),
    influences: influences.filter((k) => names[k]).map((k) => ({ name: names[k], wikidata: k })),
    activeFrom: year("P2031"),
    activeTo: year("P2032"),
    wiki: lang ? { lang, title: e!.sitelinks![`${lang}wiki`].title } : null,
  };
}

export async function wikipediaIntro(lang: string, title: string) {
  const data = await getJson<{ query?: { pages?: { extract?: string; missing?: boolean }[] } }>(
    `${env.wikipediaUrl(lang)}/w/api.php?${new URLSearchParams({ action: "query", prop: "extracts", exintro: "1", explaintext: "1", redirects: "1", formatversion: "2", titles: title, format: "json" })}`,
  );
  const text = data.query?.pages?.[0]?.extract?.trim();
  if (!text) return null;
  return { text: text.length > 2400 ? `${text.slice(0, 2400).replace(/\s+\S*$/, "")}…` : text, url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}` };
}

export async function commonsPhoto(file: string) {
  const data = await getJson<{ query?: { pages?: { imageinfo?: { thumburl?: string; url?: string; descriptionurl?: string; extmetadata?: Record<string, { value: string }> }[] }[] } }>(
    `${env.commonsUrl()}/w/api.php?${new URLSearchParams({ action: "query", titles: `File:${file}`, prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "960", formatversion: "2", format: "json" })}`,
  );
  const i = data.query?.pages?.[0]?.imageinfo?.[0];
  if (!i) return null;
  const plain = (h?: string) => h?.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&#0?39;|&quot;/g, "'").replace(/\s+/g, " ").trim().slice(0, 160) || null;
  return { url: i.thumburl ?? i.url ?? null, source: i.descriptionurl ?? null, credit: plain(i.extmetadata?.Artist?.value), license: plain(i.extmetadata?.LicenseShortName?.value) };
}

const lb = () => (env.lbToken() ? { authorization: `Token ${env.lbToken()}` } : {});

export type LbTrack = { recording_mbid: string; recording_name: string; release_name?: string | null; length?: number | null; total_listen_count?: number | null };
/** O ListenBrainz exige token neste endereço. Sem um configurado, paramos de insistir por uma hora. */
let tracksLockedUntil = 0;

export async function topTracks(mbid: string): Promise<LbTrack[]> {
  if (!env.lbToken() && Date.now() < tracksLockedUntil) return [];
  try {
    const r = await getJson<LbTrack[]>(`${env.lbUrl()}/popularity/top-recordings-for-artist/${mbid}`, { timeout: 8000, ...lb() });
    return Array.isArray(r) ? r : [];
  } catch (e) {
    if (e instanceof NotFound) return [];
    // Falta de configuração não é falha passageira: o perfil fica completo sem esta parte.
    if (!env.lbToken() && (e as { status?: number }).status === 401) {
      tracksLockedUntil = Date.now() + 3600_000;
      console.warn("[sonora] principais músicas desligadas: configure LISTENBRAINZ_TOKEN.");
      return [];
    }
    throw e;
  }
}

const SIMILAR_ALGORITHM = "session_based_days_7500_session_300_contribution_5_threshold_10_limit_100_filter_True_skip_30";
export type SimilarArtist = { mbid: string; name: string; comment: string | null; type: string | null; score: number };

/** Artistas ouvidos nas mesmas sessões, do mais ao menos próximo. Não exige token. */
export async function similarArtists(mbid: string): Promise<SimilarArtist[]> {
  type Row = { artist_mbid?: string; name?: string; comment?: string | null; type?: string | null; score?: number };
  try {
    const r = await getJson<Row[]>(`${env.lbLabsUrl()}/similar-artists/json?${new URLSearchParams({ artist_mbids: mbid, algorithm: SIMILAR_ALGORITHM })}`, { timeout: 6000 });
    return (Array.isArray(r) ? r : [])
      .filter((a): a is Row & { artist_mbid: string; name: string } => !!a.artist_mbid && !!a.name && a.artist_mbid !== mbid)
      .map((a) => ({ mbid: a.artist_mbid, name: a.name, comment: a.comment || null, type: a.type ?? null, score: Number(a.score) || 0 }))
      .sort((x, y) => y.score - x.score);
  } catch (e) {
    if (e instanceof NotFound) return [];
    throw e;
  }
}

async function sitewide(count: number, range: "month" | "year" | "all_time") {
  const r = await getJson<{ payload?: { artists?: { artist_mbid: string | null; artist_name: string; listen_count: number }[] } }>(
    `${env.lbUrl()}/stats/sitewide/artists?${new URLSearchParams({ range, count: String(count) })}`,
    lb(),
  );
  return (r.payload?.artists ?? []).filter((a) => a.artist_mbid).map((a) => ({ mbid: a.artist_mbid!, name: a.artist_name, listens: a.listen_count }));
}

/** Mais ouvidos do mês. Na virada do mês a estatística pode estar vazia; aí valem o ano e o histórico. */
export async function sitewideArtists(count: number) {
  for (const range of ["month", "year", "all_time"] as const) {
    const list = await sitewide(count, range);
    if (list.length) return list;
  }
  return [];
}
