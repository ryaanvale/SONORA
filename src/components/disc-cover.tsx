"use client";
import { useState } from "react";

/** Capa do Cover Art Archive. Carrega só ao se aproximar da tela; sem capa, mostra o título. */
export function DiscCover({ mbid, title }: { mbid: string; title: string }) {
  const [missing, setMissing] = useState(false);
  return (
    <span className="grid aspect-square place-items-center overflow-hidden rounded bg-grafite">
      {missing ? <span aria-hidden className="line-clamp-4 px-3 text-center text-sm text-cinza">{title}</span>
        : <img src={`https://coverartarchive.org/release-group/${mbid}/front-250`} alt={`Capa de ${title}`} width={250} height={250} loading="lazy" decoding="async" onError={() => setMissing(true)} className="size-full object-cover" />}
    </span>
  );
}
