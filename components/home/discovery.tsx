import Link from "next/link";
import type { ArtistCard } from "@/lib/catalog/types";
import { countryName } from "@/lib/catalog/countries";
import { noteFor } from "@/lib/catalog/note";
import { dnaFromTags } from "@/lib/music/dna";
import { AddToMix, ArtistImage } from "../artist-card";
import { Ripple } from "./strip";

const lower = (s: string) => (/^[A-Z&]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

/** Um artista em destaque por dia, tirado de uma cena pouco visitada, e mais cinco ao lado. */
export function Discovery({ genre, label, artists }: { genre: string; label: string; artists: ArtistCard[] }) {
  const main = artists.find((a) => a.imageUrl) ?? artists[0];
  const rest = artists.filter((a) => a !== main).slice(0, 5);
  const note = noteFor(main);
  const about = main.disambiguation || countryName(main.country) || main.area;
  const v = dnaFromTags((main.tags.length ? main.tags : [genre]).map((t) => ({ name: t, count: 1 })))?.vetor;
  return (
    <section aria-labelledby="t-descoberta" className="relative mt-28 overflow-hidden bg-ultravioleta lg:mt-44">
      {v && <Ripple vector={v} className="absolute inset-0 size-full opacity-50" />}
      <div className="margem relative grid gap-x-16 gap-y-10 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:py-24">
        <div className="flex min-w-0 flex-col justify-between gap-10">
          <div>
            <h2 id="t-descoberta" className="titulo-largo text-[clamp(2.4rem,6.2vw,6rem)] [overflow-wrap:anywhere]"><Link href={`/artistas/${main.mbid}`} className="hover:text-lilas">{main.name}</Link></h2>
            <p className="mt-5 max-w-[48ch] text-lg text-lilas">Descoberta do dia em <Link href={`/explorar?genero=${encodeURIComponent(genre)}`} className="ligacao">{lower(label)}</Link>.{about && ` ${about}.`}</p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              <AddToMix big artist={{ mbid: main.mbid, name: main.name, imageUrl: main.imageUrl, note }} />
              <Link href={`/artistas/${main.mbid}`} className="botao-quieto border-violeta">Abrir o perfil</Link>
            </div>
          </div>
          {rest.length > 0 && (
            <ul className="grid gap-x-8 sm:grid-cols-2">
              {rest.map((a) => (
                <li key={a.mbid} className="flex items-center gap-3 border-t border-violeta/45 py-2.5">
                  <ArtistImage decorative name={a.name} src={a.imageUrl} tags={a.tags} className="size-12 shrink-0 rounded bg-preto/40" />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold"><Link href={`/artistas/${a.mbid}`} className="block truncate py-0.5 hover:text-lilas">{a.name}</Link></h3>
                    {noteFor(a) && <p className="truncate text-sm text-lilas/80">{noteFor(a)}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Link href={`/artistas/${main.mbid}`} tabIndex={-1} aria-hidden className="order-first block overflow-hidden rounded-lg bg-preto/40 lg:order-none">
          <ArtistImage decorative name={main.name} src={main.imageUrl} tags={main.tags} className="aspect-[4/5] size-full max-lg:max-h-[26rem]" />
        </Link>
      </div>
    </section>
  );
}
