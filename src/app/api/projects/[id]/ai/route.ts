import { z } from "zod";
import { assertAllowed } from "@/lib/ai/client";
import { alternateVersion, newChoruses, rewriteBlock, suggestTitles, type Draft } from "@/lib/ai/compose";
import { AppError, toResponse } from "@/lib/errors";
import { spend } from "@/lib/limits";
import { blocksSchema, proposalSchema } from "@/lib/music/song";
import { getProject, snapshot, writeDraft } from "@/lib/projects";
import { requireViewer } from "@/lib/supabase/server";

export const maxDuration = 180;

const schema = z.object({
  op: z.enum(["trecho", "refroes", "titulos", "versao"]),
  blockId: z.string().max(40).optional(),
  instruction: z.string().trim().max(600).default(""),
  // o que está na tela agora, que pode estar à frente do que foi salvo
  draft: z.object({ title: z.string().trim().min(1).max(160), blocks: blocksSchema, proposal: proposalSchema }),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await requireViewer();
    const { id } = await params;
    const body = schema.safeParse(await req.json().catch(() => null));
    if (!body.success) throw new AppError("Pedido inválido. Recarregue a página e tente de novo.");
    const { op, blockId, instruction, draft } = body.data;
    const project = await getProject(id);
    await assertAllowed(instruction, "O pedido");
    const d: Draft = { ...draft, options: project.options, names: project.artists.map((a) => a.name) };
    const refund = await spend(viewer.id, op === "versao" ? "COMPOSE" : "EDIT");
    try {
      if (op === "trecho") {
        const block = draft.blocks.find((b) => b.id === blockId);
        if (!block) throw new AppError("Trecho não encontrado.", 404);
        return Response.json({ trecho: await rewriteBlock(d, block, instruction) });
      }
      if (op === "refroes") return Response.json({ opcoes: await newChoruses(d, instruction) });
      if (op === "titulos") return Response.json({ titulos: await suggestTitles(d) });

      const song = await alternateVersion(d, instruction);
      // Guarda o que havia antes e só então troca pela versão nova.
      await writeDraft(id, draft);
      await snapshot(id, "Antes da versão alternativa");
      const next = { title: song.titulo, blocks: song.blocks, proposal: draft.proposal };
      await writeDraft(id, next);
      await snapshot(id, "Versão alternativa");
      return Response.json({ versao: next });
    } catch (e) {
      await refund();
      throw e;
    }
  } catch (e) {
    return toResponse(e);
  }
}
