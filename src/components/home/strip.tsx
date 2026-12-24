"use client";
import type { Vector } from "@/lib/music/types";
import { COLORS, wavePath } from "@/lib/music/wave";

/** As duas ondas e a soma, paradas. O desenho nasce dos números, então a página carrega só os números. */
export function Strip({ sources, fused, phase, className }: { sources: Vector[]; fused: Vector; phase: number; className: string }) {
  return (
    <svg viewBox="0 0 400 88" preserveAspectRatio="none" aria-hidden className={className}>
      {sources.map((v, i) => <path key={i} d={wavePath(v, 400, 88, { samples: 80, amp: 0.4, phase })} fill="none" stroke={COLORS[i]} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />)}
      <path d={wavePath(fused, 400, 88, { samples: 80, amp: 0.48, phase })} fill="none" stroke="var(--color-prata)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** A onda de um artista em eco, para preencher uma faixa larga. */
export function Ripple({ vector, className }: { vector: Vector; className: string }) {
  return (
    <svg viewBox="0 0 1440 600" preserveAspectRatio="xMidYMid slice" aria-hidden className={className}>
      {[0, 1, 2, 3, 4, 5].map((k) => <path key={k} d={wavePath(vector, 1440, 600, { samples: 170, phase: k * 0.55, taper: false, amp: 0.24 + k * 0.024 })} fill="none" stroke="var(--color-violeta-escuro)" strokeWidth={1.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
    </svg>
  );
}
