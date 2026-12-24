import Link from "next/link";
import { Suspense } from "react";
import { Console } from "@/components/home/console";
import { Discovery } from "@/components/home/discovery";
import { Rack } from "@/components/home/rack";
import { PopularFrame, Spectrum } from "@/components/home/spectrum";
import { LoadMix } from "@/components/load-mix";
import { Opening } from "@/components/opening/opening";
import { PubGrid } from "@/components/pub-card";
import { Notice } from "@/components/ui";
import { dailyDiscovery, popularArtists } from "@/lib/catalog";
import { listPublications, plural, ranking } from "@/lib/community";
import { getViewer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const H2 = "titulo-largo text-[clamp(1.9rem,3.5vw,3.5rem)]";

export default async function Home() {
  // Quem já tem conta conhece a história: vê a abertura curta e chega antes ao que importa.
  const viewer = await getViewer();
  return (
    <>
      <Opening short={!!viewer} />
      <Console />
      <Rack />
      <Suspense fallback={<PopularFrame><div className="esqueleto h-[26rem] lg:h-[34rem]" /></PopularFrame>}><Popular /></Suspense>
      <Suspense><Daily /></Suspense>
      <Suspense><Community /></Suspense>
    </>
  );
}

async function Popular() {
  const list = await popularArtists().catch(() => null);
  return <PopularFrame>{list?.length ? <Spectrum artists={list.slice(0, 8)} /> : <Notice>O ListenBrainz não respondeu agora. A busca de artistas continua funcionando em Explorar.</Notice>}</PopularFrame>;
}

async function Daily() {
  const d = await dailyDiscovery().catch(() => null);
  return d?.artists.length ? <Discovery {...d} /> : null;
}

async function Community() {
  const [top, songs] = await Promise.all([ranking(5).catch(() => []), listPublications({ limit: 5 }).catch(() => [])]);
  const mixes = top.filter((r) => (r.artists?.length ?? 0) > 1);
  if (!mixes.length && !songs.length) return null;
  return (
    <section aria-labelledby="t-comunidade" className="margem mt-28 lg:mt-44">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <h2 id="t-comunidade" className={H2}>Feito na SONORA</h2>
        <Link href="/comunidade" className="ligacao py-1.5">Ver a comunidade</Link>
      </div>
      {songs.length > 0 && <PubGrid items={songs} />}
      {mixes.length > 0 && (
        <div className={songs.length ? "mt-14" : ""}>
          <h3 className="titulo mb-4 text-[1.375rem]">Misturas mais repetidas</h3>
          <ul className="border-t border-linha">
            {mixes.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-linha py-3">
                <p className="min-w-0 flex-1 basis-60 text-lg font-semibold [overflow-wrap:anywhere]">{r.label}</p>
                <p className="text-cinza">{plural(r.uses, "música", "músicas")}</p>
                <LoadMix className="botao-quieto" artists={r.artists!.map((a) => ({ mbid: a.mbid, name: a.name, imageUrl: a.image_url, note: null }))}>Misturar</LoadMix>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
