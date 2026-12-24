/** Dimensões do DNA Musical. Cada uma vai de 0 a 100. A ordem é fixa: ela define os harmônicos da onda. */
export const DIMENSIONS = [
  { id: "energia", nome: "Energia", min: "calmo", max: "explosivo" },
  { id: "danca", nome: "Dança", min: "para ouvir", max: "para dançar" },
  { id: "organico", nome: "Som orgânico", min: "eletrônico", max: "acústico" },
  { id: "graves", nome: "Peso dos graves", min: "leve", max: "pesado" },
  { id: "melodia", nome: "Melodia", min: "falada", max: "cantada" },
  { id: "harmonia", nome: "Harmonia", min: "direta", max: "rica" },
  { id: "palavra", nome: "Densidade da letra", min: "poucas palavras", max: "muitas palavras" },
  { id: "introspeccao", nome: "Introspecção", min: "coletivo", max: "interior" },
  { id: "experimentacao", nome: "Experimentação", min: "tradicional", max: "experimental" },
  { id: "aspereza", nome: "Aspereza", min: "limpo", max: "distorcido" },
] as const;

export type DimensionId = (typeof DIMENSIONS)[number]["id"];
/** Dez valores de 0 a 100, na ordem de DIMENSIONS. */
export type Vector = number[];

export const TRAITS = [
  { id: "ritmo", nome: "Ritmo" },
  { id: "instrumentos", nome: "Instrumentação" },
  { id: "atmosfera", nome: "Atmosfera" },
  { id: "composicao", nome: "Composição" },
  { id: "tematicas", nome: "Temáticas" },
  { id: "melodia", nome: "Melodia e harmonia" },
  { id: "culturais", nome: "Influências culturais" },
] as const;
export type TraitId = (typeof TRAITS)[number]["id"];

export type MusicalDNA = {
  /** generos: calculado a partir dos gêneros catalogados. ia: refinado por modelo de linguagem. */
  fonte: "generos" | "ia";
  vetor: Vector;
  bpm: { min: number; tipico: number; max: number };
  generos: { nome: string; peso: number }[];
  subgeneros: string[];
  tracos: Record<TraitId, string[]>;
  contexto: string | null;
  /** A IA já avaliou e não reconheceu o artista: a estimativa por gêneros é definitiva. */
  revisado?: boolean;
};

export const isFinalDna = (d: MusicalDNA | null) => !!d && (d.fonte === "ia" || !!d.revisado);

export type MixArtist = { mbid: string; name: string; weight: number; dna: MusicalDNA };
