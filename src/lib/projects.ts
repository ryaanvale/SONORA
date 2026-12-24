import "server-only";
import { AppError } from "./errors";
import { blocksSchema, optionsSchema, proposalSchema, type Block, type ProjectArtist, type Proposal, type SongOptions } from "./music/song";
import { userClient } from "./supabase/server";

export type Project = {
  id: string; title: string; artists: ProjectArtist[]; options: SongOptions; proposal: Proposal; blocks: Block[];
  combinationId: string | null; createdAt: string; updatedAt: string;
};

/** Lê um projeto com a sessão de quem pede: o RLS garante que só o dono recebe. */
export async function getProject(id: string): Promise<Project> {
  const missing = () => new AppError("Projeto não encontrado.", 404, "nao_encontrado");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw missing();
  const db = await userClient();
  const [{ data: p, error }, { data: l }] = await Promise.all([
    db.from("projects").select("*").eq("id", id).maybeSingle(),
    db.from("lyrics").select("blocks").eq("project_id", id).maybeSingle(),
  ]);
  if (error) throw error;
  if (!p || !l) throw missing();
  return {
    id: p.id, title: p.title, artists: p.artists, combinationId: p.combination_id, createdAt: p.created_at, updatedAt: p.updated_at,
    options: optionsSchema.parse(p.options), proposal: proposalSchema.parse(p.proposal), blocks: blocksSchema.parse(l.blocks),
  };
}

export async function snapshot(projectId: string, label: string): Promise<number> {
  const db = await userClient();
  const { data, error } = await db.rpc("create_version", { p_project: projectId, p_label: label });
  if (error) throw error;
  return data as number;
}

export async function writeDraft(projectId: string, d: { title: string; blocks: Block[]; proposal: Proposal }) {
  const db = await userClient();
  const { data, error } = await db.from("projects").update({ title: d.title, proposal: d.proposal }).eq("id", projectId).select("id");
  if (error) throw error;
  if (!data?.length) throw new AppError("Projeto não encontrado.", 404, "nao_encontrado");
  const r = await db.from("lyrics").update({ blocks: d.blocks, updated_at: new Date().toISOString() }).eq("project_id", projectId);
  if (r.error) throw r.error;
}
