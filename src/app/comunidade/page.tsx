import type { Metadata } from "next";
import Link from "next/link";
import { LoadMix } from "@/components/load-mix";
import { PubGrid } from "@/components/pub-card";
import { Empty, Notice, Page, Section } from "@/components/ui";
import { listPublications, plural, ranking } from "@/lib/community";
import { hasDatabase } from "@/lib/env";
import { getViewer, userClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Comunidade" };
const SIZE = 20;

export default async function Community({ searchParams }: { searchParams: Promise<{ ver?: string; pagina?: string }> }) {
  if (!hasDatabase()) return <Page title="Comunidade"><Notice>A comunidade depende do Supabase, que ainda não foi configurado neste servidor. Siga o passo 2 do README.</Notice></Page>;
  const sp = await searchParams;
  const viewer = await getViewer();
  const tab = sp.ver === "curtidas" || (sp.ver === "seguindo" && viewer) ? sp.ver : "recentes";
  const page = Math.max(1, Math.min(200, Number(sp.pagina) || 1));
  let authors: string[] | undefined;
  if (tab === "seguindo") {
    const { data } = await (await userClient()).from("follows").select("followed_id").eq("follower_id", viewer!.id).limit(500);
    authors = (data ?? []).map((f) => f.followed_id as string);
  }
  const [found, top] = await Promise.all([listPublications({ order: tab === "curtidas" ? "curtidas" : "recentes", authors, limit: SIZE + 1, offset: (page - 1) * SIZE }), ranking(10)]);
  const items = found.slice(0, SIZE);
  const tabs = [["recentes", "Recentes"], ["curtidas", "Mais curtidas"], ...(viewer ? [["seguindo", "Quem você segue"]] : [])];
  const url = (p: number) => `/comunidade?ver=${tab}&pagina=${p}`;
  return (
    <Page title="Comunidade" intro="Músicas criadas no Artist Mix e publicadas por quem as fez.">
      <nav aria-label="Ordenar publicações" className="mb-7 flex gap-6 border-b border-linha">{tabs.map(([v, l]) => <Link key={v} href={`/comunidade?ver=${v}`} aria-current={tab === v ? "page" : undefined} className={`-mb-px flex min-h-11 items-center border-b-2 font-medium ${tab === v ? "border-violeta" : "border-transparent text-cinza hover:text-prata"}`}>{l}</Link>)}</nav>
      <h2 className="sr-only">Músicas publicadas</h2>
      {items.length ? <PubGrid items={items} /> : tab === "seguindo" ? <Empty title="Nada por aqui ainda">Siga criadores na página de uma música para acompanhar o que eles publicam.</Empty> : <Empty title="Nenhuma música publicada ainda" href="/mix" cta="Criar uma música">Termine uma letra no estúdio e use Compartilhar para ser a primeira pessoa a publicar.</Empty>}
      {(page > 1 || found.length > SIZE) && <nav aria-label="Páginas" className="mt-10 flex gap-3">{page > 1 && <Link href={url(page - 1)} className="botao-quieto">Anterior</Link>}{found.length > SIZE && <Link href={url(page + 1)} className="botao-quieto">Próxima</Link>}</nav>}
      {top.length > 0 && (
        <Section title="Combinações mais populares" note="Cada música criada vale 1 ponto, cada publicação 2 e cada curtida 3.">
          <ol className="divide-y divide-linha border-y border-linha">{top.map((r, i) => (
            <li key={r.id} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-4 py-3"><span className="numero text-xl text-cinza">{i + 1}</span>
              <div className="min-w-0"><p className="text-lg font-semibold [overflow-wrap:anywhere]">{r.label}</p><p className="text-sm text-cinza">{plural(r.uses, "música criada", "músicas criadas")}, {plural(r.publications, "publicada", "publicadas")}, {plural(r.likes, "curtida", "curtidas")}</p></div>
              {(r.artists?.length ?? 0) > 1 && <LoadMix className="botao-quieto" artists={r.artists!.map((a) => ({ mbid: a.mbid, name: a.name, imageUrl: a.image_url, note: null }))}>Misturar</LoadMix>}</li>
          ))}</ol>
        </Section>
      )}
    </Page>
  );
}
