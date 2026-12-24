import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Comments, Unpublish } from "@/components/comments";
import { CoverArt } from "@/components/cover";
import { CopyLink, FollowButton, LikeButton, SaveButton } from "@/components/toggles";
import { Section } from "@/components/ui";
import { COLORS } from "@/lib/music/wave";
import { when, type PubCard } from "@/lib/community";
import { hasDatabase } from "@/lib/env";
import { BLOCK_TYPES, type Block } from "@/lib/music/song";
import { getViewer, userClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ nova?: string }> };
type Full = Omit<PubCard, "author_username" | "author_name"> & { blocks: Block[] };

const load = cache(async (id: string) => {
  if (!hasDatabase() || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await userClient();
  const { data, error } = await db.rpc("get_publication", { p_id: id });
  if (error) throw error;
  const p = (data as Full[] | null)?.[0];
  if (!p) return null;
  const { data: author } = await db.from("profiles").select("username,display_name").eq("id", p.author_id).maybeSingle();
  return author ? { p, author } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).id);
  if (!d) return { title: "Música" };
  const description = `${d.p.artists.map((a) => a.name).join(" + ")}: ${d.p.identity}. Por ${d.author.display_name}.`;
  return { title: d.p.title, description, openGraph: { title: d.p.title, description, type: "article" }, robots: d.p.visibility === "link" ? { index: false } : undefined };
}

export default async function PublicationPage({ params, searchParams }: Props) {
  const { id } = await params;
  const d = await load(id);
  if (!d) notFound();
  const { p, author } = d;
  const viewer = await getViewer();
  const own = viewer?.id === p.author_id;
  const open = p.visibility === "publica" || own;
  const db = await userClient();
  const has = async (table: string, a: string, av: string, b: string, bv: string) => !!(await db.from(table).select(a).eq(a, av).eq(b, bv).maybeSingle()).data;
  const [liked, saved, following, comments] = await Promise.all([
    viewer ? has("likes", "user_id", viewer.id, "publication_id", id) : false,
    viewer ? has("saved_publications", "user_id", viewer.id, "publication_id", id) : false,
    viewer && !own ? has("follows", "follower_id", viewer.id, "followed_id", p.author_id) : false,
    db.from("comment_cards").select("*").eq("publication_id", id).order("created_at", { ascending: true }).limit(200),
  ]);
  return (
    <article className="margem pt-8 lg:pt-12">
      {(await searchParams).nova && own && <p role="status" className="mb-7 flex flex-wrap items-center gap-4 rounded-md border border-violeta px-4 py-3"><span className="flex-1 basis-60">{p.visibility === "publica" ? "Publicada na comunidade." : "Link criado. Só quem recebê-lo consegue abrir."}</span><CopyLink path={`/comunidade/${id}`} /></p>}
      <header className="grid items-end gap-7 md:grid-cols-[18rem_minmax(0,1fr)] lg:gap-10">
        <CoverArt cover={p.cover} artists={p.artists} className="aspect-square w-full max-w-80" title={p.title} />
        <div className="min-w-0">
          <h1 className="titulo-largo text-[clamp(2rem,5vw,4.2rem)] [overflow-wrap:anywhere]">{p.title}</h1>
          <p className="mt-3 flex flex-wrap gap-x-4 text-lg">{p.artists.map((a, i) => <Link key={a.mbid} href={`/artistas/${a.mbid}`} className="inline-block py-0.5 hover:underline" style={{ color: COLORS[i] }}>{a.name} {a.weight}%</Link>)}</p>
          <p className="mt-1 text-cinza">{p.identity}{p.bpm && `, ${p.bpm} BPM`}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3"><p>Por <Link href={`/criador/${author.username}`} className="font-semibold hover:text-lilas">{author.display_name}</Link> <span className="text-cinza">em {when(p.created_at)}</span></p>{!own && <FollowButton id={p.author_id} initial={following} />}</div>
          <div className="mt-5 flex flex-wrap gap-2.5">{open && <><LikeButton id={id} initial={liked} count={p.like_count} /><SaveButton id={id} initial={saved} /></>}<CopyLink path={`/comunidade/${id}`} />{own && <>{p.project_id && <Link href={`/estudio/${p.project_id}`} className="botao-quieto">Abrir no estúdio</Link>}<Unpublish id={id} /></>}</div>
        </div>
      </header>
      <div className="mt-12 space-y-9">{p.blocks.filter((b) => b.texto.trim()).map((b) => (
        <section key={b.id} className="grid gap-x-8 gap-y-1 md:grid-cols-[18rem_minmax(0,1fr)] lg:gap-x-10"><h2 className="font-semibold text-cinza md:text-right">{BLOCK_TYPES[b.tipo]}</h2><p className={`whitespace-pre-line text-lg leading-[1.7] ${b.tipo.startsWith("refrao") ? "font-semibold" : ""}`}>{b.texto}</p></section>
      ))}</div>
      <p className="mt-10 text-sm text-cinza">Letra original criada com auxílio de inteligência artificial. Os artistas citados são referências de estilo e não participaram desta obra.</p>
      {open && <Section title="Comentários"><Comments pub={id} viewerId={viewer?.id ?? null} ownerId={p.author_id} rows={(comments.data ?? []).map((c) => ({ id: c.id, body: c.body, author_id: c.author_id, author_username: c.author_username, author_name: c.author_name, quando: when(c.created_at) }))} /></Section>}
    </article>
  );
}
