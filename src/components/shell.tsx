"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/actions/auth";
import { MIN_ARTISTS } from "@/lib/music/fusion";
import { COLORS } from "@/lib/music/wave";
import { Icon, type IconName } from "./icons";
import { useMix } from "./mix-store";
import { MotionToggle } from "./motion";
import { Wordmark } from "./wordmark";

type Viewer = { username: string; displayName: string } | null;
const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Início", icon: "casa" },
  { href: "/explorar", label: "Explorar", icon: "busca" },
  { href: "/mix", label: "Artist Mix", icon: "mix" },
  { href: "/estudio", label: "Estúdio", icon: "estudio" },
  { href: "/comunidade", label: "Comunidade", icon: "gente" },
  { href: "/biblioteca", label: "Biblioteca", icon: "biblioteca" },
];

export function Shell({ viewer, children }: { viewer: Viewer; children: React.ReactNode }) {
  const path = usePathname();
  const { over, busy } = useStage(path);
  const active = (h: string) => (h === "/" ? path === "/" : path === h || path.startsWith(`${h}/`) || (h === "/explorar" && path.startsWith("/artistas")) || (h === "/comunidade" && path.startsWith("/criador")));
  // Nas próprias páginas de conta, o destino depois de entrar é o início.
  const next = encodeURIComponent(/^\/(entrar|cadastro|recuperar-senha|nova-senha)/.test(path) ? "/" : path);
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#conteudo" className="fixed left-4 top-2 z-50 -translate-y-20 rounded-md bg-prata px-4 py-2.5 font-semibold text-preto focus:translate-y-0">Pular para o conteúdo</a>

      <header className={`margem sticky top-0 z-40 flex h-14 items-center border-b transition-colors duration-300 lg:h-16 ${over ? "border-transparent" : "tampa border-linha"}`}>
        <Link href="/" aria-label="SONORA, início" className="-ml-1 flex min-h-11 items-center px-1"><Wordmark className="text-[1.45rem] lg:text-[1.6rem]" /></Link>
        <nav aria-label="Principal" className="ml-10 hidden h-full gap-7 lg:flex">
          {NAV.slice(1).map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} className={`flex items-center border-b-2 pt-0.5 font-medium transition-colors ${active(n.href) ? "border-violeta text-prata" : "border-transparent text-cinza hover:text-prata"}`}>{n.label}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {viewer ? <Account viewer={viewer} /> : (
            <>
              <Link href={`/entrar?next=${next}`} className="botao-texto min-h-11 px-3 font-medium text-prata">Entrar</Link>
              <Link href={`/cadastro?next=${next}`} className="botao-quieto hidden sm:inline-flex">Criar conta</Link>
            </>
          )}
        </div>
      </header>

      <main id="conteudo" tabIndex={-1} className="min-h-[calc(100dvh-4rem)] min-w-0 flex-1 pb-20 outline-none">{children}</main>
      <Footer />

      <div className="fixed inset-x-0 bottom-0 z-30">
        {path !== "/mix" && !path.startsWith("/estudio/") && !busy && <MixTray />}
        <nav aria-label="Principal, no rodapé" className="tampa grid grid-cols-6 border-t border-linha pb-[env(safe-area-inset-bottom)] lg:hidden">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} className={`flex h-14 flex-col items-center justify-center gap-1 text-[0.6875rem] ${active(n.href) ? "text-prata" : "text-cinza"}`}>
              <Icon name={n.icon} size={20} />{n.label.replace("Artist ", "")}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}

/**
 * Enquanto a abertura da página inicial está presa à tela, o topo fica sem fundo. E a bandeja da mistura
 * sai de cena enquanto a tela já mostra a mistura por outro meio (data-mistura).
 */
function useStage(path: string) {
  const [over, setOver] = useState(path === "/");
  const [busy, setBusy] = useState(path === "/");
  useEffect(() => {
    const film = document.querySelector<HTMLElement>(".abertura");
    const own = document.querySelectorAll("[data-mistura]");
    const read = () => setOver(!!film && film.getBoundingClientRect().bottom > innerHeight - 8);
    read();
    setBusy(own.length > 0);
    const seen = new Set<Element>();
    const mix = new IntersectionObserver((es) => {
      es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
      setBusy(seen.size > 0);
    });
    own.forEach((el) => mix.observe(el));
    if (film) {
      addEventListener("scroll", read, { passive: true });
      addEventListener("resize", read);
    }
    return () => { mix.disconnect(); removeEventListener("scroll", read); removeEventListener("resize", read); };
  }, [path]);
  return { over, busy };
}

