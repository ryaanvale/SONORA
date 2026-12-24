import "server-only";

const v = (name: string) => process.env[name]?.trim() || undefined;

export const env = {
  supabaseUrl: () => v("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseKey: () => v("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
  supabaseSecret: () => v("SUPABASE_SECRET_KEY"),
  siteUrl: () => (v("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000").replace(/\/$/, ""),
  openaiKey: () => v("OPENAI_API_KEY"),
  modelLyrics: () => v("OPENAI_MODEL_LYRICS") ?? "gpt-6.2-sol",
  modelAnalysis: () => v("OPENAI_MODEL_ANALYSIS") ?? "gpt-6.1-terra",
  elevenKey: () => v("ELEVENLABS_API_KEY"),
  elevenModel: () => v("ELEVENLABS_MUSIC_MODEL") ?? "music_v2",
  elevenUrl: () => v("ELEVENLABS_BASE_URL") ?? "https://api.elevenlabs.io",
  mbContact: () => v("MUSICBRAINZ_CONTACT"),
  // Trocáveis para usar um espelho próprio do MusicBrainz ou serviços de teste
  lbToken: () => v("LISTENBRAINZ_TOKEN"),
  mbUrl: () => v("MUSICBRAINZ_BASE_URL") ?? "https://musicbrainz.org/ws/2",
  mbInterval: () => Number(v("MUSICBRAINZ_INTERVAL_MS") ?? 1100),
  lbUrl: () => v("LISTENBRAINZ_BASE_URL") ?? "https://api.listenbrainz.org/1",
  // API experimental do ListenBrainz: único lugar com artistas similares por escuta
  lbLabsUrl: () => v("LISTENBRAINZ_LABS_BASE_URL") ?? "https://labs.api.listenbrainz.org",
  wikidataUrl: () => v("WIKIDATA_BASE_URL") ?? "https://www.wikidata.org",
  sparqlUrl: () => v("WIKIDATA_SPARQL_URL") ?? "https://query.wikidata.org/sparql",
  wikipediaUrl: (lang: string) => v("WIKIPEDIA_BASE_URL") ?? `https://${lang}.wikipedia.org`,
  commonsUrl: () => v("COMMONS_BASE_URL") ?? "https://commons.wikimedia.org",
  limit: (name: "COMPOSE" | "EDIT" | "DNA" | "AUDIO", fallback: number) => {
    const n = Number(v(`LIMIT_${name}`));
    return Number.isFinite(n) && n > 0 ? n : fallback;
  },
};

export const hasDatabase = () => !!(env.supabaseUrl() && env.supabaseKey());
export const hasAdmin = () => hasDatabase() && !!env.supabaseSecret();
export const hasAI = () => !!env.openaiKey();
export const hasAudio = () => !!env.elevenKey() && hasAdmin();
