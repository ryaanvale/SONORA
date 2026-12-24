import "server-only";
import { z } from "zod";
import { countryName } from "@/lib/catalog/countries";
import type { Artist } from "@/lib/catalog/types";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { clamp } from "@/lib/music/dna";
import { DIMENSIONS, TRAITS, type DimensionId, type MusicalDNA, type TraitId } from "@/lib/music/types";
import { structured } from "./client";

const num = z.number();
const list = z.array(z.string());
const schema = z.object({
  reconhecido: z.boolean(),
  dimensoes: z.object(Object.fromEntries(DIMENSIONS.map((d) => [d.id, num])) as Record<DimensionId, typeof num>),
  bpm: z.object({ min: num, tipico: num, max: num }),
  generos: z.array(z.object({ nome: z.string(), peso: num })),
  tracos: z.object(Object.fromEntries(TRAITS.map((t) => [t.id, list])) as Record<TraitId, typeof list>),
  contexto: z.string(),
});

const INSTRUCTIONS = `Você é musicólogo da SONORA. Sua tarefa é descrever o DNA MUSICAL de um artista real para que ele possa ser combinado com outros.

Regras:
- Trabalhe a partir dos metadados fornecidos e do que é amplamente documentado sobre a obra. Não invente discos, datas, prêmios nem fatos biográficos.
- "reconhecido" é false quando você não tem conhecimento confiável sobre a obra deste artista específico (homônimos contam como não reconhecido). Nesse caso, fique colado nos gêneros fornecidos.
- Descreva características musicais gerais: gênero, ritmo, instrumentação, atmosfera, recursos de composição, temas. Nunca cite versos, títulos de músicas, bordões ou nomes de pessoas. Não descreva o timbre pessoal da voz nem como imitá-lo.
- Procure o que DISTINGUE este artista dentro do gênero. "guitarra elétrica" é pouco; "rock de três acordes cruzado com baião" ajuda a fundir.
- Cada lista de traços tem de 4 a 6 itens, do mais ao menos característico, cada um com no máximo 6 palavras, em português, em minúsculas (menos nomes próprios de lugares e movimentos).
- "generos": de 1 a 5 gêneros em português, pesos de 0 a 100 somando 100. Use os nomes usuais no Brasil ("Rock psicodélico", "Trap", "MPB").
- "contexto": 2 a 3 frases sobre o momento histórico e cultural em que a obra surgiu. Se não for reconhecido, uma frase apenas sobre o gênero.

Dimensões, de 0 a 100:
${DIMENSIONS.map((d) => `- ${d.id}: ${d.nome}. 0 = ${d.min}, 100 = ${d.max}.`).join("\n")}
Use a escala toda. Valores todos perto de 50 tornam a fusão inútil.`;

export async function refineDna(artist: Artist, base: MusicalDNA | null): Promise<MusicalDNA> {
  const facts = {
    nome: artist.name,
    distincao: artist.disambiguation,
    tipo: artist.type,
    pais: countryName(artist.country),
    atividade: [artist.activeFrom ?? artist.begin, artist.activeTo ?? artist.end],
    generos_catalogados: artist.weightedTags,
    instrumentos: artist.instruments,
    influencias: artist.influences.map((i) => i.name),
    biografia: artist.bio?.slice(0, 1200) ?? null,
    estimativa_pelos_generos: base && { dimensoes: Object.fromEntries(DIMENSIONS.map((d, i) => [d.id, base.vetor[i]])), bpm: base.bpm },
  };
  const r = await structured({ schema, name: "dna_musical", model: env.modelAnalysis(), instructions: INSTRUCTIONS, input: JSON.stringify(facts) });
  if (!r.reconhecido) {
    if (base) return { ...base, revisado: true };
    throw new AppError(`Não há informação musical suficiente sobre ${artist.name} para montar o DNA. Escolha outra referência.`, 422, "sem_dna");
  }
  const sum = r.generos.reduce((s, g) => s + Math.max(0, g.peso), 0) || 1;
  const tipico = Math.round(clamp(r.bpm.tipico, 40, 220));
  const clean = (xs: string[], n: number) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))].slice(0, n);
  return {
    fonte: "ia",
    vetor: DIMENSIONS.map((d) => Math.round(clamp(r.dimensoes[d.id]))),
    bpm: { min: Math.round(clamp(Math.min(r.bpm.min, tipico), 40, 220)), tipico, max: Math.round(clamp(Math.max(r.bpm.max, tipico), 40, 220)) },
    generos: r.generos.filter((g) => g.nome.trim()).slice(0, 5).map((g) => ({ nome: g.nome.trim(), peso: Math.round((Math.max(0, g.peso) / sum) * 100) })),
    subgeneros: base?.subgeneros ?? [],
    tracos: Object.fromEntries(TRAITS.map(({ id }) => [id, clean(r.tracos[id], 6)])) as Record<TraitId, string[]>,
    contexto: r.contexto.trim() || null,
  };
}
