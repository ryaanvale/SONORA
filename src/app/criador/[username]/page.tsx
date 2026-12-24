import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PubGrid } from "@/components/pub-card";
import { FollowButton } from "@/components/toggles";
import { Page } from "@/components/ui";
import { listPublications, plural } from "@/lib/community";
import { hasDatabase } from "@/lib/env";
import { getViewer, userClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ username: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: `@${(await params).username}` });

export default async function Creator({ params }: Props) {
  if (!hasDatabase()) notFound();
  const db = await userClient();
  const { data: c } = await db.from("profiles").select("*").eq("username", (await params).username.toLowerCase()).maybeSingle();
  if (!c) notFound();
  const viewer = await getViewer();
  const own = viewer?.id === c.id;
  const [pubs, followers, mine] = await Promise.all([
    listPublications({ author: c.id, limit: 60 }),
    db.from("follows").select("*", { count: "exact", head: true }).eq("followed_id", c.id),
    viewer && !own ? db.from("follows").select("follower_id").eq("follower_id", viewer.id).eq("followed_id", c.id).maybeSingle() : null,
  ]);
  return (
    <Page title={c.display_name} intro={<>@{c.username}, {plural(followers.count ?? 0, "seguidor", "seguidores")}</>} action={own ? <Link href="/perfil" className="botao-quieto">Editar perfil</Link> : <FollowButton id={c.id} initial={!!mine?.data} />}>
      {c.bio && <p className="-mt-3 mb-9 max-w-[62ch] whitespace-pre-line text-base">{c.bio}</p>}
      <h2 className="titulo mb-5 text-[1.375rem]">Músicas publicadas</h2>
      {pubs.length ? <PubGrid items={pubs} /> : <p className="text-cinza">Nenhuma música publicada ainda.</p>}
    </Page>
  );
}
