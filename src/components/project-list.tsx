"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteProject, duplicateProject } from "@/actions/library";
import type { ProjectArtist } from "@/lib/music/song";
import { Modal } from "./studio";
import { useToast } from "./toast";
import { COLORS } from "@/lib/music/wave";

export type ProjectRow = { id: string; title: string; artists: ProjectArtist[]; identidade: string; bpm: number; quando: string };

export function ProjectList({ rows }: { rows: ProjectRow[] }) {
  const [ask, setAsk] = useState<ProjectRow | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <>
      <ul className="divide-y divide-linha border-y border-linha">{rows.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-4">
          <div className="min-w-0 flex-1 basis-72">
            <Link href={`/estudio/${p.id}`} className="titulo block truncate py-1 text-xl hover:text-lilas">{p.title}</Link>
            <p className="mt-1 truncate">{p.artists.map((a, i) => <span key={a.mbid}>{i > 0 && <span className="text-cinza"> + </span>}<span style={{ color: COLORS[i] }}>{a.name}</span></span>)}</p>
            <p className="truncate text-sm text-cinza">{p.identidade}, {p.bpm} BPM</p>
          </div>
          <p className="text-sm text-cinza">{p.quando}</p>
          <div className="flex gap-1">
            <button disabled={pending} className="botao-texto" onClick={() => start(async () => { const r = await duplicateProject(p.id); if (r.ok) { toast("Projeto duplicado."); router.refresh(); } else toast(r.error, true); })}>Duplicar</button>
            <button disabled={pending} className="botao-texto" onClick={() => setAsk(p)}>Excluir</button>
          </div>
        </li>
      ))}</ul>
      {ask && (
        <Modal title="Excluir projeto" onClose={() => setAsk(null)}>
          <p>“{ask.title}” e todo o seu histórico serão apagados. Se a música foi publicada, a publicação continua na comunidade.</p>
          <div className="mt-6 flex gap-2">
            <button disabled={pending} className="botao bg-alerta text-preto hover:bg-prata" onClick={() => start(async () => { const r = await deleteProject(ask.id); setAsk(null); if (r.ok) { toast("Projeto excluído."); router.refresh(); } else toast(r.error, true); })}>Excluir</button>
            <button className="botao-quieto" onClick={() => setAsk(null)}>Manter</button>
          </div>
        </Modal>
      )}
    </>
  );
}
