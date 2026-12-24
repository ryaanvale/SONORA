"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { COUNTRIES } from "@/lib/catalog/countries";
import { FAMILIES, GENRES } from "@/lib/music/genres";
import { Icon } from "./icons";

export type Filters = { q: string; genero: string; pais: string; decada: string; tipo: string };
const DECADES = ["2020", "2010", "2000", "1990", "1980", "1970", "1960", "1950", "1940", "1930", "1920", "1910", "1900", "1800", "1700"];

export function ExploreFilters({ initial, children }: { initial: Filters; children: React.ReactNode }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sent = useRef(JSON.stringify(initial));

  // Voltar e avançar do navegador, ou um link para outro filtro, atualizam os campos.
  const incoming = JSON.stringify(initial);
  useEffect(() => {
    if (incoming !== sent.current) {
      sent.current = incoming;
      setF(JSON.parse(incoming));
    }
  }, [incoming]);

  const go = (next: Filters, delay = 0) => {
    setF(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const clean = { ...next, q: next.q.trim() };
      sent.current = JSON.stringify(clean);
      const qs = new URLSearchParams(Object.entries(clean).filter(([, v]) => v));
      start(() => router.replace(`/explorar${qs.size ? `?${qs}` : ""}`, { scroll: false }));
    }, delay);
  };
  const any = Object.values(f).some(Boolean);
  const select = (k: keyof Filters, label: string, options: React.ReactNode) => (
    <label className="min-w-0 flex-1 basis-36">
      <span className="sr-only">{label}</span>
      <select value={f[k]} onChange={(e) => go({ ...f, [k]: e.target.value })} className={`campo min-h-11 ${f[k] ? "border-violeta" : ""}`}><option value="">{label}</option>{options}</select>
    </label>
  );
  return (
    <>
      <form role="search" onSubmit={(e) => { e.preventDefault(); go(f); }} className="mb-8">
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cinza"><Icon name="busca" size={22} /></span>
          <input type="search" value={f.q} onChange={(e) => go({ ...f, q: e.target.value }, 450)} placeholder="Um nome, ou um som: rock psicodélico brasileiro anos 70" aria-label="Buscar artistas" className="campo min-h-14 pl-13 text-lg" autoComplete="off" />
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          {select("genero", "Todos os gêneros", <>
            {f.genero && !GENRES.some((g) => g.id === f.genero) && <option value={f.genero}>{f.genero}</option>}
            {Object.entries(FAMILIES).map(([id, nome]) => <optgroup key={id} label={nome}>{GENRES.filter((g) => g.familia === id).map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}</optgroup>)}
          </>)}
          {select("pais", "Todos os países", COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.nome}</option>))}
          {select("decada", "Todas as épocas", DECADES.map((d) => <option key={d} value={d}>{Number(d) < 1900 ? `Século ${d === "1800" ? "XIX" : "XVIII"}` : `Anos ${d}`}</option>))}
          {select("tipo", "Solo e grupos", <><option value="person">Solo</option><option value="group">Grupos</option><option value="orchestra">Orquestras</option><option value="choir">Coros</option></>)}
          {any && <button type="button" onClick={() => go({ q: "", genero: "", pais: "", decada: "", tipo: "" })} className="botao-texto">Limpar</button>}
        </div>
      </form>
      <div aria-busy={pending} className={`transition-opacity ${pending ? "opacity-45" : ""}`}>{children}</div>
      <p role="status" className="sr-only">{pending ? "Buscando" : ""}</p>
    </>
  );
}
