"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { addComment, deleteComment, unpublish } from "@/actions/library";
import { useRouter } from "next/navigation";
import { useToast } from "./toast";

export type CommentRow = { id: string; body: string; author_id: string; author_username: string; author_name: string; quando: string };

export function Comments({ pub, rows, viewerId, ownerId }: { pub: string; rows: CommentRow[]; viewerId: string | null; ownerId: string }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();
  const path = usePathname();
  return (
    <>
      {viewerId ? (
        <form className="mb-7 max-w-2xl" onSubmit={(e) => { e.preventDefault(); setError(""); start(async () => { const r = await addComment(pub, text); if (r.ok) setText(""); else setError(r.error); }); }}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={3} aria-label="Seu comentário" placeholder="O que chamou sua atenção nesta fusão?" className="campo resize-y" />
          {error && <p role="alert" className="mt-1.5 text-alerta">{error}</p>}
          <button disabled={pending || !text.trim()} className="botao mt-2.5">{pending ? "Enviando" : "Comentar"}</button>
        </form>
      ) : <p className="mb-7 text-cinza"><Link href={`/entrar?next=${encodeURIComponent(path)}`} className="ligacao">Entre</Link> para comentar.</p>}
      {rows.length ? <ul className="max-w-2xl space-y-5">{rows.map((c) => (
        <li key={c.id}><p className="text-sm"><Link href={`/criador/${c.author_username}`} className="inline-block py-0.5 font-semibold hover:text-lilas">{c.author_name}</Link> <span className="text-cinza">em {c.quando}</span>
          {viewerId && (viewerId === c.author_id || viewerId === ownerId) && <button disabled={pending} className="botao-texto ml-1" onClick={() => start(async () => { const r = await deleteComment(c.id, pub); if (!r.ok) toast(r.error, true); })}>Apagar</button>}</p>
          <p className="whitespace-pre-line [overflow-wrap:anywhere]">{c.body}</p></li>
      ))}</ul> : <p className="text-cinza">Ninguém comentou ainda.</p>}
    </>
  );
}

export function Unpublish({ id }: { id: string }) {
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  if (!sure) return <button className="botao-quieto" onClick={() => setSure(true)}>Retirar do ar</button>;
  return <span className="flex items-center gap-2"><button disabled={pending} className="botao bg-alerta text-preto hover:bg-prata" onClick={() => start(async () => { const r = await unpublish(id); if (r.ok) { toast("Publicação retirada."); router.push("/estudio"); } else toast(r.error, true); })}>Retirar com curtidas e comentários</button><button className="botao-texto" onClick={() => setSure(false)}>Manter</button></span>;
}
