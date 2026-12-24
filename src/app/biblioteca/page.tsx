import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArtistCard, CardGrid } from "@/components/artist-card";
import { ProjectList } from "@/components/project-list";
import { PubGrid } from "@/components/pub-card";
import { Notice, Page, Section } from "@/components/ui";
import { listPublications } from "@/lib/community";
import { hasDatabase } from "@/lib/env";
import { genreLabel } from "@/lib/music/genres";
import { projectRows } from "@/lib/project-rows";
import { getViewer, userClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Biblioteca" };

export default async function Library() {
  if (!hasDatabase()) return <Page title="Biblioteca"><Notice>A biblioteca depende do Supabase, que ainda não foi configurado neste servidor. Siga o passo 2 do README.</Notice></Page>;
  const viewer = await getViewer();
  if (!viewer) redirect("/entrar?next=/biblioteca");
  const db = await userClient();
  const [projects, { data: fav }, { data: sv }] = await Promise.all([
    projectRows(8),
    db.from("favorite_artists").select("artist_mbid").eq("user_id", viewer.id).order("created_at", { ascending: false }).limit(60),
    db.from("saved_publications").select("publication_id").eq("user_id", viewer.id).order("created_at", { ascending: false }).limit(60),
  ]);
  const ids = (fav ?? []).map((f) => f.artist_mbid as string);
  const { data: rows } = ids.length ? await db.from("artists").select("mbid,name,disambiguation,type,country,area,begin_date,end_date,tags,image_url").in("mbid", ids) : { data: [] };
  const artists = ids.flatMap((id) => (rows ?? []).filter((r) => r.mbid === id));
  const saved = await listPublications({ ids: (sv ?? []).map((s) => s.publication_id as string), limit: 60 });
  const link = "ligacao";
  return (
    <Page title="Biblioteca" intro="Seus artistas favoritos, as músicas que você criou e as que salvou da comunidade.">
      <Section className="mt-0" title="Suas músicas" action={projects.length > 0 && <Link href="/estudio" className={`shrink-0 py-1.5 text-sm font-medium ${link}`}>Ver todas no estúdio</Link>}>
        {projects.length ? <ProjectList rows={projects} /> : <p className="text-cinza">Você ainda não criou nenhuma. <Link href="/mix" className={link}>Comece no Artist Mix</Link>.</p>}
      </Section>
      <Section title="Artistas favoritos">
        {artists.length ? <CardGrid>{artists.map((a) => <ArtistCard key={a.mbid} artist={{ mbid: a.mbid, name: a.name, disambiguation: a.disambiguation, type: a.type, country: a.country, area: a.area, begin: a.begin_date, end: a.end_date, imageUrl: a.image_url, tags: (a.tags as { name: string }[]).slice(0, 3).map((t) => genreLabel(t.name)) }} />)}</CardGrid> : <p className="text-cinza">Use Favoritar na página de um artista para guardá-lo aqui. <Link href="/explorar" className={link}>Explorar artistas</Link></p>}
      </Section>
      <Section title="Salvas da comunidade">{saved.length ? <PubGrid items={saved} /> : <p className="text-cinza">Nada salvo ainda. <Link href="/comunidade" className={link}>Ver a comunidade</Link></p>}</Section>
    </Page>
  );
}
