"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAllowed } from "@/lib/ai/client";
import { getArtist } from "@/lib/catalog";
import { AppError, userMessage } from "@/lib/errors";
import { throttleByIp } from "@/lib/limits";
import { blocksSchema, proposalSchema } from "@/lib/music/song";
import { getProject, snapshot, writeDraft } from "@/lib/projects";
import { adminClient, requireViewer, userClient } from "@/lib/supabase/server";

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; code?: string };

async function run<T extends object>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, ...(await fn()) };
  } catch (e) {
    return { ok: false, error: userMessage(e), code: e instanceof AppError ? e.code : undefined };
  }
}
const id = z.guid();

/** Liga ou desliga uma relação (curtir, salvar, seguir, favoritar). O RLS confere a autoria. */
async function toggle(table: string, row: Record<string, string>, on: boolean) {
  const db = await userClient();
  if (on) {
    const { error } = await db.from(table).insert(row as never);
    if (error && error.code !== "23505") throw error;
  } else {
    let q = db.from(table).delete();
    for (const [k, v] of Object.entries(row)) q = q.eq(k, v);
    const { error } = await q;
    if (error) throw error;
  }
}

export const favoriteArtist = async (mbid: string, on: boolean) =>
  run(async () => {
    const v = await requireViewer();
    const artist = await getArtist(id.parse(mbid)); // garante que o artista está no banco
    await toggle("favorite_artists", { user_id: v.id, artist_mbid: artist.mbid }, on);
    revalidatePath("/biblioteca");
    return { on };
  });

export const likePublication = async (pub: string, on: boolean) =>
  run(async () => {
    const v = await requireViewer();
    await toggle("likes", { user_id: v.id, publication_id: id.parse(pub) }, on);
    return { on };
  });

export const savePublication = async (pub: string, on: boolean) =>
  run(async () => {
    const v = await requireViewer();
    await toggle("saved_publications", { user_id: v.id, publication_id: id.parse(pub) }, on);
    revalidatePath("/biblioteca");
    return { on };
  });

export const followCreator = async (creator: string, on: boolean) =>
  run(async () => {
    const v = await requireViewer();
    if (creator === v.id) throw new AppError("Você não pode seguir a própria conta.");
    await toggle("follows", { follower_id: v.id, followed_id: id.parse(creator) }, on);
    return { on };
  });

export const addComment = async (pub: string, body: string) =>
  run(async () => {
    const v = await requireViewer();
    await throttleByIp("comentario", 10, 300);
    const text = body.trim();
    if (!text) throw new AppError("Escreva o comentário antes de enviar.");
    if (text.length > 1000) throw new AppError("O comentário pode ter até 1000 caracteres.");
    const db = await userClient();
    const { data: p } = await db.from("publications").select("id").eq("id", id.parse(pub)).maybeSingle();
    if (!p) throw new AppError("Não é possível comentar nesta música.", 404);
    await assertAllowed(text, "O comentário");
    const { error } = await adminClient().from("comments").insert({ publication_id: pub, author_id: v.id, body: text });
    if (error) throw error;
    revalidatePath(`/comunidade/${pub}`);
    return {};
  });

export const deleteComment = async (comment: string, pub: string) =>
  run(async () => {
    await requireViewer();
    const { error } = await (await userClient()).from("comments").delete().eq("id", id.parse(comment));
    if (error) throw error;
    revalidatePath(`/comunidade/${pub}`);
    return {};
  });

export const unpublish = async (pub: string) =>
  run(async () => {
    await requireViewer();
    const { error } = await (await userClient()).from("publications").delete().eq("id", id.parse(pub));
    if (error) throw error;
    revalidatePath("/comunidade");
    return {};
  });

// ───────────── Projetos ─────────────

const draftSchema = z.object({ title: z.string().trim().min(1, "Dê um título à música.").max(160), blocks: blocksSchema, proposal: proposalSchema });
export type DraftInput = z.infer<typeof draftSchema>;

function parseDraft(d: DraftInput) {
  const r = draftSchema.safeParse(d);
  if (!r.success) throw new AppError(r.error.issues[0].path[0] === "title" ? "Dê um título à música, com até 160 caracteres." : "Algum campo passou do tamanho permitido. Encurte e tente de novo.");
  return r.data;
}

export const saveDraft = async (project: string, d: DraftInput) =>
  run(async () => {
    await requireViewer();
    await writeDraft(id.parse(project), parseDraft(d));
    return {};
  });

export const saveVersion = async (project: string, d: DraftInput, label: string) =>
  run(async () => {
    await requireViewer();
    await writeDraft(id.parse(project), parseDraft(d));
    return { number: await snapshot(project, label.trim().slice(0, 120) || "Versão salva") };
  });

export type VersionRow = { id: string; number: number; label: string; title: string; created_at: string };
export const listVersions = async (project: string) =>
  run(async () => {
    await requireViewer();
    const { data, error } = await (await userClient()).from("versions").select("id,number,label,title,created_at").eq("project_id", id.parse(project)).order("number", { ascending: false }).limit(100);
    if (error) throw error;
    return { versions: (data ?? []) as VersionRow[] };
  });

export const restoreVersion = async (project: string, version: string, current: DraftInput) =>
  run(async () => {
    await requireViewer();
    const { data: v, error } = await (await userClient()).from("versions").select("*").eq("id", id.parse(version)).eq("project_id", id.parse(project)).maybeSingle();
    if (error) throw error;
    if (!v) throw new AppError("Essa versão não existe mais.", 404);
    await writeDraft(project, parseDraft(current));
    await snapshot(project, `Antes de voltar à versão ${v.number}`);
    const draft = parseDraft({ title: v.title, blocks: v.blocks, proposal: v.proposal });
    await writeDraft(project, draft);
    return { draft };
  });

export const duplicateProject = async (project: string) =>
  run(async () => {
    await requireViewer();
    const p = await getProject(id.parse(project));
    const { data, error } = await (await userClient()).rpc("create_project", {
      p_title: `${p.title} (cópia)`.slice(0, 160), p_artists: p.artists, p_options: p.options, p_proposal: p.proposal, p_blocks: p.blocks, p_combination: p.combinationId, p_label: "Cópia",
    });
    if (error) throw error;
    revalidatePath("/estudio");
    return { id: data as string };
  });

export const deleteProject = async (project: string) =>
  run(async () => {
    await requireViewer();
    const { error } = await (await userClient()).from("projects").delete().eq("id", id.parse(project));
    if (error) throw error;
    revalidatePath("/estudio");
    return {};
  });
