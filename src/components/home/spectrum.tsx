import Link from "next/link";
import type { ArtistCard } from "@/lib/catalog/types";
import { plural } from "@/lib/community";
import { AddToMix, ArtistImage } from "../artist-card";

const NOTE = "Cada barra mostra as escutas registradas por quem usa o ListenBrainz no mundo todo.";

export function PopularFrame({ note = NOTE, children }: { note?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby="t-ouvidos" className="margem mt-28 lg:mt-44">
      <div className="mb-10 grid gap-x-16 gap-y-3 lg:grid-cols-2 lg:items-end">
        <h2 id="t-ouvidos" className="titulo-largo max-w-[14ch] text-[clamp(1.9rem,3.5vw,3.5rem)]">Mais ouvidos neste mês</h2>
        <p className="max-w-[48ch] text-cinza lg:pb-1.5">{note}</p>
      </div>
      {children}
    </section>
  );
}

/**
 * Os mais ouvidos do mês como um espectro: cada barra é um artista e a altura dela
 * é proporcional às escutas, a partir do zero.
 */
export function Spectrum({ artists }: { artists: (ArtistCard & { listens: number })[] }) {
  const top = Math.max(...artists.map((a) => a.listens));
  return (
    <ol className="-mx-[var(--margem)] flex snap-x scroll-px-[var(--margem)] gap-3 overflow-x-auto px-[var(--margem)] pb-3 [scrollbar-width:thin] lg:gap-4 lg:overflow-visible lg:pb-0">
      {artists.map((a) => (
        <li key={a.mbid} className="flex w-32 shrink-0 snap-start flex-col justify-end sm:w-40 lg:w-0 lg:min-w-0 lg:flex-1">
          <div className="flex h-[22rem] items-end lg:h-[30rem]">
            <div className="relative w-full overflow-hidden rounded-t-md bg-grafite" style={{ height: `${Math.max(24, (a.listens / top) * 100)}%` }}>
              <Link href={`/artistas/${a.mbid}`} tabIndex={-1} aria-hidden className="block size-full"><ArtistImage decorative name={a.name} src={a.imageUrl} tags={a.tags} className="size-full" /></Link>
              <AddToMix artist={{ mbid: a.mbid, name: a.name, imageUrl: a.imageUrl, note: null }} />
            </div>
          </div>
          <div className="min-h-[4.75rem] border-t-2 border-violeta pt-2">
            <h3 className="font-semibold leading-snug"><Link href={`/artistas/${a.mbid}`} className="line-clamp-2 py-0.5 hover:text-lilas">{a.name}</Link></h3>
            <p className="text-sm text-cinza">{plural(a.listens, "escuta", "escutas")}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
