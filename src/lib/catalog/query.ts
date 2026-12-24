import { GENRES, MB_ALIASES, PT_ALIASES, searchTags } from "@/lib/music/genres";
import { COUNTRIES } from "./countries";

export type SearchFilters = { q: string; genero: string; pais: string; decada: string; tipo: string; pagina: number };

/** Sem acentos e em minúsculas, para comparar o que a pessoa digitou. */
export const strip = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const escapeLucene = (s: string) => s.replace(/([+\-!(){}[\]^"~*?:\\/]|&&|\|\|)/g, "\\$1");

// Nomes do MusicBrainz continuam específicos na busca; termos em português levam ao perfil.
const GENRE_WORDS: { word: string; id: string }[] = [
  ...GENRES.flatMap((g) => [{ word: strip(g.nome), id: g.id }, { word: strip(g.id), id: g.id }]),
  ...Object.entries(PT_ALIASES).map(([k, id]) => ({ word: strip(k), id })),
  ...Object.keys(MB_ALIASES).map((k) => ({ word: strip(k), id: k })),
].sort((a, b) => b.word.length - a.word.length);

const DEMONYMS: Record<string, string> = {
  brasileiro: "BR", brasileira: "BR", brasileiros: "BR", brasil: "BR", americano: "US", americana: "US", ingles: "GB", inglesa: "GB", britanico: "GB", britanica: "GB", frances: "FR", francesa: "FR", italiano: "IT", italiana: "IT", espanhol: "ES", espanhola: "ES",
  portugues: "PT", portuguesa: "PT", argentino: "AR", argentina: "AR", mexicano: "MX", mexicana: "MX", colombiano: "CO", colombiana: "CO", cubano: "CU", cubana: "CU", jamaicano: "JM", jamaicana: "JM", alemao: "DE", alema: "DE", japones: "JP", japonesa: "JP", coreano: "KR", coreana: "KR", nigeriano: "NG", nigeriana: "NG", angolano: "AO", angolana: "AO", islandes: "IS", islandesa: "IS", sueco: "SE", sueca: "SE", canadense: "CA", australiano: "AU", australiana: "AU", chileno: "CL", chilena: "CL",
  uruguaio: "UY", uruguaia: "UY", paraguaio: "PY", paraguaia: "PY", peruano: "PE", peruana: "PE", venezuelano: "VE", venezuelana: "VE", mocambicano: "MZ", mocambicana: "MZ", irlandes: "IE", irlandesa: "IE", escoces: "GB", escocesa: "GB", holandes: "NL", holandesa: "NL", belga: "BE", noruegues: "NO", norueguesa: "NO", russo: "RU", russa: "RU", grego: "GR", grega: "GR", indiano: "IN", indiana: "IN", chines: "CN", chinesa: "CN", austriaco: "AT", austriaca: "AT",
  eua: "US", usa: "US", inglaterra: "GB", escocia: "GB", holanda: "NL",
};

/** Aceita plural: "brasileiros", "inglesas", "japoneses". */
const demonym = (w: string) => DEMONYMS[w] ?? DEMONYMS[w.replace(/s$/, "")] ?? DEMONYMS[w.replace(/es$/, "")];

const FILLER = new Set(["de", "do", "da", "dos", "das", "com", "e", "anos", "musica", "artistas", "bandas", "cantores", "cantoras", "grupos"]);
const COUNTRY_WORDS = new Map(COUNTRIES.map((c) => [strip(c.nome).split(/[^a-z]+/).filter((w) => w && !FILLER.has(w)).join(" "), c.code]));

export type Interpretation = { genero?: string; pais?: string; decada?: string; resto: string };

/**
 * Lê uma busca em linguagem natural: "rock psicodélico brasileiro anos 70"
 * vira gênero, país e década. O que sobra é procurado nos traços do DNA.
 */
export function interpret(q: string): Interpretation {
  let s = ` ${strip(q).replace(/[^\p{L}\p{N}&+\- ]/gu, " ").replace(/\s+/g, " ")} `;
  const out: Interpretation = { resto: "" };

  const dec = s.match(/ (?:(?:anos|decada de|dos anos) )(19|20)?(\d)0s? /) ?? s.match(/ (19|20)(\d)0s /);
  const century = s.match(/ (?:do )?seculo (xviii|xix|18|19) /);
  if (dec) {
    const d = Number(dec[2]);
    // "anos 20" sem o século fica com o mais recente; "anos 1920" diz qual é.
    out.decada = String((dec[1] ? Number(dec[1]) * 100 : d <= 2 ? 2000 : 1900) + d * 10);
    s = s.replace(dec[0], " ");
  } else if (century) {
    out.decada = ["xix", "19"].includes(century[1]) ? "1800" : "1700";
    s = s.replace(century[0], " ");
  }
  for (const { word, id } of GENRE_WORDS) {
    if (s.includes(` ${word} `)) {
      out.genero = id;
      s = s.replace(` ${word} `, " ");
      break;
    }
  }
  const words = s.trim().split(" ").filter(Boolean);
  const rest: string[] = [];
  for (const w of words) {
    if (!out.pais && demonym(w)) out.pais = demonym(w);
    else if (!FILLER.has(w)) rest.push(w);
  }
  const country = COUNTRY_WORDS.get(rest.join(" "));
  if (country && !out.pais) {
    out.pais = country;
    rest.length = 0;
  }
  out.resto = rest.join(" ");
  return out;
}

/** Faixa de anos de início para grupos e pessoas. Antes de 1900, o filtro vale pelo século inteiro. */
export function eraRange(decada: string): { group: [number, number]; person: [number, number] } | null {
  if (!/^(1[5-9]|20)\d0$/.test(decada)) return null;
  const d = Number(decada);
  if (d < 1900) return { group: [d - 30, d + 75], person: [d - 30, d + 75] };
  return { group: [d - 4, d + 9], person: [d - 35, d - 10] };
}

/** Condição de época. Para pessoas, "begin" é o nascimento; estimamos a carreira começando entre 15 e 35 anos depois. */
export function eraClause(decada: string) {
  const r = eraRange(decada);
  if (!r) return "";
  if (Number(decada) < 1900) return `begin:[${r.person[0]} TO ${r.person[1]}]`;
  return `((type:group AND begin:[${r.group[0]} TO ${r.group[1]}]) OR (type:person AND begin:[${r.person[0]} TO ${r.person[1]}]))`;
}

export const eraLabel = (decada: string) => (decada === "1800" ? "século XIX" : decada === "1700" ? "século XVIII" : `anos ${decada}`);

export function genreClause(genre: string) {
  // Rock brasileiro não é um gênero do MusicBrainz: é rock feito no Brasil.
  if (genre === "brazilian rock") return '(tag:"rock" AND country:BR)';
  const tags = searchTags(genre).map((t) => `tag:"${escapeLucene(t)}"`);
  return tags.length > 1 ? `(${tags.join(" OR ")})` : tags[0];
}

export function filterClauses(f: Pick<SearchFilters, "genero" | "pais" | "decada" | "tipo">) {
  const c: string[] = [];
  if (f.genero) c.push(genreClause(f.genero));
  if (/^[A-Z]{2}$/.test(f.pais)) c.push(`country:${f.pais}`);
  if (f.decada) c.push(eraClause(f.decada));
  if (["person", "group", "orchestra", "choir"].includes(f.tipo)) c.push(`type:${f.tipo}`);
  return c.filter(Boolean);
}

/** Palavras para a consulta: sem pontuação solta e sem que "AND", "OR" e "NOT" digitados virem operadores. */
function searchTerms(q: string) {
  const all = q.trim().split(/\s+/);
  const words = all.filter((t) => /[\p{L}\p{N}]/u.test(t));
  return (words.length ? words : all).map((t) => (/^(AND|OR|NOT|TO)$/.test(t) ? t.toLowerCase() : t));
}

export function nameClause(q: string) {
  const phrase = escapeLucene(q.trim());
  const terms = searchTerms(q).map(escapeLucene).join(" AND ");
  return `(artist:"${phrase}"^4 OR alias:"${phrase}"^3 OR artist:(${terms})^2 OR alias:(${terms}))`;
}

/** Segunda tentativa para nomes digitados com erro: aceita uma ou duas letras trocadas por palavra. */
export function fuzzyClause(q: string) {
  const terms = searchTerms(q).filter((t) => t.length > 2).map((t) => `${escapeLucene(t)}~${t.length > 6 ? 2 : 1}`);
  return terms.length ? `(artist:(${terms.join(" AND ")}) OR alias:(${terms.join(" AND ")}))` : "";
}
