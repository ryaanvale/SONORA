"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { dnaFromTags } from "@/lib/music/dna";
import { fuse } from "@/lib/music/fusion";
import { GENRES } from "@/lib/music/genres";
import { BLOCK_TYPES, FULL_STRUCTURE } from "@/lib/music/song";
import { DIMENSIONS } from "@/lib/music/types";
import { COLORS } from "@/lib/music/wave";
import { Icon } from "../icons";
import { chosen, MotionToggle, restForNow, useStill } from "../motion";
import type { createScene } from "./engine";
import { POSE, STANZA_TOP, type Pose } from "./poses";

const OPTIONS = [...GENRES].sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
const nameOf = (id: string) => GENRES.find((g) => g.id === id)!.nome;

/**
 * Abertura da SONORA. Um só objeto conta o produto inteiro enquanto a página rola:
 * dois DNAs feitos de dez cordas, as ondas que eles formam, a soma, a letra e a capa.
 * Os textos rolam no fluxo normal da página; sem JavaScript ou sem WebGL, continuam
 * todos ali, sobre uma imagem parada.
 */
export function Opening({ short = false }: { short?: boolean }) {
  const [a, setA] = useState("psychedelic rock");
  const [b, setB] = useState("trap");
  const [w, setW] = useState(60);
  const still = useStill();
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const rows = useRef<HTMLDivElement>(null);
  const sum = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const story = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof createScene>>(null);

  const { dnas, f } = useMemo(() => {
    const dnas = [a, b].map((g) => dnaFromTags([{ name: g, count: 1 }])!);
    return { dnas, f: fuse([{ mbid: "a", name: a, weight: w, dna: dnas[0] }, { mbid: "b", name: b, weight: 100 - w, dna: dnas[1] }]) };
  }, [a, b, w]);
  const mix = useRef({ a: dnas[0].vetor, b: dnas[1].vetor, weight: w });

  useEffect(() => {
    mix.current = { a: dnas[0].vetor, b: dnas[1].vetor, weight: w };
    scene.current?.mix(mix.current);
  }, [dnas, w]);

  const [failed, setFailed] = useState(false);
  const rest = useRef(still);
  useEffect(() => {
    rest.current = still;
    scene.current?.still(still);
  }, [still]);

  useEffect(() => {
    let gone = false;
    import("./engine").then(({ createScene }) => {
      if (gone) return;
      const chapters = [...story.current!.children].map((el) => ({ el: el as HTMLElement, text: el.firstElementChild as HTMLElement, pose: Number((el as HTMLElement).dataset.pose) }));
      try {
        scene.current = createScene({ stage: stage.current!, canvas: canvas.current!, chapters, regions: { rows: rows.current!, sum: sum.current!, sheet: sheet.current!, cover: cover.current! } }, mix.current, { still: rest.current, onSlow: chosen() ? undefined : restForNow });
      } catch (e) {
        console.error(e);
      }
      if (scene.current) stage.current!.dataset.viva = "";
      else setFailed(true);
    }, () => !gone && setFailed(true));
    return () => { gone = true; scene.current?.destroy(); scene.current = null; };
  }, []);

  const genre = (value: string, set: (v: string) => void, i: number) => (
    <label className={`flex min-w-0 flex-1 items-center gap-2 ${i ? "justify-end" : ""}`}>
      <span className="size-2.5 shrink-0 rounded-full" style={{ background: COLORS[i] }} aria-hidden />
      <span className="sr-only">{i ? "Segundo" : "Primeiro"} gênero</span>
      <select value={value} onChange={(e) => set(e.target.value)} className="min-h-11 w-full min-w-0 max-w-52 text-ellipsis border-b border-borda bg-preto pr-1 font-semibold hover:border-prata">
        {OPTIONS.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}
      </select>
    </label>
  );

  return (
    <section aria-label="O que a SONORA faz" className="abertura relative -mt-14 bg-preto lg:-mt-16">
      <div ref={stage} className="palco sticky top-0 h-lvh overflow-hidden">
        {failed ? <Still /> : <noscript><Still /></noscript>}
        <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full opacity-0 transition-opacity duration-700 [[data-viva]>&]:opacity-100" />

        <div className="legenda absolute inset-x-4 top-[6.25rem] h-[min(45svh,calc(100svh-27.5rem))] opacity-[var(--dimensoes,0)] baixa:left-1/2 baixa:top-24 baixa:h-[calc(100svh-10.5rem)] lg:left-[46%] lg:right-[var(--margem)] lg:top-[14svh] lg:h-[74svh]">
          <table className="block size-full text-sm">
            <caption className="sr-only">DNA musical de {nameOf(a)} e de {nameOf(b)}, de 0 a 100</caption>
            <thead className="sr-only"><tr><th>Dimensão</th><th>{nameOf(a)}</th><th>{nameOf(b)}</th></tr></thead>
            <tbody className="grid size-full grid-rows-10">
              {DIMENSIONS.map((d, i) => (
                <tr key={d.id} className="grid grid-cols-[7.75rem_minmax(0,1fr)_2rem_2rem] items-center lg:grid-cols-[10.5rem_minmax(0,1fr)_3rem_3rem] lg:text-base">
                  <th scope="row" className="text-left font-medium">{d.nome}</th>
                  <td className="numero col-start-3 text-right text-violeta-claro">{dnas[0].vetor[i]}</td>
                  <td className="numero text-right text-a1">{dnas[1].vetor[i]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div ref={rows} aria-hidden className="absolute inset-y-0 left-[8.25rem] right-[4.75rem] lg:left-[11.5rem] lg:right-[6.5rem]" />
        </div>
        <div ref={sum} aria-hidden className="absolute inset-x-0 top-[6.25rem] h-[min(34svh,calc(100svh-32rem))] baixa:left-1/2 baixa:top-24 baixa:h-[calc(100svh-10.5rem)] lg:left-[38%] lg:top-[10svh] lg:h-[68svh]" />
        <div className="legenda absolute left-4 right-4 top-[8rem] h-[min(42svh,calc(100svh-26rem))] opacity-[var(--letra,0)] baixa:left-1/2 baixa:top-28 baixa:h-[calc(100svh-11.5rem)] lg:left-auto lg:right-[9%] lg:top-[19svh] lg:h-[70svh] lg:w-[40%]">
          <ol aria-label="Partes da letra" className="text-sm font-medium lg:text-base">
            {FULL_STRUCTURE.map((t, i) => <li key={t} className="absolute left-0 leading-none" style={{ top: `${(STANZA_TOP[i] * 100).toFixed(2)}%` }}>{BLOCK_TYPES[t]}</li>)}
          </ol>
          <div ref={sheet} aria-hidden className="absolute inset-y-0 left-[8rem] right-0 lg:left-[10rem]" />
        </div>
        <div ref={cover} aria-hidden className="absolute left-1/2 top-[6.5rem] aspect-square h-[min(40svh,calc(100svh-27rem),calc(100vw-2rem))] -translate-x-1/2 baixa:left-3/4 baixa:h-[calc(100svh-11rem)] lg:left-auto lg:right-[9%] lg:top-[17svh] lg:h-[66svh] lg:translate-x-0" />

        <div className="absolute right-1.5 top-14 z-10 flex lg:bottom-9 lg:right-[calc(var(--margem)-0.625rem)] lg:top-auto">
          <MotionToggle className="min-h-11 px-2.5" />
          <a href="#comecar" className="botao-texto min-h-11 px-2.5">Pular abertura<Icon name="baixo" size={15} /></a>
        </div>
      </div>

      <div ref={story} className="pointer-events-none relative -mt-[100lvh]">
        <Chapter pose={POSE.helice} long="h-[135svh]">
          <h1 className="titulo-largo max-w-[10.6em] text-[8.6vw] sm:max-w-none sm:text-[min(5.5vw,6rem)] baixa:text-[4.2vw]">Que música <br className="sm:hidden" />existe <br className="hidden sm:block" />entre <br className="sm:hidden" />dois artistas?</h1>
          <p className="mt-5 max-w-[52ch] text-base text-cinza lg:text-lg">Escolha de dois a cinco nomes, de qualquer época. A SONORA cruza o DNA musical deles e escreve com você uma letra inédita.</p>
          <div className="mt-7 flex flex-wrap gap-2.5">
            <Link href="/mix" className="botao min-h-12 px-6 text-base">Abrir o Artist Mix</Link>
            <Link href="/explorar" className="botao-quieto min-h-12 bg-preto px-5 text-base">Explorar artistas</Link>
          </div>
        </Chapter>
        {!short && (
          <Chapter pose={POSE.dimensoes} long="h-[135svh]">
            <h2 className="titulo-largo max-w-[13ch] text-[clamp(1.9rem,3.5vw,3.9rem)]">Um DNA musical tem dez dimensões.</h2>
            <p className="mt-4 max-w-[40ch] text-base text-cinza lg:text-lg">Cada uma vibra numa frequência. A SONORA calcula as dez pelos gêneros que o MusicBrainz registra para cada artista.</p>
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1 font-semibold">
              {[a, b].map((g, i) => <span key={i} className="flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-full" style={{ background: COLORS[i] }} />{nameOf(g)}</span>)}
            </p>
          </Chapter>
        )}
        <Chapter pose={POSE.soma} long="h-[150svh]">
          <h2 className="titulo-largo max-w-[13ch] text-[clamp(1.9rem,3.5vw,3.9rem)]">A fusão é a soma das ondas.</h2>
          <p className="mt-4 max-w-[40ch] text-base text-cinza lg:text-lg">Troque os gêneros e mude a influência de cada um. A linha clara é o resultado.</p>
          <div className="mt-4 w-full max-w-md lg:w-[28rem]">
            <div className="flex items-center justify-between gap-5">{genre(a, setA, 0)}{genre(b, setB, 1)}</div>
            <input type="range" min={5} max={95} value={w} onChange={(e) => setW(Number(e.target.value))} className="fader mt-2" style={{ ["--v" as string]: `${((w - 5) / 90) * 100}%`, ["--cor" as string]: COLORS[0], ["--resto" as string]: COLORS[1] }} aria-label="Influência do primeiro gênero" aria-valuetext={`${w}% do primeiro, ${100 - w}% do segundo`} />
            <div className="numero flex justify-between text-cinza" aria-hidden><span>{w}%</span><span>{100 - w}%</span></div>
            <p className="mt-2 leading-snug lg:text-lg" aria-live="polite"><strong className="block font-semibold">{f.identidade}</strong>{f.bpm} BPM, {f.afinidade}% de afinidade</p>
          </div>
        </Chapter>
        {!short && (
          <>
            <Chapter pose={POSE.letra} long="h-[135svh]">
              <h2 className="titulo-largo max-w-[13ch] text-[clamp(1.9rem,3.5vw,3.9rem)]">Da soma sai uma letra inteira.</h2>
              <p className="mt-4 max-w-[40ch] text-base text-cinza lg:text-lg">Você escolhe tema, clima, ritmo e idioma. A IA que escreve recebe só o DNA da fusão, sem o nome de nenhum artista.</p>
            </Chapter>
            <Chapter pose={POSE.capa} long="h-[120svh]">
              <h2 className="titulo-largo max-w-[13ch] text-[clamp(1.9rem,3.5vw,3.9rem)]">Depois, quem mexe é você.</h2>
              <p className="mt-4 max-w-[40ch] text-base text-cinza lg:text-lg">Reescreva um verso, compare versões, exporte em PDF ou TXT e publique. A capa é desenhada pela própria onda.</p>
            </Chapter>
          </>
        )}
      </div>
    </section>
  );
}

/** Sem WebGL ou sem JavaScript, uma imagem da mesma cena. */
const Still = () => (
  <picture>
    <source media="(min-width: 64rem)" srcSet="/abertura-larga.webp" />
    <img src="/abertura.webp" alt="" className="absolute inset-0 size-full object-cover object-top" />
  </picture>
);

/** Quem chega pelo teclado vê o capítulo inteiro, e não só a borda onde o foco entrou. */
function settle(e: React.FocusEvent<HTMLDivElement>) {
  if (!e.target.matches(":focus-visible")) return;
  const el = e.currentTarget;
  const y = el.getBoundingClientRect().top + scrollY + (el.offsetHeight - (el.firstElementChild as HTMLElement).offsetHeight) * 0.4;
  if (Math.abs(scrollY - y) > innerHeight * 0.15) scrollTo({ top: y });
}

/** O texto fica preso à tela enquanto o capítulo passa e depois sobe com a página. */
function Chapter({ pose, long, children }: { pose: Pose; long: string; children: React.ReactNode }) {
  return (
    <div data-pose={pose} onFocus={settle} className={`${long} baixa:h-auto`}>
      <div className="margem sticky top-0 flex h-svh items-end baixa:static baixa:h-auto baixa:min-h-svh baixa:pt-20 pb-[calc(3.5rem+env(safe-area-inset-bottom)+1.25rem)] lg:pb-12">
        <div className="pointer-events-auto opacity-[calc(1-var(--fora,0))] baixa:max-w-[46vw]">{children}</div>
      </div>
    </div>
  );
}
