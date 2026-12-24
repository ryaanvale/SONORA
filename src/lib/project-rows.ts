import "server-only";
import type { ProjectRow } from "@/components/project-list";
import { when } from "./community";
import { userClient } from "./supabase/server";

export async function projectRows(limit = 100): Promise<ProjectRow[]> {
  const { data, error } = await (await userClient()).from("projects").select("id,title,artists,proposal,updated_at").order("updated_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []).map((p) => ({ id: p.id, title: p.title, artists: p.artists, identidade: p.proposal.identidade, bpm: p.proposal.bpm, quando: when(p.updated_at) }));
}
