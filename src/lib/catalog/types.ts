export type ArtistCard = {
  mbid: string;
  name: string;
  disambiguation: string | null;
  type: string | null;
  country: string | null;
  area: string | null;
  begin: string | null;
  end: string | null;
  tags: string[];
  imageUrl: string | null;
};

export type Artist = ArtistCard & {
  sortName: string | null;
  ended: boolean;
  activeFrom: number | null;
  activeTo: number | null;
  bio: string | null;
  bioUrl: string | null;
  bioLang: string | null;
  imageCredit: string | null;
  imageLicense: string | null;
  imageSourceUrl: string | null;
  instruments: string[];
  influences: { name: string; wikidata: string }[];
  links: { tipo: string; url: string }[];
  weightedTags: { name: string; count: number }[];
  albums: { mbid: string; title: string; primaryType: string | null; secondaryTypes: string[]; date: string | null }[];
  /** Quantos lançamentos existem no MusicBrainz; pode passar do que guardamos. */
  albumTotal: number;
  tracks: { mbid: string; title: string; release: string | null; lengthMs: number | null; listens: number }[];
  relations: { mbid: string; name: string; relation: string }[];
  /** Fontes que não responderam nesta leitura; a página avisa em vez de fingir que não há dados. */
  missing: string[];
};

export type SearchResult = {
  artists: ArtistCard[];
  total: number;
  pagina: number;
  porTracos: ArtistCard[];
  /** Como uma busca descritiva foi entendida. */
  leitura: string | null;
  /** Oferta de buscar pelo som quando o texto também é nome de artista. */
  sugestao: { genero: string; pais: string; decada: string; texto: string } | null;
  /** Nada tinha a grafia exata; estes são nomes parecidos. */
  aproximada: boolean;
  /** O MusicBrainz não respondeu; estes vêm só do catálogo local. */
  parcial: boolean;
};
