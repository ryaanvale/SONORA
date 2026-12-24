import { redactNames } from "@/lib/music/names";
import { BLOCK_TYPES, type Block, type Proposal } from "@/lib/music/song";

export type AudioBrief = {
  estilos: string[];
  evitar: string[];
  bpm: number;
  duracaoMs: number;
  trechos: { nome: string; linhas: string[]; duracaoMs: number; estilos: string[] }[];
};

const MAX_TOTAL = 600_000;
const bar = (bpm: number) => (60_000 / bpm) * 4;

/** Transforma letra e proposta em instruções de produção. Nomes de artistas são retirados. */
export function audioBrief(blocks: Block[], p: Proposal, names: string[]): AudioBrief {
  const clean = (s: string) => redactNames(s, names, "").replace(/\s+/g, " ").trim();
  const perLine = bar(p.bpm) * (p.bpm >= 110 ? 2 : 1); // uma linha ocupa 1 compasso lento ou 2 rápidos
  const trechos = blocks
    .map((b) => {
      const linhas = b.texto.split("\n").map((l) => l.trim().replace(/[{}[\]]/g, "").slice(0, 200)).filter(Boolean).slice(0, 29);
      const wanted = Math.max(linhas.length, 2) * perLine;
      const bars = Math.max(2, Math.round(wanted / bar(p.bpm)));
      return { nome: BLOCK_TYPES[b.tipo], linhas, duracaoMs: Math.round(Math.min(120_000, Math.max(3_000, bars * bar(p.bpm)))), estilos: [clean(b.direcao).slice(0, 200)].filter(Boolean) };
    })
    .filter((t) => t.linhas.length || t.estilos.length);
  const total = trechos.reduce((s, t) => s + t.duracaoMs, 0);
  const k = total > MAX_TOTAL ? MAX_TOTAL / total : 1;
  trechos.forEach((t) => (t.duracaoMs = Math.max(3_000, Math.floor(t.duracaoMs * k))));
  return {
    estilos: [p.identidade, `${p.bpm} BPM`, p.tonalidade, ...p.instrumentacao.slice(0, 4)].map(clean).filter(Boolean),
    evitar: ["imitation of a real singer", "low quality"],
    bpm: p.bpm,
    duracaoMs: trechos.reduce((s, t) => s + t.duracaoMs, 0),
    trechos,
  };
}
