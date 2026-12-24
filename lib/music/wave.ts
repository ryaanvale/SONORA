import type { Vector } from "./types";

/** Cor de cada artista na mistura, pela ordem em que foi escolhido. */
export const COLORS = ["#9a6bff", "#f27bd8", "#6e9bff", "#dccfff", "#ff9a8f"];

/**
 * A onda de um DNA é síntese aditiva: cada dimensão é a amplitude de um harmônico.
 * As fases são fixas, então a operação é linear: a onda da fusão é exatamente
 * a soma ponderada das ondas dos artistas.
 */
export const HARMONICS = [1, 2, 3, 4, 5, 6, 8, 9, 11, 13];
export const PHASES = [0, 1.9, 0.7, 2.6, 4.1, 1.2, 3.3, 5.2, 0.4, 2.2];
export const GAIN = [1, 0.95, 0.9, 0.85, 0.8, 0.72, 0.62, 0.58, 0.5, 0.46];

/** Amostras no intervalo aproximado de -1 a 1. */
export function wave(v: Vector, samples = 160, phase = 0): number[] {
  const out = new Array<number>(samples);
  for (let s = 0; s < samples; s++) {
    const t = (s / (samples - 1)) * Math.PI * 2;
    let y = 0;
    for (let h = 0; h < HARMONICS.length; h++) y += ((v[h] ?? 50) / 100) * GAIN[h] * Math.sin(HARMONICS[h] * t + PHASES[h] + phase * (0.25 + h * 0.05));
    out[s] = y / 2.6;
  }
  return out;
}

/** Caminho SVG de uma linha, com a amplitude afinando nas pontas. */
export function wavePath(v: Vector, w: number, h: number, opts: { samples?: number; phase?: number; amp?: number; taper?: boolean } = {}) {
  const { samples = 160, phase = 0, amp = 0.46, taper = true } = opts;
  return wave(v, samples, phase)
    .map((y, i) => {
      const x = i / (samples - 1);
      const env = taper ? Math.sin(Math.PI * x) ** 0.7 : 1;
      return `${i ? "L" : "M"}${(x * w).toFixed(1)} ${(h / 2 - y * env * h * amp).toFixed(1)}`;
    })
    .join("");
}
