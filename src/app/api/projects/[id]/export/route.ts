import { AppError, toResponse } from "@/lib/errors";
import { songToText } from "@/lib/music/song";
import { songPdf } from "@/lib/pdf";
import { getProject } from "@/lib/projects";
import { requireViewer } from "@/lib/supabase/server";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireViewer();
    const p = await getProject((await params).id);
    const format = new URL(req.url).searchParams.get("formato");
    const base = p.title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "musica";
    const headers = (type: string, ext: string) => ({ "Content-Type": type, "Content-Disposition": `attachment; filename="${base}.${ext}"`, "Cache-Control": "no-store" });
    if (format === "txt") return new Response(`\uFEFF${songToText(p.title, p.artists, p.proposal, p.blocks)}`, { headers: headers("text/plain; charset=utf-8", "txt") });
    if (format === "pdf") return new Response(Buffer.from(await songPdf(p)), { headers: headers("application/pdf", "pdf") });
    throw new AppError("Escolha PDF ou TXT.");
  } catch (e) {
    return toResponse(e);
  }
}
