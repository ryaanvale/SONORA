import { assertAllowed } from "@/lib/ai/client";
import { writeSong } from "@/lib/ai/compose";
import { conceiveCached, conceptKey, loadMix } from "@/lib/ai/mix";
import { dropCache } from "@/lib/catalog/http";
import { hasAI } from "@/lib/env";
import { AppError, toResponse, userMessage } from "@/lib/errors";
import { spend } from "@/lib/limits";
import { mixRequestSchema, proposalSchema } from "@/lib/music/song";
import { adminClient, requireViewer, userClient } from "@/lib/supabase/server";

export const maxDuration = 300;

/**
 * Compõe uma música. Responde em NDJSON: uma linha por etapa, para a tela
 * mostrar o andamento real, e uma última linha com o projeto salvo.
 */
export async function POST(req: Request) {
  try {
    const viewer = await requireViewer();
    if (!hasAI()) throw new AppError("A inteligência artificial ainda não foi configurada neste servidor.", 503, "sem_ia");
    const body = mixRequestSchema.safeParse(await req.json().catch(() => null));
    if (!body.success) throw new AppError(body.error.issues[0]?.message ?? "Pedido inválido.");
    const { artists, options } = body.data;
    await assertAllowed(`${options.tema}\n${options.generoPersonalizado}\n${options.descricao}`, "A descrição");
    const db = await userClient(); // antes do stream: cookies() precisa do contexto da requisição
    const refund = await spend(viewer.id, "COMPOSE");

    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(ctrl) {
        const send = (o: object) => {
          try {
            ctrl.enqueue(enc.encode(`${JSON.stringify(o)}\n`));
          } catch {
            /* a pessoa saiu da página; o trabalho continua e fica salvo no estúdio */
          }
        };
        try {
          send({ etapa: "dna" });
          const mix = await loadMix(artists);
          send({ etapa: "identidade" });
          const { concept } = await conceiveCached(viewer.id, mix, options);
          send({ etapa: "letra", identidade: concept.identidade, bpm: concept.bpm });
          const names = mix.map((m) => m.name);
          const song = await writeSong(concept, options, names);
          send({ etapa: "salvando" });

          const key = mix.map((m) => m.mbid).sort().join("+");
          const label = mix.map((m) => m.name).sort((a, b) => a.localeCompare(b, "pt")).join(" + ");
          const combo = await adminClient().rpc("register_combination", { p_key: key, p_label: label, p_mbids: mix.map((m) => m.mbid) });
          if (combo.error) console.error("[sonora] combinação:", combo.error.message);

          const { data: id, error } = await db.rpc("create_project", {
            p_title: song.titulo,
            p_artists: mix.map((m) => ({ mbid: m.mbid, name: m.name, weight: m.weight, vector: m.dna.vetor })),
            p_options: options,
            p_proposal: proposalSchema.parse(concept), // guarda só os campos da proposta
            p_blocks: song.blocks,
            p_combination: combo.data ?? null,
            p_label: "Primeira versão",
          });
          if (error) throw error;
          await dropCache(conceptKey(viewer.id, artists, options)); // o próximo pedido igual gera uma ideia nova
          send({ etapa: "pronto", id });
        } catch (e) {
          await refund().catch(() => {});
          send({ erro: userMessage(e) });
        } finally {
          try {
            ctrl.close();
          } catch {}
        }
      },
    });
    return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
  } catch (e) {
    return toResponse(e);
  }
}
