import { after } from "next/server";
import { assertAllowed } from "@/lib/ai/client";
import { audioProvider } from "@/lib/audio";
import { audioBrief } from "@/lib/audio/brief";
import { englishStyles } from "@/lib/audio/localize";
import { AppError, toResponse, userMessage } from "@/lib/errors";
import { spend } from "@/lib/limits";
import { getProject } from "@/lib/projects";
import { adminClient, requireViewer } from "@/lib/supabase/server";

export const maxDuration = 300;
type Ctx = { params: Promise<{ id: string }> };
const STUCK_MS = 6 * 60_000;

/** Situação da última produção, com link temporário para ouvir quando estiver pronta. */
export async function GET(_: Request, { params }: Ctx) {
  try {
    await requireViewer();
    const p = await getProject((await params).id);
    const db = adminClient();
    const { data: job } = await db.from("audio_jobs").select("*").eq("project_id", p.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!job) return Response.json({ job: null });
    if (job.status === "processando" && Date.now() - Date.parse(job.created_at) > STUCK_MS) return Response.json({ job: { status: "erro", error: "A produção foi interrompida. Tente de novo.", createdAt: job.created_at } });
    let url: string | null = null;
    if (job.status === "pronto") {
      const signed = await db.storage.from("audio").createSignedUrl(job.storage_path, 3600);
      url = signed.data?.signedUrl ?? null;
    }
    return Response.json({ job: { status: job.status, error: job.error, createdAt: job.created_at, url } });
  } catch (e) {
    return toResponse(e);
  }
}

export async function POST(_: Request, { params }: Ctx) {
  try {
    const viewer = await requireViewer();
    const provider = audioProvider();
    if (!provider) throw new AppError("Nenhum serviço de geração de áudio está ligado a este servidor.", 503, "sem_audio");
    const p = await getProject((await params).id);
    const brief = audioBrief(p.blocks, p.proposal, p.artists.map((a) => a.name));
    if (!brief.trechos.some((t) => t.linhas.length)) throw new AppError("Escreva a letra antes de produzir o áudio.");
    await assertAllowed(p.blocks.map((b) => b.texto).join("\n"), "A letra");
    const db = adminClient();
    const { data: running } = await db.from("audio_jobs").select("id").eq("project_id", p.id).eq("status", "processando").gt("created_at", new Date(Date.now() - STUCK_MS).toISOString()).limit(1);
    if (running?.length) throw new AppError("Esta música já está sendo produzida.", 409);
    const refund = await spend(viewer.id, "AUDIO");
    const { data: job, error } = await db.from("audio_jobs").insert({ project_id: p.id, user_id: viewer.id, provider: provider.id }).select("id").single();
    if (error) {
      await refund();
      throw error;
    }
    after(async () => {
      const finish = (f: object) => db.from("audio_jobs").update({ ...f, updated_at: new Date().toISOString() }).eq("id", job.id);
      try {
        const audio = await provider.generate(await englishStyles(brief));
        const path = `${viewer.id}/${p.id}/${job.id}.${audio.extension}`;
        const up = await db.storage.from("audio").upload(path, audio.data, { contentType: audio.contentType });
        if (up.error) throw up.error;
        await finish({ status: "pronto", storage_path: path });
      } catch (e) {
        await refund().catch(() => {});
        await finish({ status: "erro", error: userMessage(e) });
      }
    });
    return Response.json({ job: { status: "processando", createdAt: new Date().toISOString(), url: null, error: null } }, { status: 202 });
  } catch (e) {
    return toResponse(e);
  }
}
