"use client";
import { useSyncExternalStore } from "react";

const KEY = "sonora.movimento";
const CHANGE = "sonora:movimento";
let memory: string | null = null;

const read = () => {
  let v = memory;
  try { v = localStorage.getItem(KEY) ?? memory; } catch {}
  return v === "parado" || (v === null && matchMedia("(prefers-reduced-motion: reduce)").matches);
};
const subscribe = (fn: () => void) => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  addEventListener(CHANGE, fn);
  addEventListener("storage", fn);
  calm.addEventListener("change", fn);
  return () => { removeEventListener(CHANGE, fn); removeEventListener("storage", fn); calm.removeEventListener("change", fn); };
};

/** A pessoa já disse o que prefere. */
export const chosen = () => { try { return localStorage.getItem(KEY) !== null; } catch { return memory !== null; } };
/** Aparelho sem fôlego para a animação: ela para nesta visita, e o botão continua ali para religar. */
export const restForNow = () => { memory = "parado"; dispatchEvent(new Event(CHANGE)); };

/** Verdadeiro quando as ondas devem ficar paradas: escolha da pessoa ou do sistema dela. */
export const useStill = () => useSyncExternalStore(subscribe, read, () => false);

export function MotionToggle({ className = "" }: { className?: string }) {
  const still = useStill();
  return (
    <button type="button" className={`botao-texto ${className}`} onClick={() => {
      memory = still ? "ativo" : "parado";
      try { localStorage.setItem(KEY, memory); } catch {}
      dispatchEvent(new Event(CHANGE));
    }}>{still ? "Mover as ondas" : "Parar as ondas"}</button>
  );
}
