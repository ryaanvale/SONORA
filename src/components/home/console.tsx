"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { fuse } from "@/lib/music/fusion";
import type { MusicalDNA, Vector } from "@/lib/music/types";
import { COLORS, wavePath } from "@/lib/music/wave";
import { ArtistImage } from "../artist-card";
import { ArtistPicker } from "../artist-picker";
import { useMix, type Picked } from "../mix-store";
import { useStill } from "../motion";

const ORDER = ["primeiro", "segundo"];
type Read = MusicalDNA | "sem" | undefined;

/**
 * O Artist Mix começa aqui mesmo: dois campos ligados ao catálogo inteiro. A linha de
 * cada campo é uma corda em repouso, que passa a vibrar com o DNA do artista escolhido.
 */
export function Console() {
  const { ready, artists, add, remove, setWeight } = useMix();
  const picked = useRef(false);
  const asked = useRef(new Set<string>());
  const [dnas, setDnas] = useState<Record<string, Read>>({});
  const [a, b, ...others] = artists;
  const w = a?.weight ?? 50;

  useEffect(() => {
    if (!ready) return;
    artists.slice(0, 2).forEach(async ({ mbid }) => {
      if (asked.current.has(mbid)) return;
      asked.current.add(mbid);
      const d = await fetch(`/api/artists/${mbid}/dna`).then((r) => (r.ok ? r.json() : null), () => null);
      setDnas((x) => ({ ...x, [mbid]: d?.dna ?? "sem" }));
    });
  }, [ready, artists]);

  const da = a && dnas[a.mbid];
  const db = b && dnas[b.mbid];
  const f = useMemo(() => (a && b && !others.length && da && db && da !== "sem" && db !== "sem" ? fuse([{ ...a, dna: da }, { ...b, dna: db }]) : null), [a, b, da, db, others.length]);

  const slot = (i: number, artist: Picked | undefined, dna: Read) => {
    const open = !artist && artists.length === i;
    return (
      <div className="group min-w-0">
        {artist ? (
          <div className="flex min-h-20 items-center gap-4">
            <ArtistImage decorative name={artist.name} src={artist.imageUrl} tags={[]} className="size-16 shrink-0 rounded-md bg-grafite sm:size-20" />
            <div className="min-w-0 flex-1">
              <p className="titulo truncate pb-0.5 text-[clamp(1.4rem,2.6vw,2.25rem)]">{artist.name}</p>
              <p className="truncate text-cinza">{dna === undefined ? "Lendo o DNA musical" : dna === "sem" ? "Sem gêneros no catálogo para a prévia" : dna.generos.slice(0, 3).map((g) => g.nome).join(", ")}</p>
            </div>
            <button type="button" onClick={() => remove(artist.mbid)} aria-label={`Trocar ${artist.name}`} className="botao-texto shrink-0">Trocar</button>
          </div>
        ) : open ? (
          <div className="flex min-h-20 items-center [&>*]:w-full">
            <ArtistPicker big autoFocus={picked.current} label={`Nome do ${ORDER[i]} artista`} exclude={artists.map((x) => x.mbid)} onPick={(x) => { picked.current = true; add(x); }} />
          </div>
        ) : <p className="titulo flex min-h-20 items-center text-[clamp(1.4rem,2.6vw,2.25rem)] text-cinza">Nome do {ORDER[i]} artista</p>}
        <Cord vector={dna && dna !== "sem" ? dna.vetor : null} color={artist || open ? COLORS[i] : "var(--color-linha)"} />
      </div>
    );
  };

  return (
    <section id="comecar" data-mistura aria-labelledby="t-comecar" className="margem scroll-mt-0 pt-20 lg:pt-32">
      <div className="grid gap-x-16 gap-y-4 lg:grid-cols-2 lg:items-end">
        <h2 id="t-comecar" className="titulo-largo max-w-[12ch] text-[clamp(2.1rem,4.4vw,4.5rem)]">Comece por dois nomes.</h2>
        <p className="max-w-[46ch] text-base text-cinza lg:pb-2 lg:text-lg">A busca cobre mais de dois milhões de artistas catalogados no MusicBrainz, de qualquer país e época.</p>
      </div>
      <div className="mt-10 grid gap-x-16 gap-y-4 lg:mt-14 lg:grid-cols-2">{slot(0, a, da)}{slot(1, b, db)}</div>
      {a && b && (
        <div className="mt-5 grid items-center gap-x-16 gap-y-6 lg:grid-cols-2">
          {others.length ? <p className="text-cinza">Na mistura também: {others.map((o) => o.name).join(", ")}.</p> : (
            <div className="flex items-center gap-4">
              <span className="numero w-12 text-xl text-violeta-claro" aria-hidden>{w}%</span>
              <input type="range" min={5} max={95} value={w} onChange={(e) => setWeight(a.mbid, Number(e.target.value))} className="fader flex-1" style={{ ["--v" as string]: `${((w - 5) / 90) * 100}%`, ["--cor" as string]: COLORS[0], ["--resto" as string]: COLORS[1] }} aria-label={`Influência de ${a.name}`} aria-valuetext={`${a.name} ${w}%, ${b.name} ${100 - w}%`} />
              <span className="numero w-12 text-right text-xl text-a1" aria-hidden>{100 - w}%</span>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
            <p className="text-lg leading-snug" aria-live="polite">{f && <><strong className="block font-semibold">{f.identidade}</strong><span className="text-cinza">{f.bpm} BPM, {f.afinidade}% de afinidade</span></>}</p>
            <Link href="/mix" className="botao min-h-12 px-7 text-base">Ver a fusão</Link>
          </div>
        </div>
      )}
    </section>
  );
}

const REST = "M0 40L1000 40";
/** Uma corda: reta em repouso, onda quando há DNA. Ao receber um artista, soa como se tivesse sido beliscada. */
function Cord({ vector, color }: { vector: Vector | null; color: string }) {
  const path = useRef<SVGPathElement>(null);
  const still = useStill();
  useEffect(() => {
    const el = path.current!;
    if (!vector) return el.setAttribute("d", REST);
    let raf = 0, last = 0, amp = still ? 1 : 0, speed = 0, phase = 0;
    const draw = () => el.setAttribute("d", wavePath(vector, 1000, 80, { phase, amp: amp * 0.44, samples: 140 }));
    draw();
    if (still) return;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min((t - last) / 1000, 0.04) : 0.016;
      last = t;
      speed += ((1 - amp) * 80 - speed * 5.5) * dt;
      amp += speed * dt;
      phase += dt * 1.1;
      draw();
    };
    const seen = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      last = 0;
      if (e.isIntersecting) raf = requestAnimationFrame(tick);
    });
    seen.observe(el);
    return () => { cancelAnimationFrame(raf); seen.disconnect(); };
  }, [vector, still]);
  return (
    <svg viewBox="0 0 1000 80" preserveAspectRatio="none" aria-hidden className="h-16 w-full lg:h-20">
      <path ref={path} d={REST} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" className="transition-[stroke] duration-200 group-focus-within:[stroke:var(--color-prata)]" />
    </svg>
  );
}
