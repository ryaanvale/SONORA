import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArtistCard, CardGrid, GridSkeleton } from "@/components/artist-card";
import { ExploreFilters, type Filters } from "@/components/explore-filters";
import { Empty, Notice, Page, Section } from "@/components/ui";
import { PAGE_SIZE, searchArtists } from "@/lib/catalog";
import { userMessage } from "@/lib/errors";
import { throttleByIp } from "@/lib/limits";
import { FAMILIES, GENRES } from "@/lib/music/genres";

export const metadata: Metadata = { title: "Explorar artistas" };
type SP = Record<string, string | string[] | undefined>;

export default async function Explore({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const s = (k: string, n: number) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, n) : "");
  const f: Filters = { q: s("q", 120), genero: s("genero", 60), pais: s("pais", 2), decada: s("decada", 4), tipo: s("tipo", 12) };
  const page = Math.min(40, Math.max(1, Math.floor(Number(s("pagina", 3))) || 1));
  const any = Object.values(f).some(Boolean);
  return (
    <Page title="Explorar artistas" intro="Mais de dois milhões de artistas do catálogo aberto MusicBrainz, dos mais ouvidos aos regionais e independentes.">
      <ExploreFilters initial={f}>
        {any ? <Suspense key={JSON.stringify([f, page])} fallback={<GridSkeleton />}><Results f={f} page={page} /></Suspense> : <Scenes />}
      </ExploreFilters>
    </Page>
  );
}

async function Results({ f, page }: { f: Filters; page: number }) {
  let r;
  try {
    await throttleByIp("busca", 40, 60);
    r = await searchArtists({ ...f, pagina: page });
  } catch (e) {
    return <Notice>{userMessage(e)}</Notice>;
  }
  if (!r.artists.length && !r.porTracos.length)
    return <Empty title="Nenhum artista encontrado">Confira a grafia, tente só o sobrenome ou retire um dos filtros. Artistas que ainda não estão no MusicBrainz podem ser incluídos por qualquer pessoa em musicbrainz.org.</Empty>;
  const link = (p: number) => `/explorar?${new URLSearchParams([...Object.entries(f).filter(([, v]) => v), ["pagina", String(p)]])}`;
  const last = Math.min(40, Math.ceil(r.total / PAGE_SIZE));
  const s = r.sugestao;
  return (
    <>
      {r.parcial && <div className="mb-5"><Notice>O MusicBrainz não respondeu agora. Estes são só os artistas do catálogo local; tente de novo em instantes para buscar em tudo.</Notice></div>}
      <h2 className="mb-5 text-sm font-normal text-cinza">
        {r.aproximada ? <>Nenhum artista com a grafia “{f.q.trim()}”. Estes têm nomes parecidos.</> : <>{r.total.toLocaleString("pt-BR")} {r.total === 1 ? "artista" : "artistas"}</>}
        {r.leitura && <>. Busca entendida como: <span className="text-prata">{r.leitura}</span></>}
        {(Number(f.decada) >= 1900 || r.leitura?.includes("anos ")) && ". Para artistas solo, a época é estimada pela data de nascimento."}
        {s && <>. Procurando pelo som? <Link href={`/explorar?${new URLSearchParams(Object.entries({ genero: s.genero, pais: s.pais, decada: s.decada }).filter(([, v]) => v))}`} className="ligacao">Ver artistas de {s.texto}</Link></>}
      </h2>
      <CardGrid>{r.artists.map((a) => <ArtistCard key={a.mbid} artist={a} />)}</CardGrid>
      {last > 1 && (
        <nav aria-label="Páginas" className="mt-10 flex items-center gap-3">
          {page > 1 && <Link href={link(page - 1)} className="botao-quieto">Anterior</Link>}
          <span className="text-sm text-cinza">Página {page} de {last}</span>
          {page < last && <Link href={link(page + 1)} className="botao-quieto">Próxima</Link>}
        </nav>
      )}
      {r.porTracos.length > 0 && <Section title="Com essas características no DNA"><CardGrid>{r.porTracos.map((a) => <ArtistCard key={a.mbid} artist={a} />)}</CardGrid></Section>}
    </>
  );
}

function Scenes() {
  return (
    <dl className="divide-y divide-linha border-y border-linha">
      {Object.entries(FAMILIES).map(([id, nome]) => (
        <div key={id} className="grid gap-x-8 gap-y-1 py-3.5 md:grid-cols-[15rem_minmax(0,1fr)]">
          <dt className="titulo text-lg">{nome}</dt>
          <dd className="flex flex-wrap gap-x-5 gap-y-1">{GENRES.filter((g) => g.familia === id).map((g) => <Link key={g.id} href={`/explorar?genero=${encodeURIComponent(g.id)}`} className="py-1.5 text-cinza hover:text-prata pointer-coarse:py-[0.7rem]">{g.nome}</Link>)}</dd>
        </div>
      ))}
    </dl>
  );
}
