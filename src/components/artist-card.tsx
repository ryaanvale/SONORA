"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { ArtistCard as Card } from "@/lib/catalog/types";
import { noteFor } from "@/lib/catalog/note";
import { dnaFromTags } from "@/lib/music/dna";
import { MAX_ARTISTS } from "@/lib/music/fusion";
import { Icon } from "./icons";
import { useMix } from "./mix-store";
import { useToast } from "./toast";
import { Glyph } from "./wave";

const initials = (name: string) => name.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).slice(0, 2).map((w) => [...w.replace(/^[^\p{L}\p{N}]+/u, "")][0].toUpperCase()).join("");

/** Foto livre do Commons; na falta dela, a onda dos gêneros; na falta deles, as iniciais. */
export function ArtistImage({ name, src, tags, className = "", decorative = false }: { name: string; src: string | null; tags: string[]; className?: string; decorative?: boolean }) {
  const [broken, setBroken] = useState(false);
  const v = useMemo(() => dnaFromTags(tags.map((t) => ({ name: t, count: 1 })))?.vetor, [tags]);
  if (src && !broken) return <img src={src} alt={decorative ? "" : `Foto de ${name}`} loading="lazy" onError={() => setBroken(true)} className={`object-cover object-[50%_25%] ${className}`} />;
  if (v) return <span className={`block ${className}`}><Glyph vector={v} color="var(--color-violeta)" className="size-full" /></span>;
  return <span aria-hidden className={`@container grid place-items-center ${className}`}><span className="font-display text-[34cqw] font-extrabold leading-none text-violeta" style={{ fontStretch: "130%" }}>{initials(name)}</span></span>;
}

export function AddToMix({ artist, big = false }: { artist: { mbid: string; name: string; imageUrl: string | null; note: string | null }; big?: boolean }) {
  const { artists, add, remove } = useMix();
  const toast = useToast();
  const on = artists.some((a) => a.mbid === artist.mbid);
  const toggle = () => {
    if (on) return remove(artist.mbid);
    if (add(artist) === "cheio") toast(`A mistura aceita até ${MAX_ARTISTS} artistas. Tire um para incluir ${artist.name}.`, true);
  };
  if (big) return <button onClick={toggle} className={on ? "botao-quieto" : "botao"}><Icon name={on ? "check" : "mais"} size={16} />{on ? "Na mistura" : "Adicionar ao mix"}</button>;
  return (
    <button onClick={toggle} aria-pressed={on} aria-label={on ? `Tirar ${artist.name} da mistura` : `Adicionar ${artist.name} ao mix`} className={`absolute bottom-2 right-2 grid size-10 place-items-center rounded-md transition-colors pointer-coarse:size-11 ${on ? "bg-prata text-preto" : "bg-preto/80 text-prata hover:bg-violeta-escuro"}`}>
      <Icon name={on ? "check" : "mais"} />
    </button>
  );
}

export function ArtistCard({ artist, detail }: { artist: Card; detail?: string }) {
  const note = noteFor(artist);
  return (
    <article className="min-w-0">
      <div className="relative">
        <Link href={`/artistas/${artist.mbid}`} tabIndex={-1} aria-hidden className="block overflow-hidden rounded-lg bg-grafite">
          <ArtistImage name={artist.name} src={artist.imageUrl} tags={artist.tags} className="aspect-square w-full" />
        </Link>
        <AddToMix artist={{ mbid: artist.mbid, name: artist.name, imageUrl: artist.imageUrl, note }} />
      </div>
      <h3 className="mt-1.5 font-semibold"><Link href={`/artistas/${artist.mbid}`} className="block truncate py-1 hover:text-lilas">{artist.name}</Link></h3>
      {(detail || note) && <p className="line-clamp-2 text-sm text-cinza">{detail ?? note}</p>}
    </article>
  );
}

export const CardGrid = ({ children }: { children: React.ReactNode }) => <div className="grid grid-cols-2 gap-x-4 gap-y-7 xs:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">{children}</div>;
export const GridSkeleton = ({ n = 12 }: { n?: number }) => (
  <CardGrid>{Array.from({ length: n }, (_, i) => <div key={i}><div className="esqueleto aspect-square" /><div className="esqueleto mt-3 h-4 w-3/4" /></div>)}</CardGrid>
);
