import { assertAllowed } from "@/lib/ai/client";
import { conceiveCached, loadMix } from "@/lib/ai/mix";
import { AppError, toResponse } from "@/lib/errors";
import { spend } from "@/lib/limits";
import { mixRequestSchema } from "@/lib/music/song";
import { requireViewer } from "@/lib/supabase/server";

export const maxDuration = 120;

/** Leitura da fusão feita pela IA, mostrada antes de gerar a letra. */
export async function POST(req: Request) {
  try {
    const viewer = await requireViewer();
    const body = mixRequestSchema.safeParse(await req.json().catch(() => null));
    if (!body.success) throw new AppError(body.error.issues[0]?.message ?? "Pedido inválido.");
    await assertAllowed(`${body.data.options.tema}\n${body.data.options.descricao}`, "A descrição");
    const refund = await spend(viewer.id, "DNA");
    try {
      const mix = await loadMix(body.data.artists);
      const { concept } = await conceiveCached(viewer.id, mix, body.data.options);
      return Response.json({ concept, dnas: Object.fromEntries(mix.map((m) => [m.mbid, m.dna])) });
    } catch (e) {
      await refund();
      throw e;
    }
  } catch (e) {
    return toResponse(e);
  }
}
