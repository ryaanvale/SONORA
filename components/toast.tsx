"use client";
import { createContext, useCallback, useContext, useRef, useState } from "react";

type Toast = { id: number; text: string; bad: boolean };
const Ctx = createContext<(text: string, bad?: boolean) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, set] = useState<Toast[]>([]);
  const n = useRef(0);
  const push = useCallback((text: string, bad = false) => {
    const id = ++n.current;
    set((x) => [...x.slice(-2), { id, text, bad }]);
    setTimeout(() => set((x) => x.filter((t) => t.id !== id)), bad ? 7000 : 3500);
  }, []);
  return (
    <Ctx value={push}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 top-4 z-50 flex flex-col items-center gap-2">
        {items.map((t) => (
          <p key={t.id} className={`pointer-events-auto max-w-md rounded-md px-4 py-2.5 text-sm font-medium ${t.bad ? "bg-alerta text-preto" : "bg-prata text-preto"}`}>{t.text}</p>
        ))}
      </div>
    </Ctx>
  );
}
