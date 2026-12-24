"use client";
import { useEffect, useRef } from "react";
import { useStill } from "./motion";
import type { Vector } from "@/lib/music/types";
import { COLORS, wavePath } from "@/lib/music/wave";

/** Onda parada, para cards e capas. */
export function Glyph({ vector, color = "var(--color-a0)", className }: { vector: Vector; color?: string; className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} preserveAspectRatio="none" aria-hidden>
      {[4, 3, 2, 1, 0].map((k) => (
        <path key={k} d={wavePath(vector, 200, 200, { phase: k * 1.1, samples: 90, amp: 0.4 - k * 0.06 })} fill="none" stroke={color} strokeWidth={k ? 1.25 : 2.5} opacity={k ? 0.62 - k * 0.11 : 1} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

/**
 * As ondas dos artistas atrás e, em destaque, a soma ponderada delas.
 * Anima só enquanto está visível e enquanto a pessoa não pede as ondas paradas.
 */
export function FusionWave({ sources, fused, className, label }: { sources: { vector: Vector; weight: number }[]; fused: Vector; className?: string; label: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const data = useRef({ sources, fused });
  const paint = useRef<(phase: number) => void>(() => {});
  const phase = useRef(0);
  const still = useStill();

  useEffect(() => {
    data.current = { sources, fused };
    paint.current(phase.current);
  });

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    paint.current = (ph) => {
      const { sources: s, fused: f } = data.current;
      const paths = el.querySelectorAll("path");
      s.forEach((x, i) => paths[i]?.setAttribute("d", wavePath(x.vector, 1000, 320, { phase: ph + i * 1.3, amp: 0.2 + (x.weight / 100) * 0.24 })));
      paths[s.length]?.setAttribute("d", wavePath(f, 1000, 320, { phase: ph, amp: 0.44 }));
    };
    paint.current(phase.current);
    if (still) return;
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 33) return;
      phase.current += Math.min(t - last, 60) * 0.0011;
      last = t;
      paint.current(phase.current);
    };
    const seen = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) raf = requestAnimationFrame(tick);
    });
    seen.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
    };
  }, [still]);

  return (
    <svg ref={svg} viewBox="0 0 1000 320" preserveAspectRatio="none" className={className} role="img" aria-label={label}>
      {sources.map((s, i) => (
        <path key={i} d={wavePath(s.vector, 1000, 320, { phase: i * 1.3, amp: 0.2 + (s.weight / 100) * 0.24 })} fill="none" stroke={COLORS[i]} strokeWidth={1.75} opacity={0.4 + s.weight / 170} vectorEffect="non-scaling-stroke" />
      ))}
      <path d={wavePath(fused, 1000, 320, { amp: 0.44 })} fill="none" stroke="var(--color-prata)" strokeWidth={3} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
