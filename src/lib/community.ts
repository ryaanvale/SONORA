import "server-only";
import { hasDatabase } from "./env";
import type { Cover, ProjectArtist } from "./music/song";
import { userClient } from "./supabase/server";

export type PubCard = {
  id: string; project_id: string | null; author_id: string; visibility: string; title: string; identity: string; artists: ProjectArtist[]; bpm: number | null; cover: Cover;
  like_count: number; comment_count: number; created_at: string; author_username: string; author_name: string;
};
export type Ranked = { id: string; label: string; uses: number; publications: number; likes: number; score: number; artists: { mbid: string; name: string; image_url: string | null }[] | null };

export async function listPublications(o: { order?: "recentes" | "curtidas"; author?: string; ids?: string[]; authors?: string[]; limit?: number; offset?: number } = {}): Promise<PubCard[]> {
  if (!hasDatabase() || o.ids?.length === 0 || o.authors?.length === 0) return [];
  const db = await userClient();
  let q = db.from("publication_cards").select("*").eq("visibility", "publica");
  if (o.author) q = q.eq("author_id", o.author);
  if (o.authors) q = q.in("author_id", o.authors);
  if (o.ids) q = q.in("id", o.ids);
  if (o.order === "curtidas") q = q.order("like_count", { ascending: false });
  const from = o.offset ?? 0;
  const { data, error } = await q.order("created_at", { ascending: false }).range(from, from + (o.limit ?? 24) - 1);
  if (error) throw error;
  return (data ?? []) as PubCard[];
}

export async function ranking(limit = 10): Promise<Ranked[]> {
  if (!hasDatabase()) return [];
  const { data, error } = await (await userClient()).from("combination_ranking").select("*").order("score", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []) as Ranked[];
}

export const when = (iso: string) => new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
export const plural = (n: number, one: string, many: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
