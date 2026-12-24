"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { duplicateProject, listVersions, restoreVersion, saveDraft, saveVersion, type VersionRow } from "@/actions/library";
import type { AudioBrief } from "@/lib/audio/brief";
import { audioBrief } from "@/lib/audio/brief";
import { BLOCK_TYPES, type Block, type BlockType, type Cover, type Proposal } from "@/lib/music/song";
import type { Project } from "@/lib/projects";
import { CoverArt, PALETTES, SHAPES } from "./cover";
import { Icon, type IconName } from "./icons";
import { useToast } from "./toast";
import { COLORS } from "@/lib/music/wave";
import { FusionWave } from "./wave";

type Draft = { title: string; blocks: Block[]; proposal: Proposal };
type Pub = { id: string; visibility: "publica" | "link"; cover: Cover } | null;
const uid = () => Math.random().toString(36).slice(2, 10);

export function Studio({ project, publication, audioReady }: { project: Project; publication: Pub; audioReady: boolean }) {
  const [draft, setDraft] = useState<Draft>({ title: project.title, blocks: project.blocks, proposal: project.proposal });
  const [saved, setSaved] = useState<"salvo" | "alterado" | "salvando" | "erro">("salvo");
  const [busy, setBusy] = useState<string | null>(null);
  const [choruses, setChoruses] = useState<{ blockId: string; list: { texto: string; direcao: string; abordagem: string }[] } | null>(null);
  const [titles, setTitles] = useState<string[] | null>(null);
  const [historyKey, setHistoryKey] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [alt, setAlt] = useState(false);
  const toast = useToast();
  const router = useRouter();
  const live = useRef(draft);
  live.current = draft;
  const lastSaved = useRef(JSON.stringify(draft));
  const queue = useRef(Promise.resolve());

  /** Gravações em fila, para uma resposta atrasada nunca passar por cima de uma mais nova. */
  const persist = useCallback(() => {
    const job = queue.current.then(async () => {
      const d = live.current;
      const snap = JSON.stringify(d);
      if (snap === lastSaved.current) return true;
      if (!d.title.trim()) { setSaved("erro"); return false; }
      setSaved("salvando");
      const r = await saveDraft(project.id, d).catch(() => ({ ok: false as const, error: "Sem conexão. Suas mudanças continuam na tela." }));
      if (!r.ok) { setSaved("erro"); toast(r.error, true); return false; }
      lastSaved.current = snap;
      setSaved(JSON.stringify(live.current) === snap ? "salvo" : "alterado");
      return true;
    });
    queue.current = job.then(() => {});
    return job;
  }, [project.id, toast]);

  useEffect(() => {
    if (JSON.stringify(draft) === lastSaved.current) return;
    setSaved("alterado");
    const t = setTimeout(persist, 1400);
    return () => clearTimeout(t);
  }, [draft, persist]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (JSON.stringify(live.current) !== lastSaved.current) e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, []);

  const adopt = (d: Draft) => { lastSaved.current = JSON.stringify(d); setDraft(d); setSaved("salvo"); setHistoryKey((k) => k + 1); };
  const setBlock = (id: string, p: Partial<Block>) => setDraft((d) => ({ ...d, blocks: d.blocks.map((b) => (b.id === id ? { ...b, ...p } : b)) }));
  const setProposal = (p: Partial<Proposal>) => setDraft((d) => ({ ...d, proposal: { ...d.proposal, ...p } }));
  const move = (i: number, by: number) => setDraft((d) => { const b = [...d.blocks]; const [x] = b.splice(i, 1); b.splice(i + by, 0, x); return { ...d, blocks: b }; });

  async function ask<T>(key: string, body: object): Promise<T | null> {
    setBusy(key);
    try {
      const r = await fetch(`/api/projects/${project.id}/ai`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, draft: live.current }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? "A IA não respondeu. Tente de novo.");
      return d as T;
    } catch (e) {
      toast(e instanceof TypeError ? "Sem conexão com o servidor." : (e as Error).message, true);
      return null;
    } finally { setBusy(null); }
  }

  const regenerate = async (b: Block, instruction: string) => {
    const r = await ask<{ trecho: { texto: string; direcao: string } }>(b.id, { op: "trecho", blockId: b.id, instruction });
    if (r) setBlock(b.id, r.trecho);
    return r ? b : null;
  };
  const moreChoruses = async (b: Block) => {
    const r = await ask<{ opcoes: { texto: string; direcao: string; abordagem: string }[] }>(`r-${b.id}`, { op: "refroes" });
    if (r) setChoruses({ blockId: b.id, list: r.opcoes });
  };
  const keep = async (label: string) => {
    setBusy("versao-salvar");
    await queue.current;
    const d = live.current;
    const r = await saveVersion(project.id, d, label).catch(() => null);
    setBusy(null);
    if (r?.ok) { adoptSaved(d); toast(`Versão ${r.number} salva.`); } else toast(r?.error ?? "Sem conexão. A versão não foi salva.", true);
  };
  const adoptSaved = (d: Draft) => { lastSaved.current = JSON.stringify(d); if (live.current === d) setSaved("salvo"); setHistoryKey((k) => k + 1); };
  const makeAlternate = async (instruction: string) => {
    setAlt(false);
    await queue.current;
    const r = await ask<{ versao: Draft }>("alternativa", { op: "versao", instruction });
    if (r) { adopt(r.versao); toast("Versão alternativa pronta. A anterior está no histórico."); }
  };
  const exportAs = async (f: "pdf" | "txt") => {
    if (!(await persist())) return;
    try {
      const r = await fetch(`/api/projects/${project.id}/export?formato=${f}`);
      if (!r.ok) throw new Error((await r.json()).error);
      const url = URL.createObjectURL(await r.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: r.headers.get("content-disposition")?.match(/filename="(.+?)"/)?.[1] ?? `musica.${f}` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) { toast(e instanceof TypeError ? "Sem conexão com o servidor." : (e as Error).message, true); }
  };
  const duplicate = async () => {
    if (!(await persist())) return;
    const r = await duplicateProject(project.id).catch(() => null);
    if (r?.ok) { toast("Projeto duplicado."); router.push(`/estudio/${r.id}`); } else toast(r?.error ?? "Sem conexão com o servidor.", true);
  };
  const locked = busy === "alternativa";
  const status = { salvo: "Salvo", alterado: "Alterações por salvar", salvando: "Salvando", erro: draft.title.trim() ? "Não foi salvo" : "Falta o título" }[saved];

  return (
    <div className="margem pt-6">
      <h1 className="sr-only">{draft.title.trim() || "Música sem título"}</h1>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <Link href="/estudio" className="botao-texto -ml-1.5">Todos os projetos</Link>
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" className={`mr-2 text-sm ${saved === "erro" ? "text-alerta" : "text-cinza"}`}>{status}</span>
          {saved === "erro" && draft.title.trim() && <button onClick={persist} className="botao-quieto">Tentar de novo</button>}
          <button onClick={() => exportAs("pdf")} className="botao-quieto">Baixar PDF</button>
          <button onClick={() => exportAs("txt")} className="botao-quieto">Baixar TXT</button>
          <button onClick={duplicate} className="botao-quieto">Duplicar</button>
          <button onClick={async () => (await persist()) && setPublishing(true)} className="botao">{publication ? "Atualizar publicação" : "Compartilhar"}</button>
        </div>
      </div>

      <header className="mt-6">
        <AutoText label="Título da música" value={draft.title} max={160} disabled={locked} onChange={(v) => setDraft((d) => ({ ...d, title: v.replace(/\s*\n\s*/g, " ") }))} placeholder="Título da música" className="titulo-largo border-b border-transparent pb-1 text-[clamp(1.9rem,4.6vw,3.6rem)] hover:border-linha focus:border-lilas" />
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex flex-wrap gap-x-4">{project.artists.map((a, i) => <Link key={a.mbid} href={`/artistas/${a.mbid}`} className="inline-block py-0.5 hover:underline" style={{ color: COLORS[i] }}>{a.name} {a.weight}%</Link>)}</span>
          <button className="botao-texto" disabled={!!busy} onClick={async () => { const r = await ask<{ titulos: string[] }>("titulos", { op: "titulos" }); if (r) setTitles(r.titulos); }}>{busy === "titulos" ? "Pensando em títulos" : "Sugerir títulos"}</button>
        </div>
        {titles && <div className="mt-3 flex flex-wrap items-center gap-2">{titles.map((t) => <button key={t} className="botao-quieto min-h-9" onClick={() => { setDraft((d) => ({ ...d, title: t })); setTitles(null); }}>{t}</button>)}<button className="botao-texto" onClick={() => setTitles(null)}>Manter o atual</button></div>}
        <FusionWave className="mt-3 h-24 w-full" sources={project.artists.map((a) => ({ vector: a.vector, weight: a.weight }))} fused={draft.proposal.vetor} label="Onda da fusão desta música" />
      </header>

      <div className="mt-6 grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem]">
        <section aria-label="Letra" aria-busy={locked} className={locked ? "pointer-events-none opacity-40" : ""}>
          <p className="mb-5 text-sm text-cinza">Esta é a letra com o roteiro musical de cada trecho. Ainda não é uma gravação.</p>
          <ol className="space-y-1">
            {draft.blocks.map((b, i) => (
              <BlockEditor key={b.id} b={b} busy={busy} first={i === 0} last={i === draft.blocks.length - 1} only={draft.blocks.length === 1}
                onChange={(p) => setBlock(b.id, p)} onMove={(by) => move(i, by)} onRemove={() => setDraft((d) => ({ ...d, blocks: d.blocks.filter((x) => x.id !== b.id) }))}
                onRegenerate={(ins) => regenerate(b, ins)} onChoruses={() => moreChoruses(b)} />
            ))}
          </ol>
          {draft.blocks.length < 24 && (
            <label className="mt-5 inline-flex items-center gap-3 text-sm"><span className="text-cinza">Incluir trecho</span>
              <select value="" onChange={(e) => setDraft((d) => ({ ...d, blocks: [...d.blocks, { id: uid(), tipo: e.target.value as BlockType, texto: "", direcao: "" }] }))} className="campo w-auto"><option value="">Escolher tipo</option>{Object.entries(BLOCK_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          )}
        </section>

        <aside aria-label="Proposta, versões e áudio" className="space-y-9">
          <ProposalPanel p={draft.proposal} onChange={setProposal} />
          <section>
            <h2 className="titulo mb-3 text-xl">Outra versão da letra</h2>
            {busy === "alternativa" ? <p role="status" className="text-cinza">Escrevendo outra versão. Leva cerca de um minuto.</p>
              : alt ? <Prompt label="O que deve mudar? (opcional)" placeholder="Contar do ponto de vista da cidade" cta="Escrever a versão" onCancel={() => setAlt(false)} onSend={makeAlternate} />
              : <><p className="mb-3 text-sm text-cinza">Reescreve a letra inteira seguindo a proposta musical acima. A atual fica guardada no histórico.</p><button onClick={() => setAlt(true)} disabled={!!busy} className="botao-quieto">Criar versão alternativa</button></>}
          </section>
          <History projectId={project.id} refresh={historyKey} busy={!!busy} onSave={keep} onRestore={async (v) => {
            setBusy("restaurar");
            await queue.current;
            const r = await restoreVersion(project.id, v.id, live.current).catch(() => null);
            setBusy(null);
            if (r?.ok) { adopt(r.draft); toast(`Versão ${v.number} restaurada.`); } else toast(r?.error ?? "Sem conexão com o servidor.", true);
          }} />
          <AudioPanel projectId={project.id} enabled={audioReady} brief={audioBrief(draft.blocks, draft.proposal, project.artists.map((a) => a.name))} beforeStart={persist} />
        </aside>
      </div>

      {choruses && (
        <Modal title="Novos refrões" onClose={() => setChoruses(null)}>
          <ul className="space-y-6">{choruses.list.map((c, i) => <li key={i} className="border-b border-linha pb-6 last:border-0 last:pb-0"><p className="mb-2 text-sm text-cinza">{c.abordagem}</p><p className="whitespace-pre-line text-base leading-relaxed">{c.texto}</p><button className="botao mt-4" onClick={() => { setBlock(choruses.blockId, { texto: c.texto, direcao: c.direcao }); setChoruses(null); }}>Usar este refrão</button></li>)}</ul>
        </Modal>
      )}
      {publishing && <PublishModal project={project} title={draft.title} current={publication} onClose={() => setPublishing(false)} />}
    </div>
  );
}

function AutoText({ value, onChange, label, className, placeholder, max, disabled }: { value: string; onChange: (v: string) => void; label: string; className: string; placeholder?: string; max: number; disabled?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => { el.style.height = "auto"; el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`; };
    fit();
    // girar o celular ou mudar a janela muda onde as linhas quebram
    let width = el.clientWidth;
    const ro = new ResizeObserver(() => { if (el.clientWidth !== width) { width = el.clientWidth; fit(); } });
    ro.observe(el);
    return () => ro.disconnect();
  }, [value]);
  return <textarea ref={ref} rows={1} value={value} maxLength={max} disabled={disabled} aria-label={label} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`block w-full resize-none overflow-hidden bg-transparent focus:outline-none ${className}`} />;
}

function BlockEditor({ b, busy, first, last, only, onChange, onMove, onRemove, onRegenerate, onChoruses }: {
  b: Block; busy: string | null; first: boolean; last: boolean; only: boolean; onChange: (p: Partial<Block>) => void; onMove: (by: number) => void; onRemove: () => void; onRegenerate: (i: string) => Promise<Block | null>; onChoruses: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [undo, setUndo] = useState<Block | null>(null);
  const name = BLOCK_TYPES[b.tipo];
  const working = busy === b.id;
  const chorus = b.tipo === "refrao" || b.tipo === "refrao_final";
  const tool = (icon: IconName, label: string, fn: () => void, off = false) => <button onClick={fn} disabled={off} aria-label={`${label}: ${name}`} title={label} className="grid size-9 place-items-center text-cinza hover:text-prata disabled:opacity-30 pointer-coarse:size-11"><Icon name={icon} size={16} /></button>;
  return (
    <li className={`group grid gap-x-6 border-l-2 py-4 pl-4 md:grid-cols-[9rem_minmax(0,1fr)] ${chorus ? "border-violeta bg-grafite pr-4" : "border-linha"}`}>
      <div>
        <h2 className="font-semibold">{name}</h2>
        <div className="-ml-2 mt-1 flex md:opacity-60 md:transition-opacity md:group-focus-within:opacity-100 md:group-hover:opacity-100">
          {tool("cima", "Subir", () => onMove(-1), first)}{tool("baixo", "Descer", () => onMove(1), last)}{tool("lixo", "Remover", onRemove, only)}
        </div>
      </div>
      <div className="min-w-0" aria-busy={working}>
        <AutoText value={b.texto} max={4000} label={`Letra: ${name}`} placeholder="Escreva aqui" onChange={(texto) => onChange({ texto })} className={`text-lg leading-[1.7] ${working ? "opacity-40" : ""}`} />
        <AutoText value={b.direcao} max={400} label={`Indicação musical: ${name}`} placeholder="Indicação musical" onChange={(direcao) => onChange({ direcao })} className="mt-1 py-1 text-sm italic text-cinza" />
        <div className="mt-2 flex flex-wrap items-center gap-x-3">
          {working ? <span role="status" className="py-1.5 text-sm text-lilas">Reescrevendo este trecho</span> : <>
            <button className="botao-texto px-0" disabled={!!busy} onClick={() => setOpen((o) => !o)} aria-expanded={open}><Icon name="girar" size={15} />{b.texto.trim() ? "Reescrever" : "Escrever com IA"}</button>
            {chorus && <button className="botao-texto" disabled={!!busy} onClick={onChoruses}>{busy === `r-${b.id}` ? "Criando refrões" : "Ver novos refrões"}</button>}
            {undo && <button className="botao-texto" onClick={() => { onChange({ texto: undo.texto, direcao: undo.direcao }); setUndo(null); }}>Desfazer</button>}
          </>}
        </div>
        {open && !working && <div className="mt-2 max-w-lg"><Prompt label="Como deve ficar? (opcional)" placeholder="Mais direto, com a chuva entrando na cena" cta="Reescrever trecho" onCancel={() => setOpen(false)} onSend={async (i) => { setOpen(false); const before = await onRegenerate(i); if (before) setUndo(before); }} /></div>}
      </div>
    </li>
  );
}

function Prompt({ label, placeholder, cta, onSend, onCancel }: { label: string; placeholder: string; cta: string; onSend: (v: string) => void; onCancel: () => void }) {
  const [v, setV] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSend(v.trim()); }}>
      <label className="block"><span className="mb-1.5 block text-sm">{label}</span><textarea autoFocus rows={2} maxLength={600} value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} className="campo resize-y" /></label>
      <div className="mt-2.5 flex gap-2"><button className="botao">{cta}</button><button type="button" onClick={onCancel} className="botao-quieto">Cancelar</button></div>
    </form>
  );
}

function ProposalPanel({ p, onChange }: { p: Proposal; onChange: (p: Partial<Proposal>) => void }) {
  const [tools, setTools] = useState(p.instrumentacao.join("\n"));
  const [bpm, setBpm] = useState(String(p.bpm));
  const external = p.instrumentacao.join("\n");
  useEffect(() => { setTools((t) => (parse(t).join("\n") === external ? t : external)); }, [external]);
  useEffect(() => { setBpm((t) => (Number(t) === p.bpm ? t : String(p.bpm))); }, [p.bpm]);
  const parse = (t: string) => t.split("\n").map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 14);
  const area = (k: "ritmo" | "atmosfera" | "arranjo", label: string, max: number) => <label className="block"><span className="mb-1.5 block text-sm text-cinza">{label}</span><AutoText label={label} max={max} value={p[k]} onChange={(v) => onChange({ [k]: v })} className="campo" /></label>;
  return (
    <section>
      <h2 className="titulo mb-4 text-xl">Proposta musical</h2>
      <div className="space-y-4">
        <label className="block"><span className="mb-1.5 block text-sm text-cinza">Identidade</span><AutoText label="Identidade" max={200} value={p.identidade} onChange={(v) => v.trim() && onChange({ identidade: v.replace(/\n/g, " ") })} className="campo font-semibold" /></label>
        <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3">
          <label><span className="mb-1.5 block text-sm text-cinza">BPM</span><input type="number" min={40} max={220} value={bpm} onChange={(e) => { setBpm(e.target.value); const n = Math.round(Number(e.target.value)); if (n >= 40 && n <= 220) onChange({ bpm: n }); }} onBlur={() => setBpm(String(p.bpm))} className="campo numero" /></label>
          <label><span className="mb-1.5 block text-sm text-cinza">Tom</span><input value={p.tonalidade} maxLength={60} onChange={(e) => onChange({ tonalidade: e.target.value })} className="campo" /></label>
        </div>
        {area("ritmo", "Ritmo", 500)}
        <label className="block"><span className="mb-1.5 block text-sm text-cinza">Instrumentação, um por linha</span><AutoText label="Instrumentação" max={1200} value={tools} onChange={(v) => { setTools(v); onChange({ instrumentacao: parse(v) }); }} className="campo" /></label>
        {area("atmosfera", "Atmosfera", 700)}
        {area("arranjo", "Arranjo", 1200)}
      </div>
    </section>
  );
}

function History({ projectId, refresh, busy, onSave, onRestore }: { projectId: string; refresh: number; busy: boolean; onSave: (label: string) => void; onRestore: (v: VersionRow) => void }) {
  const [list, setList] = useState<VersionRow[] | null>(null);
  const [error, setError] = useState("");
  const [label, setLabel] = useState("");
  useEffect(() => {
    let on = true;
    listVersions(projectId).then((r) => { if (on) { if (r.ok) { setList(r.versions); setError(""); } else setError(r.error); } }, () => on && setError("Sem conexão com o servidor."));
    return () => { on = false; };
  }, [projectId, refresh]);
  return (
    <section>
      <h2 className="titulo mb-3 text-xl">Histórico de versões</h2>
      <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); onSave(label); setLabel(""); }}>
        <input value={label} maxLength={120} onChange={(e) => setLabel(e.target.value)} placeholder="Nome da versão" aria-label="Nome da versão" className="campo" /><button disabled={busy} className="botao-quieto shrink-0">Salvar versão</button>
      </form>
      {error ? <p role="alert" className="text-sm text-alerta">{error}</p> : !list ? <div className="esqueleto h-16" /> : (
        <ol className="max-h-80 divide-y divide-linha overflow-y-auto border-y border-linha">{list.map((v) => (
          <li key={v.id} className="flex items-center gap-3 py-2.5"><span className="numero w-6 text-cinza">{v.number}</span>
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{v.label}</span><span className="block truncate text-sm text-cinza">{v.title}, {new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(v.created_at))}</span></span>
            <button disabled={busy} onClick={() => onRestore(v)} className="botao-texto" aria-label={`Restaurar a versão ${v.number}`}>Restaurar</button></li>
        ))}</ol>
      )}
    </section>
  );
}

type Job = { status: "processando" | "pronto" | "erro"; error: string | null; url: string | null };
function AudioPanel({ projectId, enabled, brief, beforeStart }: { projectId: string; enabled: boolean; brief: AudioBrief; beforeStart: () => Promise<boolean> }) {
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const toast = useToast();
  const load = useCallback(async () => {
    const r = await fetch(`/api/projects/${projectId}/audio`).catch(() => null);
    if (r?.ok) setJob((await r.json()).job);
  }, [projectId]);
  useEffect(() => { if (enabled) load(); }, [enabled, load]);
  useEffect(() => { if (job?.status !== "processando") return; const t = setInterval(load, 5000); return () => clearInterval(t); }, [job?.status, load]);
  const start = async () => {
    setError(""); setStarting(true);
    try {
      if (!(await beforeStart())) return;
      const r = await fetch(`/api/projects/${projectId}/audio`, { method: "POST" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setJob(d.job);
    } catch (e) { setError(e instanceof TypeError ? "Sem conexão com o servidor." : (e as Error).message); } finally { setStarting(false); }
  };
  const text = [brief.estilos.join(", "), ...brief.trechos.map((t) => `\n[${t.nome}, ${Math.round(t.duracaoMs / 1000)} s] ${t.estilos.join(" ")}\n${t.linhas.join("\n")}`)].join("\n");
  const total = Math.round(brief.duracaoMs / 1000);
  return (
    <section>
      <h2 className="titulo mb-3 text-xl">Áudio</h2>
      {enabled ? (
        <div className="space-y-3">
          {job?.status === "pronto" && job.url && <audio controls src={job.url} className="w-full" />}
          {job?.status === "erro" && <p role="alert" className="text-sm text-alerta">{job.error}</p>}
          {error && <p role="alert" className="text-sm text-alerta">{error}</p>}
          {job?.status === "processando" ? <p role="status" className="text-cinza">Produzindo voz, melodia e arranjo. Leva alguns minutos, e você pode sair desta página.</p>
            : <button onClick={start} disabled={starting || !brief.trechos.length} className="botao-quieto">{job?.status === "pronto" ? "Produzir de novo" : "Produzir a música"}</button>}
          <p className="text-sm text-cinza">Gera uma gravação com voz sintetizada, de cerca de {Math.floor(total / 60)} min {total % 60} s, a partir da letra e da proposta atuais.</p>
        </div>
      ) : <p className="text-sm text-cinza">A produção de áudio não está ligada neste servidor. O roteiro abaixo já traz letra, duração e arranjo de cada trecho para usar em outro estúdio.</p>}
      <details className="mt-3"><summary className="py-2 text-sm font-medium text-lilas">Roteiro de produção</summary>
        <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-md bg-grafite p-4 font-sans text-sm">{text}</pre>
        <button className="botao-texto mt-1 px-0" onClick={async () => { try { await navigator.clipboard.writeText(text); toast("Roteiro copiado."); } catch { toast("O navegador não deixou copiar. Selecione o texto e copie.", true); } }}>Copiar roteiro</button></details>
    </section>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()} aria-label={title} className="m-auto max-h-[90dvh] w-[min(44rem,calc(100vw-2rem))] overflow-y-auto rounded-lg border border-borda bg-grafite p-0 text-prata">
      <div className="p-6"><div className="mb-5 flex items-center justify-between"><h2 className="titulo text-2xl">{title}</h2><button onClick={() => ref.current?.close()} aria-label="Fechar" className="grid size-11 place-items-center text-cinza hover:text-prata"><Icon name="fechar" /></button></div>{children}</div>
    </dialog>
  );
}

function PublishModal({ project, title, current, onClose }: { project: Project; title: string; current: Pub; onClose: () => void }) {
  const [cover, setCover] = useState<Cover>(current?.cover ?? { paleta: project.id.charCodeAt(0) % 6, forma: SHAPES[project.id.charCodeAt(1) % 4].id, semente: 1234 });
  const [visibility, setVisibility] = useState<"publica" | "link">(current?.visibility ?? "publica");
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});
  const router = useRouter();
  const send = async () => {
    setState({ busy: true });
    try {
      const r = await fetch("/api/publications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId: project.id, visibility, cover }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      router.push(`/comunidade/${d.id}?nova=1`);
    } catch (e) { setState({ error: e instanceof TypeError ? "Sem conexão com o servidor." : (e as Error).message }); }
  };
  return (
    <Modal title="Compartilhar" onClose={onClose}>
      <div className="grid gap-6 sm:grid-cols-[15rem_minmax(0,1fr)]">
        <div><CoverArt cover={cover} artists={project.artists} className="aspect-square w-full" title={title} /><p className="mt-3 font-semibold">{title}</p><p className="text-sm text-cinza">{project.artists.map((a) => a.name).join(" + ")}</p></div>
        <div className="space-y-5">
          <fieldset><legend className="mb-2 font-semibold">Cores da capa</legend><div className="flex flex-wrap gap-2">{PALETTES.map((p, i) => <label key={p.nome} title={p.nome} className={`flex size-10 cursor-pointer overflow-hidden rounded border-2 has-focus-visible:outline-2 has-focus-visible:outline-lilas ${cover.paleta === i ? "border-prata" : "border-linha"}`}><input type="radio" name="paleta" className="sr-only" checked={cover.paleta === i} onChange={() => setCover({ ...cover, paleta: i })} aria-label={p.nome} />{[p.fundo, p.tons[0], p.tons[1]].map((c) => <i key={c} className="h-full flex-1" style={{ background: c }} />)}</label>)}</div></fieldset>
          <fieldset><legend className="mb-2 font-semibold">Desenho</legend><div className="flex flex-wrap gap-2">{SHAPES.map((s) => <button type="button" key={s.id} aria-pressed={cover.forma === s.id} onClick={() => setCover({ ...cover, forma: s.id })} className={cover.forma === s.id ? "botao min-h-9 px-3.5 font-medium" : "botao-quieto min-h-9"}>{s.nome}</button>)}<button type="button" onClick={() => setCover({ ...cover, semente: Math.floor(Math.random() * 99999) })} className="botao-texto"><Icon name="dado" size={16} />Variar</button></div></fieldset>
          <fieldset className="space-y-2"><legend className="mb-2 font-semibold">Quem pode ver</legend>
            {([["publica", "Todos, na comunidade", "Entra nas listas, pode receber curtidas e comentários."], ["link", "Só quem tiver o link", "Não aparece em nenhuma lista."]] as const).map(([v, l, h]) => <label key={v} className="flex cursor-pointer gap-3"><input type="radio" name="vis" checked={visibility === v} onChange={() => setVisibility(v)} className="mt-1 size-4 shrink-0 self-start accent-violeta" /><span><span className="block font-medium">{l}</span><span className="text-sm text-cinza">{h}</span></span></label>)}</fieldset>
          <p className="text-sm text-cinza">O que você publica é uma cópia da letra como está agora. Mudanças futuras no estúdio só aparecem se você atualizar a publicação.</p>
          {state.error && <p role="alert" className="text-alerta">{state.error}</p>}
          <button onClick={send} disabled={state.busy} className="botao w-full">{state.busy ? "Publicando" : current ? "Atualizar" : visibility === "publica" ? "Publicar" : "Criar link"}</button>
        </div>
      </div>
    </Modal>
  );
}
