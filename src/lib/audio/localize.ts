import "server-only";
import { z } from "zod";
import { structured } from "@/lib/ai/client";
import { env, hasAI } from "@/lib/env";
import type { AudioBrief } from "./brief";

const schema = z.object({ estilos: z.array(z.string()), trechos: z.array(z.array(z.string())) });

/** Serviços de música entendem melhor etiquetas de estilo em inglês. A letra não é tocada. */
export async function englishStyles(brief: AudioBrief): Promise<AudioBrief> {
  if (!hasAI()) return brief;
  try {
    const r = await structured({
      schema, name: "estilos_em_ingles", model: env.modelAnalysis(),
      instructions: "Converta indicações musicais do português para etiquetas curtas de produção em inglês (gênero, instrumento, groove, dinâmica, timbre). Até 8 palavras por etiqueta. Em \"estilos\", devolva 6 ou 7 etiquetas gerais. Em \"trechos\", devolva uma lista para cada trecho, na mesma ordem e quantidade recebida, com 1 a 4 etiquetas. Nunca cite pessoas, bandas ou músicas.",
      input: JSON.stringify({ estilos: brief.estilos, trechos: brief.trechos.map((t) => ({ nome: t.nome, indicacao: t.estilos })) }),
    });
    if (r.trechos.length !== brief.trechos.length || !r.estilos.length) return brief;
    const short = (xs: string[], n: number) => xs.map((x) => x.trim().slice(0, 100)).filter(Boolean).slice(0, n);
    return { ...brief, estilos: short(r.estilos, 7), trechos: brief.trechos.map((t, i) => ({ ...t, estilos: short(r.trechos[i], 4) })) };
  } catch (e) {
    console.error("[sonora] estilos em inglês:", (e as Error).message);
    return brief; // o serviço também aceita português, com menos precisão
  }
}
