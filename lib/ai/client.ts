import "server-only";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { z } from "zod";
import { env, hasAI } from "@/lib/env";
import { AppError } from "@/lib/errors";

let client: OpenAI | undefined;
function openai() {
  if (!hasAI()) throw new AppError("A inteligência artificial ainda não foi configurada neste servidor.", 503, "sem_ia");
  client ??= new OpenAI({ apiKey: env.openaiKey(), timeout: 110_000, maxRetries: 1 });
  return client;
}

/** Chama o modelo e devolve um objeto já validado pelo schema. */
export async function structured<S extends z.ZodType>(args: { schema: S; name: string; model: string; instructions: string; input: string }): Promise<z.infer<S>> {
  let res;
  try {
    res = await openai().responses.parse({
      model: args.model,
      input: [
        { role: "system", content: args.instructions },
        { role: "user", content: args.input },
      ],
      text: { format: zodTextFormat(args.schema, args.name) },
      max_output_tokens: 16_000,
      store: false,
    });
  } catch (e) {
    if (e instanceof AppError) throw e;
    if (e instanceof OpenAI.APIConnectionTimeoutError) throw new AppError("A IA demorou demais para responder. Tente de novo.", 504, "ia_lenta");
    if (e instanceof OpenAI.APIError) {
      console.error("[sonora] OpenAI:", e.status, e.message);
      if (e.status === 429) throw new AppError("A IA está sem capacidade agora. Tente de novo em um minuto.", 503, "ia_cheia");
      if (e.status === 401 || e.status === 403) throw new AppError("A chave da IA foi recusada. Quem administra o site precisa revisá-la.", 503, "ia_chave");
      throw new AppError("A IA não conseguiu responder. Tente de novo.", 502, "ia_erro");
    }
    console.error("[sonora] resposta da IA fora do formato:", e);
    throw new AppError("A IA devolveu uma resposta incompleta. Tente de novo.", 502, "ia_formato");
  }
  const refused = res.output.some((o) => o.type === "message" && o.content.some((c) => c.type === "refusal"));
  if (refused) throw new AppError("A IA recusou este pedido. Ajuste o tema ou a descrição e tente de novo.", 422, "ia_recusa");
  if (res.status !== "completed" || !res.output_parsed) throw new AppError("A IA devolveu uma resposta incompleta. Tente de novo.", 502, "ia_formato");
  return res.output_parsed as z.infer<S>;
}

/** Categorias que impedem o uso. Violência ou tristeza como tema artístico não bloqueiam. */
const BLOCKING = ["sexual/minors", "hate/threatening", "harassment/threatening", "self-harm/instructions", "self-harm/intent", "illicit/violent"] as const;

export async function assertAllowed(text: string, what: string) {
  if (!text.trim() || !hasAI()) return;
  let flagged = false;
  try {
    const r = await openai().moderations.create({ model: "omni-moderation-latest", input: text.slice(0, 12_000) });
    const c = r.results[0]?.categories as unknown as Record<string, boolean> | undefined;
    flagged = BLOCKING.some((k) => c?.[k]);
  } catch (e) {
    console.error("[sonora] moderação:", (e as Error).message);
    throw new AppError("Não foi possível verificar o texto agora. Tente de novo em instantes.", 503, "moderacao");
  }
  if (flagged) throw new AppError(`${what} contém conteúdo que não é permitido na SONORA. Revise o texto e tente de novo.`, 422, "conteudo");
}
