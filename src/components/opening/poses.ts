import { FULL_STRUCTURE, type BlockType } from "@/lib/music/song";

/** As cinco poses da cena, na ordem em que a página as conta. */
export const POSE = { helice: 0, dimensoes: 1, soma: 2, letra: 3, capa: 4 } as const;
export type Pose = (typeof POSE)[keyof typeof POSE];

/**
 * Na pose "letra", cada um dos 20 filamentos vira uma linha escrita. Aqui está
 * quantas linhas cada parte da música recebe, na ordem de FULL_STRUCTURE.
 */
export const LINES: Record<Exclude<BlockType, "extra">, number> = { introducao: 2, verso1: 3, pre_refrao: 2, refrao: 3, verso2: 3, ponte: 2, refrao_final: 3, encerramento: 2 };
export const STANZAS = FULL_STRUCTURE.map((t) => LINES[t as keyof typeof LINES]);
/** Respiro entre as partes, medido em linhas. */
export const STANZA_GAP = 0.95;
export const SHEET_UNITS = STANZAS.reduce((a, b) => a + b, 0) + (STANZAS.length - 1) * STANZA_GAP;
/** Início de cada parte na folha, de 0 a 1. */
export const STANZA_TOP = STANZAS.map((_, i) => (STANZAS.slice(0, i).reduce((a, b) => a + b, 0) + i * STANZA_GAP) / SHEET_UNITS);
