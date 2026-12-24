"use client";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { favoriteArtist, followCreator, likePublication, savePublication, type Result } from "@/actions/library";
import { Icon, type IconName } from "./icons";
import { useToast } from "./toast";

function useToggle(initial: boolean, act: (on: boolean) => Promise<Result<{ on: boolean }>>) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const path = usePathname();
  const flip = () => {
    if (pending) return;
    const want = !on;
    setOn(want);
    start(async () => {
      const r = await act(want);
      if (r.ok) return;
      setOn(!want);
      if (r.code === "sem_sessao") router.push(`/entrar?next=${encodeURIComponent(path)}`);
      else toast(r.error, true);
    });
  };
  return { on, flip };
}

export function FavoriteButton({ mbid, initial }: { mbid: string; initial: boolean }) {
  const { on, flip } = useToggle(initial, (v) => favoriteArtist(mbid, v));
  return <button onClick={flip} aria-pressed={on} className="botao-quieto"><span className={on ? "text-a1" : ""}><Icon name="coracao" size={16} fill={on} /></span>{on ? "Nos favoritos" : "Favoritar"}</button>;
}
export function FollowButton({ id, initial }: { id: string; initial: boolean }) {
  const { on, flip } = useToggle(initial, (v) => followCreator(id, v));
  return <button onClick={flip} aria-pressed={on} className={on ? "botao-quieto" : "botao"}>{on ? "Seguindo" : "Seguir"}</button>;
}
export function LikeButton({ id, initial, count }: { id: string; initial: boolean; count: number }) {
  const { on, flip } = useToggle(initial, (v) => likePublication(id, v));
  const n = count + (on ? 1 : 0) - (initial ? 1 : 0);
  return <PubToggle on={on} flip={flip} icon="coracao" label={`${on ? "Curtida" : "Curtir"}${n ? ` (${n})` : ""}`} />;
}
export function SaveButton({ id, initial }: { id: string; initial: boolean }) {
  const { on, flip } = useToggle(initial, (v) => savePublication(id, v));
  return <PubToggle on={on} flip={flip} icon="marcador" label={on ? "Na biblioteca" : "Salvar"} />;
}
const PubToggle = ({ on, flip, icon, label }: { on: boolean; flip: () => void; icon: IconName; label: string }) => (
  <button onClick={flip} aria-pressed={on} className="botao-quieto"><span className={on ? "text-a1" : ""}><Icon name={icon} size={16} fill={on} /></span>{label}</button>
);

export function CopyLink({ path, label = "Copiar link" }: { path: string; label?: string }) {
  const toast = useToast();
  return (
    <button className="botao-quieto" onClick={async () => {
      const url = `${location.origin}${path}`;
      try { await navigator.clipboard.writeText(url); toast("Link copiado."); } catch { window.prompt("Copie o link:", url); }
    }}><Icon name="link" size={16} />{label}</button>
  );
}
