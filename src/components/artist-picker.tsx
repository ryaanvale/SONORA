"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { ArtistCard, SearchResult } from "@/lib/catalog/types";
import { countryName } from "@/lib/catalog/countries";
import { noteFor } from "@/lib/catalog/note";
import { ArtistImage } from "./artist-card";
import { Icon } from "./icons";
import type { PickInput } from "./mix-store";

/** Busca com sugestões ao vivo no catálogo inteiro. */
export function ArtistPicker({ label, exclude, onPick, autoFocus, big = false }: { label: string; exclude: string[]; onPick: (a: PickInput) => void; autoFocus?: boolean; big?: boolean }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<ArtistCard[]>([]);
  const [state, setState] = useState<"parado" | "buscando" | "pronto" | "erro">("parado");
  const [error, setError] = useState("");
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setItems([]); setState("parado"); return; }
    setState("buscando");
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/artists/search?q=${encodeURIComponent(term)}`, { signal: ctl.signal });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        const res = d as SearchResult;
        setItems([...res.artists, ...res.porTracos].slice(0, 10));
        setAt(0);
        setState("pronto");
      } catch (e) {
        if (ctl.signal.aborted) return;
        setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Sem conexão com o servidor.");
        setState("erro");
      }
    }, 380);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q]);

  // Com as setas, a opção marcada fica sempre à vista.
  useEffect(() => { if (open) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: "nearest" }); }, [at, id, open]);

  useEffect(() => {
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", out);
    return () => document.removeEventListener("pointerdown", out);
  }, []);

  const list = items.filter((a) => !exclude.includes(a.mbid));
  const choose = (a: ArtistCard) => {
    onPick({ mbid: a.mbid, name: a.name, imageUrl: a.imageUrl, note: noteFor(a) });
    setQ(""); setItems([]); setOpen(false);
  };
  const mark = Math.min(at, Math.max(0, list.length - 1)); // a lista encolhe quando alguém dela já foi escolhido
  const show = open && q.trim().length >= 2;
  return (
    <div ref={box} className="relative">
      <span className={`pointer-events-none absolute -translate-y-1/2 text-cinza ${big ? "left-0 top-7" : "left-3.5 top-[1.4rem]"}`}><Icon name="busca" size={big ? 26 : 18} /></span>
      <input
        role="combobox" aria-label={label} aria-expanded={show} aria-controls={id} aria-autocomplete="list" aria-activedescendant={show && list[mark] ? `${id}-${mark}` : undefined}
        value={q} placeholder={label} autoComplete="off" spellCheck={false} autoFocus={autoFocus}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setAt((x) => Math.min(x + 1, list.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setAt((x) => Math.max(x - 1, 0)); }
          else if (e.key === "Enter" && show && list[mark]) { e.preventDefault(); choose(list[mark]); }
          else if (e.key === "Escape") setOpen(false);
        }}
        className={big ? "titulo min-h-14 w-full rounded-sm bg-transparent pl-10 text-[clamp(1.4rem,2.6vw,2.25rem)] outline-none placeholder:text-cinza focus-visible:outline-none" : "campo min-h-11 pl-10.5"}
      />
      {show && (
        <div className="absolute inset-x-0 top-full z-20 mt-1.5 max-h-96 overflow-y-auto rounded-md border border-borda bg-grafite">
          {state === "erro" ? <p role="alert" className="px-4 py-3 text-sm text-alerta">{error}</p>
            : state === "buscando" && !list.length ? <p className="px-4 py-3 text-sm text-cinza">Buscando “{q.trim()}”</p>
            : !list.length ? <p className="px-4 py-3 text-sm text-cinza">Nenhum artista com esse nome. Confira a grafia.</p>
            : (
              <ul id={id} role="listbox" aria-label="Artistas encontrados" aria-busy={state === "buscando"}>
                {list.map((a, i) => (
                  <li key={a.mbid} id={`${id}-${i}`} role="option" aria-selected={i === mark} onPointerMove={() => setAt(i)} onClick={() => choose(a)} className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${i === mark ? "bg-fumo" : ""}`}>
                    <ArtistImage decorative name={a.name} src={a.imageUrl} tags={a.tags} className="size-10 shrink-0 rounded bg-preto" />
                    <span className="min-w-0"><span className="block truncate font-medium">{a.name}</span><span className="block truncate text-sm text-cinza">{[a.disambiguation, a.tags[0], countryName(a.country) ?? a.area].filter(Boolean).slice(0, 2).join(", ") || "Sem detalhes no catálogo"}</span></span>
                  </li>
                ))}
              </ul>
            )}
        </div>
      )}
    </div>
  );
}