function Account({ viewer }: { viewer: NonNullable<Viewer> }) {
  const menu = useRef<HTMLDivElement>(null);
  const close = () => menu.current?.hidePopover();
  const item = "flex min-h-11 w-full items-center rounded px-3 text-left font-medium hover:bg-fumo";
  return (
    <>
      <button type="button" popoverTarget="conta" className="botao-texto min-h-11 max-w-44 px-2 font-medium text-prata"><span className="truncate">{viewer.displayName}</span><Icon name="abrir" size={16} /></button>
      <div ref={menu} id="conta" popover="auto" className="fixed inset-auto right-[var(--margem)] top-[3.75rem] m-0 w-60 rounded-md border border-borda bg-grafite p-1.5 text-prata">
        <p className="truncate px-3 py-2 text-sm text-cinza">@{viewer.username}</p>
        <Link href="/perfil" onClick={close} className={item}>Seu perfil</Link>
        <Link href={`/criador/${viewer.username}`} onClick={close} className={item}>Página pública</Link>
        <form action={signOut}><button className={item}>Sair</button></form>
      </div>
    </>
  );
}

function Footer() {
  const out = (href: string, label: string) => <a href={href} target="_blank" rel="noreferrer" className="underline decoration-borda underline-offset-4 hover:text-prata">{label}</a>;
  return (
    <footer className="margem border-t border-linha pb-[calc(9rem+env(safe-area-inset-bottom))] pt-8 lg:pb-24">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
        <Wordmark className="text-xl" />
        <MotionToggle className="-mr-1.5 min-h-11" />
      </div>
      <p className="mt-3 max-w-[50ch] text-sm leading-relaxed text-cinza">
        Dados de artistas: {out("https://musicbrainz.org", "MusicBrainz")}, {out("https://listenbrainz.org", "ListenBrainz")}, {out("https://www.wikidata.org", "Wikidata")} e {out("https://pt.wikipedia.org", "Wikipédia")}. Fotos do {out("https://commons.wikimedia.org", "Wikimedia Commons")}, com autoria e licença na página de cada artista. As letras são escritas com auxílio de inteligência artificial, e os artistas citados não participam delas.
      </p>
    </footer>
  );
}

/** No lugar do player, a SONORA tem a mistura em andamento, presente em todas as páginas. */
function MixTray() {
  const { ready, artists, remove } = useMix();
  if (!ready || !artists.length) return null;
  const missing = MIN_ARTISTS - artists.length;
  return (
    <section aria-label="Sua mistura" className="border-t border-linha bg-grafite">
      <div className="flex h-1" aria-hidden>{artists.map((a, i) => <span key={a.mbid} style={{ width: `${a.weight}%`, background: COLORS[i] }} />)}</div>
      <div className="margem flex items-center gap-3 py-2">
        <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto [scrollbar-width:none]">
          {artists.map((a, i) => (
            <li key={a.mbid} className="flex shrink-0 items-center gap-2 rounded-md bg-fumo pl-3 text-sm">
              <span className="size-2 rounded-full" style={{ background: COLORS[i] }} aria-hidden />
              <span className="max-w-40 truncate font-medium">{a.name}</span>
              <button onClick={() => remove(a.mbid)} aria-label={`Tirar ${a.name} da mistura`} className="grid h-10 w-9 place-items-center text-cinza hover:text-prata pointer-coarse:size-11"><Icon name="fechar" size={14} /></button>
            </li>
          ))}
          {missing > 0 && <li className="hidden shrink-0 items-center text-sm text-cinza sm:flex">Escolha mais um artista para fundir.</li>}
        </ul>
        <Link href="/mix" className="botao shrink-0">{missing > 0 ? "Abrir o mix" : "Ver a fusão"}</Link>
      </div>
    </section>
  );
}
