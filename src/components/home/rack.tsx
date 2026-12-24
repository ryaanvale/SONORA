import Link from "next/link";
import { IDEAS } from "@/lib/ideas";
import { Strip } from "./strip";

/** Combinações em lista: nomes grandes, resultado calculado e a onda de cada par. */
export function Rack() {
  return (
    <section aria-labelledby="t-combinacoes" className="margem mt-28 lg:mt-44">
      <h2 id="t-combinacoes" className="titulo-largo max-w-[19ch] text-[clamp(1.9rem,3.5vw,3.5rem)]">Combinações para experimentar</h2>
      <p className="mt-4 max-w-[62ch] text-cinza">Prévia calculada pelo gênero principal de cada artista. Ao abrir, a SONORA lê o catálogo e refaz a conta com o DNA completo.</p>
      <ul className="mt-9 border-t border-linha">
        {IDEAS.map((x, n) => (
          <li key={x.href} className="border-b border-linha">
            <Link href={x.href} className="group relative grid gap-x-8 gap-y-1 py-4 lg:grid-cols-[minmax(0,1fr)_15rem_minmax(0,17rem)] lg:items-center lg:py-0">
              <span className="titulo flex flex-wrap items-baseline gap-x-3 text-[clamp(1.45rem,2.7vw,2.5rem)] lg:py-6">
                <span className="transition-colors duration-300 group-hover:text-violeta-claro group-focus-visible:text-violeta-claro">{x.nomes[0]}</span>
                <span className="font-sans text-base font-normal tracking-normal text-cinza">com</span>
                <span className="transition-colors duration-300 group-hover:text-a1 group-focus-visible:text-a1">{x.nomes[1]}</span>
              </span>
              <span className="leading-snug">{x.identidade}<span className="lg:hidden">, </span><span className="text-cinza lg:block">{x.bpm} BPM</span></span>
              <Strip sources={x.vetores} fused={x.fusao} phase={n * 1.7} className="mt-1 h-11 w-full opacity-60 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 lg:mt-0 lg:h-[5.5rem]" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
