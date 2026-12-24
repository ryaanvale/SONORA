import { z } from "zod";
import { MAX_ARTISTS, MIN_ARTISTS } from "./fusion";
import { DIMENSIONS } from "./types";

export const THEMES = ["Amor", "Relacionamento", "Saudade", "Filosofia", "Liberdade", "Dinheiro", "Vida urbana", "Superação", "Política", "Espiritualidade", "Reflexão existencial", "Festa", "Melancolia", "Sociedade"];
export const MOODS = ["Alegre", "Triste", "Sombrio", "Nostálgico", "Romântico", "Agressivo", "Reflexivo", "Épico", "Psicodélico", "Energético"];
export const LANGUAGES = ["Português", "Inglês", "Espanhol", "Francês", "Italiano"];

export const BLOCK_TYPES = {
  introducao: "Introdução",
  verso1: "Verso 1",
  pre_refrao: "Pré-refrão",
  refrao: "Refrão",
  verso2: "Verso 2",
  ponte: "Ponte",
  refrao_final: "Refrão final",
  encerramento: "Encerramento",
  extra: "Trecho livre",
} as const;
export type BlockType = keyof typeof BLOCK_TYPES;
/** Ordem obrigatória de uma composição completa. */
export const FULL_STRUCTURE: BlockType[] = ["introducao", "verso1", "pre_refrao", "refrao", "verso2", "ponte", "refrao_final", "encerramento"];

export const optionsSchema = z.object({
  genero: z.enum(["auto", "primeiro", "segundo", "equilibrado", "personalizado"]),
  generoPersonalizado: z.string().trim().max(80),
  tema: z.string().trim().max(120),
  clima: z.string().trim().max(40),
  ritmo: z.enum(["livre", "lento", "moderado", "acelerado"]),
  idioma: z.string().trim().min(2).max(40),
  descricao: z.string().trim().max(1200),
});
export type SongOptions = z.infer<typeof optionsSchema>;
export const DEFAULT_OPTIONS: SongOptions = { genero: "auto", generoPersonalizado: "", tema: "", clima: "", ritmo: "livre", idioma: "Português", descricao: "" };

export const mixRequestSchema = z.object({
  artists: z
    .array(z.object({ mbid: z.guid(), weight: z.number().int().min(1).max(99) }))
    .min(MIN_ARTISTS)
    .max(MAX_ARTISTS)
    .refine((a) => a.reduce((s, x) => s + x.weight, 0) === 100, "As influências precisam somar 100%.")
    .refine((a) => new Set(a.map((x) => x.mbid)).size === a.length, "O mesmo artista foi escolhido duas vezes."),
  options: optionsSchema,
});

export const blockSchema = z.object({
  id: z.string().min(1).max(40),
  tipo: z.enum(Object.keys(BLOCK_TYPES) as [BlockType, ...BlockType[]]),
  texto: z.string().max(4000),
  direcao: z.string().max(400),
});
export type Block = z.infer<typeof blockSchema>;
export const blocksSchema = z.array(blockSchema).min(1).max(24);

export const proposalSchema = z.object({
  identidade: z.string().trim().min(1).max(200),
  bpm: z.number().int().min(40).max(220),
  tonalidade: z.string().trim().max(60),
  atmosfera: z.string().trim().max(700),
  instrumentacao: z.array(z.string().trim().min(1).max(80)).max(14),
  ritmo: z.string().trim().max(500),
  arranjo: z.string().trim().max(1200),
  narrativa: z.string().trim().max(1200),
  vetor: z.array(z.number().min(0).max(100)).length(DIMENSIONS.length),
});
export type Proposal = z.infer<typeof proposalSchema>;

export const projectArtistSchema = z.object({ mbid: z.guid(), name: z.string(), weight: z.number(), vector: z.array(z.number()) });
export type ProjectArtist = z.infer<typeof projectArtistSchema>;

export const coverSchema = z.object({
  paleta: z.number().int().min(0).max(5),
  forma: z.enum(["ondas", "sulcos", "espectro", "interferencia"]),
  semente: z.number().int().min(0).max(99999),
});
export type Cover = z.infer<typeof coverSchema>;

export function songToText(title: string, artists: { name: string; weight: number }[], p: Pick<Proposal, "identidade" | "bpm">, blocks: Block[]) {
  const head = [title, "", `Identidade: ${p.identidade}`, `Andamento: ${p.bpm} BPM`, `Referências: ${artists.map((a) => `${a.name} ${a.weight}%`).join(", ")}`];
  const body = blocks.flatMap((b) => ["", `[${BLOCK_TYPES[b.tipo]}]`, b.texto.trim()]);
  return [...head, ...body, "", "Letra criada na SONORA com auxílio de inteligência artificial.", ""].join("\n");
}
