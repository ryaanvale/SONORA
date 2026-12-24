import { z } from "zod";
import { assertAllowed } from "@/lib/ai/client";
import { AppError, toResponse } from "@/lib/errors";
import { coverSchema } from "@/lib/music/song";
import { getProject } from "@/lib/projects";
import { adminClient, requireViewer } from "@/lib/supabase/server";

const schema = z.object({ projectId: z.guid(), visibility: z.enum(["publica", "link"]), cover: coverSchema });

/** Publica (ou atualiza) uma cópia da música. Edições futuras no estúdio não mudam o que foi publicado. */
export async function POST(req: Request) {
  try {
    const viewer = await requireViewer();
    const body = schema.safeParse(await req.json().catch(() => null));
    if (!body.success) throw new AppError("Pedido inválido.");
    const p = await getProject(body.data.projectId);
    await assertAllowed(`${p.title}\n${p.proposal.identidade}\n${p.blocks.map((b) => b.texto).join("\n")}`, "A letra");
    const { data, error } = await adminClient()
      .from("publications")
      .upsert(
        { project_id: p.id, combination_id: p.combinationId, author_id: viewer.id, visibility: body.data.visibility, title: p.title, identity: p.proposal.identidade, artists: p.artists, blocks: p.blocks, bpm: p.proposal.bpm, cover: body.data.cover },
        { onConflict: "project_id" },
      )
      .select("id")
      .single();
    if (error) throw error;
    return Response.json({ id: data.id });
  } catch (e) {
    return toResponse(e);
  }
}
