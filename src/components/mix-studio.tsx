"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IDEAS } from "@/lib/ideas";
import { fuse, MAX_ARTISTS, MIN_ARTISTS, type Fusion, type GenreMode, type RhythmMode } from "@/lib/music/fusion";
import { LANGUAGES, MOODS, THEMES, type Proposal } from "@/lib/music/song";
import { TRAITS, type MixArtist, type MusicalDNA } from "@/lib/music/types";
import { ArtistImage } from "./artist-card";
import { ArtistPicker } from "./artist-picker";
import { Choice } from "./choice";
import { DimensionChart } from "./dimension-chart";
import { Icon } from "./icons";
import { useMix, type PickInput } from "./mix-store";
import { COLORS } from "@/lib/music/wave";
import { FusionWave } from "./wave";

type DnaState = { status: "lendo" } | { status: "erro"; error: string } | { status: "sem" } | { status: "ok"; dna: MusicalDNA; refining: boolean };
type Concept = Proposal & { gancho?: string };
const STEPS = [
  { id: "dna", label: "Lendo o DNA dos artistas" },
  { id: "identidade", label: "Definindo a identidade da fusão" },
  { id: "letra", label: "Escrevendo e revisando a letra" },
  { id: "salvando", label: "Salvando no estúdio" },
];
const opts = (xs: string[]) => xs.map((x) => ({ value: x, label: x }));

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try { r = await fetch(url, init); } catch { throw new Error("Sem conexão com o servidor. Confira a internet e tente de novo."); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error ?? "Algo falhou. Tente de novo."), { code: d.code });
  return d as T;
}
const post = (body: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export function MixStudio({ logged, ai, db }: { logged: boolean; ai: boolean; db: boolean }) {
  const mix = useMix();
  const { artists, options, setOptions, ready } = mix;
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [dnas, setDnas] = useState<Record<string, DnaState>>({});
  const [resolving, setResolving] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const asked = useRef(new Set<string>());
  const [concept, setConcept] = useState<{ key: string; data: Concept } | null>(null);
  const [thinking, setThinking] = useState(false);
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [customTheme, setCustomTheme] = useState(false);
  const [customLang, setCustomLang] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (options.tema && !THEMES.includes(options.tema)) setCustomTheme(true);
    if (!LANGUAGES.includes(options.idioma)) setCustomLang(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // /mix?com=Raul Seixas|Orochi busca os nomes no catálogo e monta a mistura.
  const com = params.get("com");
  const de = params.get("de");
  const handled = useRef("");
  useEffect(() => {
    if (!ready || !com || handled.current === com) return;
    handled.current = com;
    const from = (de ?? "").split("|");
    const names = com.split("|").map((n, i) => ({ nome: n.trim(), pais: from[i] ?? "" })).filter((n) => n.nome).slice(0, MAX_ARTISTS);
    (async () => {
      const found: PickInput[] = [];
      const failed: string[] = [];
      for (const n of names) {
        setResolving(n.nome);
        try {
          const { artist: a } = await api<{ artist: PickInput }>(`/api/artists/resolve?${new URLSearchParams(n)}`);
          if (!found.some((f) => f.mbid === a.mbid)) found.push({ mbid: a.mbid, name: a.name, imageUrl: a.imageUrl, note: a.note });
        } catch (e) { failed.push(`${n.nome}: ${(e as Error).message}`); }
      }
      if (found.length) mix.replaceAll(found);
      setNotice(failed.join(" "));
      setResolving(null);
      router.replace("/mix", { scroll: false });
    })();
  }, [ready, com, de, mix, router]);

  const loadDna = useCallback(async (mbid: string) => {
    asked.current.add(mbid);
    setDnas((d) => ({ ...d, [mbid]: { status: "lendo" } }));
    try {
      const r = await api<{ dna: MusicalDNA | null; refinavel: boolean }>(`/api/artists/${mbid}/dna`);
      const base = r.dna;
      setDnas((d) => ({ ...d, [mbid]: base ? { status: "ok", dna: base, refining: r.refinavel } : r.refinavel ? { status: "lendo" } : { status: "sem" } }));
      if (!r.refinavel) return;
      try {
        const { dna } = await api<{ dna: MusicalDNA }>(`/api/artists/${mbid}/dna`, { method: "POST" });
        setDnas((d) => ({ ...d, [mbid]: { status: "ok", dna, refining: false } }));
      } catch (e) {
        // A estimativa por gêneros continua valendo se o refinamento falhar.
        setDnas((d) => ({ ...d, [mbid]: base ? { status: "ok", dna: base, refining: false } : { status: "erro", error: (e as Error).message } }));
      }
    } catch (e) {
      setDnas((d) => ({ ...d, [mbid]: { status: "erro", error: (e as Error).message } }));
    }
  }, []);
  useEffect(() => { if (ready) artists.forEach((a) => !asked.current.has(a.mbid) && loadDna(a.mbid)); }, [ready, artists, loadDna]);

  const complete: MixArtist[] = artists.flatMap((a) => { const d = dnas[a.mbid]; return d?.status === "ok" ? [{ mbid: a.mbid, name: a.name, weight: a.weight, dna: d.dna }] : []; });
  const allReady = artists.length >= MIN_ARTISTS && complete.length === artists.length;
  const fusion = useMemo(() => (allReady ? fuse(complete, options) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allReady, JSON.stringify(complete.map((c) => [c.mbid, c.weight, c.dna.fonte])), options.genero, options.generoPersonalizado, options.ritmo]);
  const request = { artists: artists.map((a) => ({ mbid: a.mbid, weight: a.weight })), options };
  const key = JSON.stringify(request);
  const deep = concept?.key === key ? concept.data : null;
  const busy = step !== null;
  const blocked = artists.some((a) => ["sem", "erro"].includes(dnas[a.mbid]?.status ?? ""));

  const login = () => router.push(`/entrar?next=${encodeURIComponent(path)}`);
  const fail = (e: unknown) => ((e as { code?: string }).code === "sem_sessao" ? login() : setError((e as Error).message));

  const deepen = async () => {
    setError(""); setThinking(true);
    try {
      const r = await api<{ concept: Concept }>("/api/mix/concept", post(request));
      setConcept({ key, data: r.concept });
    } catch (e) { fail(e); } finally { setThinking(false); }
  };

  const create = async () => {
    setError(""); setStep("dna");
    try {
      const res = await fetch("/api/compose", post(request)).catch(() => { throw new Error("Sem conexão com o servidor. Confira a internet e tente de novo."); });
      if (!res.ok || !res.body) {
        const d = await res.json().catch(() => ({}));
        throw Object.assign(new Error(d.error ?? "Não foi possível começar. Tente de novo."), { code: d.code });
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      let done = false;
      for (;;) {
        const { value, done: end } = await reader.read();
        buf += value ?? "";
        const rows = buf.split("\n");
        buf = rows.pop() ?? "";
        for (const row of rows.filter(Boolean)) {
          const ev = JSON.parse(row);
          if (ev.erro) throw new Error(ev.erro);
          if (ev.etapa === "pronto") { done = true; router.push(`/estudio/${ev.id}`); } else setStep(ev.etapa);
        }
        if (end) break;
      }
      if (!done) throw new Error("A conexão caiu antes do fim. Veja no estúdio se a música foi salva antes de tentar de novo.");
    } catch (e) { setStep(null); fail(e); }
  };

  return (
    <div className="margem pb-20 pt-8 lg:pb-8 lg:pt-12">
      <h1 className="titulo text-[clamp(1.9rem,3.6vw,2.9rem)]">Artist Mix</h1>
      <p className="mt-2 max-w-[62ch] text-cinza">Escolha de {MIN_ARTISTS} a {MAX_ARTISTS} artistas, ajuste quanto cada um influencia e veja a fusão mudar na hora.</p>
      {notice && <p role="alert" className="mt-4 text-sm text-alerta">{notice}</p>}

      <div className="mt-8 grid gap-10 lg:grid-cols-[21rem_minmax(0,1fr)] xl:grid-cols-[25rem_minmax(0,1fr)] xl:gap-14">
        <div className="space-y-9">
          <section aria-labelledby="mix-artistas">
            <div className="mb-3 flex min-h-8 items-center justify-between"><h2 id="mix-artistas" className="font-semibold">Artistas e influência</h2>{artists.length > 1 && <button onClick={mix.equalize} className="botao-texto">Igualar</button>}</div>
            {artists.length > 1 && <div className="mb-4 flex h-2 overflow-hidden rounded-sm" role="img" aria-label={artists.map((a) => `${a.name} ${a.weight}%`).join(", ")}>{artists.map((a, i) => <span key={a.mbid} style={{ width: `${a.weight}%`, background: COLORS[i] }} />)}</div>}
            <ul className="space-y-4">
              {artists.map((a, i) => {
                const d = dnas[a.mbid];
                return (
                  <li key={a.mbid} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3.5">
                    <ArtistImage name={a.name} src={a.imageUrl} tags={d?.status === "ok" ? d.dna.generos.map((g) => g.nome) : []} className="size-14 rounded bg-grafite" />
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0"><p className="truncate font-semibold">{a.name}</p>
                          <p className="truncate text-sm text-cinza">{!d || d.status === "lendo" ? "Lendo o DNA musical" : d.status === "erro" ? <span className="text-alerta">{d.error}</span> : d.status === "sem" ? <span className="text-alerta">Sem gêneros no catálogo para montar o DNA</span> : d.refining ? "Refinando com IA" : d.dna.generos.slice(0, 2).map((g) => g.nome).join(", ")}</p></div>
                        <div className="flex items-center">
                          {artists.length > 1 && <span className="numero mr-1 text-lg">{a.weight}%</span>}
                          <button onClick={() => mix.remove(a.mbid)} disabled={busy} aria-label={`Tirar ${a.name}`} className="grid size-9 place-items-center text-cinza hover:text-prata pointer-coarse:size-11"><Icon name="fechar" size={15} /></button>
                        </div>
                      </div>
                      {d?.status === "erro" && <button onClick={() => loadDna(a.mbid)} className="botao-texto px-0 text-prata">Tentar de novo</button>}
                    </div>
                    {artists.length > 1 && <input type="range" min={0} max={100} value={a.weight} disabled={busy} onChange={(e) => mix.setWeight(a.mbid, Number(e.target.value))} aria-label={`Influência de ${a.name}`} aria-valuetext={`${a.weight}%`} className="fader col-span-2 mt-1.5" style={{ ["--v" as string]: `${a.weight}%`, ["--cor" as string]: COLORS[i] }} />}
                  </li>
                );
              })}
            </ul>
            {!ready && <div className="esqueleto h-11" />}
            {resolving && <p role="status" className="mt-4 text-sm text-cinza">Procurando {resolving} no catálogo</p>}
            {ready && !resolving && artists.length < MAX_ARTISTS && !busy && <div className={artists.length ? "mt-5" : ""}><ArtistPicker label={artists.length === 0 ? "Buscar o primeiro artista" : artists.length === 1 ? "Buscar o segundo artista" : "Incluir mais um artista"} exclude={artists.map((a) => a.mbid)} onPick={mix.add} /></div>}
          </section>

          <section aria-label="Personalização" className={`space-y-6 ${busy ? "pointer-events-none opacity-50" : ""}`}>
            <Choice legend="Tema" auto="Livre" options={opts(THEMES)} value={options.tema} onChange={(tema) => setOptions({ tema })} custom={{ label: "Outro", placeholder: "Sobre o que é a música?", max: 120, open: customTheme, setOpen: setCustomTheme }} />
            <Choice legend="Clima" auto="Livre" options={opts(MOODS)} value={options.clima} onChange={(clima) => setOptions({ clima })} />
            <Choice legend="Ritmo" options={[{ value: "livre", label: "Livre" }, { value: "lento", label: "Lento" }, { value: "moderado", label: "Moderado" }, { value: "acelerado", label: "Acelerado" }]} value={options.ritmo} onChange={(v) => setOptions({ ritmo: v as RhythmMode })} />
            <Choice legend="Gênero" options={[{ value: "auto", label: "Automático" }, { value: "primeiro", label: artists[0] ? `Puxado por ${artists[0].name}` : "Puxado pelo primeiro" }, { value: "segundo", label: artists[1] ? `Puxado por ${artists[1].name}` : "Puxado pelo segundo" }, { value: "equilibrado", label: "Fusão equilibrada" }, { value: "personalizado", label: "Outro" }]} value={options.genero} onChange={(v) => setOptions({ genero: v as GenreMode })} />
            {options.genero === "personalizado" && <input value={options.generoPersonalizado} maxLength={80} onChange={(e) => setOptions({ generoPersonalizado: e.target.value })} placeholder="Por exemplo: baião espacial" aria-label="Gênero personalizado" className="campo -mt-3" />}
            <Choice legend="Idioma da letra" options={opts(LANGUAGES)} value={options.idioma} onChange={(idioma) => setOptions({ idioma })} custom={{ label: "Outro", placeholder: "Qual idioma?", max: 40, open: customLang, setOpen: setCustomLang }} />
            <label className="block"><span className="mb-2 block font-semibold">Sua orientação (opcional)</span>
              <textarea value={options.descricao} maxLength={1200} rows={3} onChange={(e) => setOptions({ descricao: e.target.value })} placeholder="Uma cena, um personagem, uma frase que precisa aparecer" className="campo resize-y" /></label>
            <p className="text-sm text-cinza">A letra é inédita e parte de características gerais dos gêneros. A IA que escreve não recebe os nomes dos artistas.</p>
          </section>
        </div>

        <div className="min-w-0">
          {fusion ? (
            <Analysis f={fusion} artists={complete} deep={deep}
              reading={ai && db && !deep && (
                <section className="mt-7">
                  <h3 className="titulo mb-2 text-xl">Leitura da IA</h3>
                  <p className="mb-3 max-w-[62ch] text-cinza">Antes da letra, veja como a IA imagina o ritmo, o arranjo e a história desta fusão. Ela usa a mesma leitura para compor.</p>
                  <button onClick={logged ? deepen : login} disabled={thinking || busy} className="botao-quieto">{thinking ? "Lendo a fusão" : logged ? "Pedir a leitura" : "Entrar e pedir a leitura"}</button>
                </section>
              )} />
          ) : <Waiting n={artists.length} loading={!!resolving || artists.some((a) => (dnas[a.mbid]?.status ?? "lendo") === "lendo")} blocked={blocked} />}
        </div>
      </div>

      {ready && artists.length >= MIN_ARTISTS && (
        <section aria-label="Compor" className="fixed inset-x-0 bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))] z-20 margem border-t border-linha bg-grafite py-3 lg:bottom-0">
          {error && <p role="alert" className="mb-2.5 text-alerta">{error}</p>}
          {busy ? <Progress step={step!} /> : (
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5">
              <p className="min-w-0 flex-1 basis-56 truncate" aria-live="polite">{fusion ? <><strong className="font-semibold">{deep?.identidade ?? fusion.identidade}</strong><span className="text-cinza">, {deep?.bpm ?? fusion.bpm} BPM</span></> : <span className="text-cinza">{blocked ? "Há um artista sem DNA disponível" : "Lendo o DNA dos artistas"}</span>}</p>
              {!ai || !db ? <p className="text-sm text-cinza">Para compor, falta configurar {[!db && "o banco de dados", !ai && "a inteligência artificial"].filter(Boolean).join(" e ")} neste servidor.</p>
                : <button onClick={logged ? create : login} disabled={!allReady || thinking || options.idioma.trim().length < 2} className="botao min-h-11 w-full px-6 text-base sm:w-auto">{logged ? "Criar minha música" : "Entrar e criar minha música"}</button>}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function Progress({ step }: { step: string }) {
  const at = STEPS.findIndex((s) => s.id === step);
  return (
    <div>
      <div className="mb-2 flex gap-1" aria-hidden>{STEPS.map((s, i) => <span key={s.id} className={`h-1 flex-1 rounded-sm ${i < at ? "bg-violeta" : i === at ? "animate-pulse bg-lilas" : "bg-linha"}`} />)}</div>
      <p role="status"><span className="font-semibold">{STEPS[at]?.label}</span> <span className="text-cinza">Etapa {at + 1} de {STEPS.length}. Costuma levar cerca de um minuto.</span></p>
    </div>
  );
}

function Waiting({ n, loading, blocked }: { n: number; loading: boolean; blocked: boolean }) {
  const text = blocked ? "Troque o artista sem DNA disponível para ver a fusão." : n === 0 ? "A onda da sua fusão aparece aqui quando houver dois artistas." : n === 1 && !loading ? "Falta mais um artista para a fusão acontecer." : "Lendo o DNA musical dos artistas.";
  return (
    <div>
      <FusionWave sources={[]} fused={[14, 0, 0, 0, 0, 0, 0, 0, 0, 0]} className="h-56 w-full opacity-40" label="Onda à espera dos artistas" />
      <p role="status" className="mt-2 text-lg text-cinza">{text}</p>
      {n === 0 && !loading && (
        <section className="mt-10">
          <h2 className="font-semibold">Ou parta de uma destas</h2>
          <ul className="mt-2 border-t border-linha">{IDEAS.slice(0, 5).map((x) => <li key={x.href} className="border-b border-linha"><Link href={x.href} className="flex min-h-12 flex-wrap items-center justify-between gap-x-6 py-2 hover:text-lilas"><span className="text-lg font-semibold">{x.nomes[0]} <span className="font-normal text-cinza">com</span> {x.nomes[1]}</span><span className="text-cinza">{x.identidade}</span></Link></li>)}</ul>
        </section>
      )}
    </div>
  );
}

function Analysis({ f, artists, deep, reading }: { f: Fusion; artists: MixArtist[]; deep: Concept | null; reading: React.ReactNode }) {
  const Name = ({ i }: { i: number }) => <span className="font-medium" style={{ color: COLORS[i] }}>{artists[i].name}</span>;
  const beat = { igual: "no próprio pulso", "meio-tempo": "em meio-tempo", dobrado: "no dobro do pulso" };
  const affinity = f.afinidade >= 70 ? "Universos próximos: a fusão tende a soar natural." : f.afinidade >= 45 ? "Diferenças suficientes para surpreender, com pontos de contato." : "Universos distantes: a graça está no contraste.";
  return (
    <div>
      <h2 className="titulo text-[clamp(1.6rem,3.2vw,2.5rem)]">{deep?.identidade ?? f.identidade}</h2>
      <p className="mt-1.5 text-cinza">{artists.map((a) => a.name).join(" + ")}</p>
      <FusionWave className="mt-4 h-44 w-full lg:h-52" sources={artists.map((a) => ({ vector: a.dna.vetor, weight: a.weight }))} fused={f.vetor} label={`Onda da fusão ${f.identidade}`} />

      <div className="mt-5 grid gap-6 border-y border-linha py-5 sm:grid-cols-2">
        <div>
          <p><span className="numero text-4xl">{deep?.bpm ?? f.bpm}</span> <span className="font-semibold">BPM</span>{deep?.tonalidade && <span className="ml-3 text-cinza">{deep.tonalidade}</span>}</p>
          <ul className="mt-1.5 text-sm text-cinza">{f.pulsos.map((p) => <li key={p.artista}><Name i={p.artista} /> costuma ficar em {p.tipico} e entra {beat[p.leitura]}</li>)}</ul>
        </div>
        <div>
          <p><span className="numero text-4xl">{f.afinidade}</span> <span className="font-semibold">de afinidade</span> <span className="text-cinza">em 100</span></p>
          <p className="mt-1.5 text-sm text-cinza">{affinity}{f.tensoes[0] && <> O maior contraste é {f.tensoes[0].dimensao.toLowerCase()}, com <Name i={f.tensoes[0].alto} /> no alto.</>}</p>
        </div>
      </div>

      {deep && (
        <section className="mt-7 space-y-5">
          <h3 className="titulo text-xl">Leitura da IA</h3>
          <p className="max-w-[70ch] text-base leading-relaxed">{deep.atmosfera}</p>
          <dl className="space-y-4">{([["Ritmo", deep.ritmo], ["Arranjo", deep.arranjo], ["História", deep.narrativa]] as const).map(([k, v]) => <div key={k} className="grid gap-x-5 sm:grid-cols-[8rem_minmax(0,1fr)]"><dt className="text-cinza">{k}</dt><dd className="max-w-[66ch]">{v}</dd></div>)}
            <div className="grid gap-x-5 sm:grid-cols-[8rem_minmax(0,1fr)]"><dt className="text-cinza">Instrumentação</dt><dd><ul className="grid gap-x-6 gap-y-1 md:grid-cols-2">{deep.instrumentacao.map((x) => <li key={x}>{x}</li>)}</ul></dd></div></dl>
        </section>
      )}

      {reading}

      {f.pontes.length > 0 && (
        <section className="mt-8">
          <h3 className="titulo mb-3 text-xl">Encontros</h3>
          <ul className="divide-y divide-linha border-y border-linha">{f.pontes.map((p) => (
            <li key={p.traco} className="grid gap-x-5 py-2.5 sm:grid-cols-[8rem_minmax(0,1fr)]"><span className="text-cinza">{TRAITS.find((t) => t.id === p.traco)?.nome}</span>
              <span><span style={{ color: COLORS[p.a.artista] }}>{p.a.texto}</span> com <span style={{ color: COLORS[p.b.artista] }}>{p.b.texto}</span></span></li>
          ))}</ul>
        </section>
      )}

      <section className="mt-8 grid gap-10 2xl:grid-cols-2">
        <div><h3 className="titulo mb-4 text-xl">DNA combinado</h3><DimensionChart series={artists.map((a) => ({ name: a.name, vector: a.dna.vetor }))} fused={f.vetor} /></div>
        <div>
          <h3 className="titulo mb-4 text-xl">Características herdadas</h3>
          <dl className="space-y-4">{TRAITS.map((t) => (
            <div key={t.id}><dt className="mb-1.5 text-sm text-cinza">{t.nome}</dt>
              <dd className="flex flex-wrap gap-x-4 gap-y-1">{f.tracos[t.id].slice(0, 6).map((x) => <span key={x.texto} className="flex items-center gap-1.5"><span className="flex -space-x-0.5" aria-label={x.de.map((i) => artists[i].name).join(" e ")} role="img">{x.de.map((i) => <i key={i} className="size-2 rounded-full" style={{ background: COLORS[i] }} />)}</span>{x.texto}</span>)}</dd></div>
          ))}</dl>
        </div>
      </section>
    </div>
  );
}
