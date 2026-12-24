"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { equalWeights, MAX_ARTISTS, rebalance, toHundred } from "@/lib/music/fusion";
import { DEFAULT_OPTIONS, optionsSchema, type SongOptions } from "@/lib/music/song";

export type Picked = { mbid: string; name: string; imageUrl: string | null; note: string | null; weight: number };
export type PickInput = Omit<Picked, "weight">;

type Store = {
  ready: boolean;
  artists: Picked[];
  options: SongOptions;
  add: (a: PickInput) => "ok" | "cheio" | "repetido";
  remove: (mbid: string) => void;
  setWeight: (mbid: string, v: number) => void;
  equalize: () => void;
  replaceAll: (a: PickInput[]) => void;
  setOptions: (o: Partial<SongOptions>) => void;
};
const Ctx = createContext<Store | null>(null);
export const useMix = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useMix fora do MixProvider");
  return c;
};

const KEY = "sonora.mix.v1";
const even = (list: PickInput[]): Picked[] => {
  const w = list.length ? equalWeights(list.length) : [];
  return list.map((a, i) => ({ ...a, weight: w[i] }));
};

export function MixProvider({ children }: { children: React.ReactNode }) {
  const [artists, setArtists] = useState<Picked[]>([]);
  const [options, setOpts] = useState<SongOptions>(DEFAULT_OPTIONS);
  const [ready, setReady] = useState(false);
  const now = useRef(artists);
  now.current = artists;

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (Array.isArray(raw?.artists) && raw.artists.every((a: Picked) => typeof a?.mbid === "string" && typeof a?.name === "string")) {
        const list = raw.artists.slice(0, MAX_ARTISTS) as Picked[];
        const w = list.length ? toHundred(list.map((a) => Number(a.weight) || 1)) : [];
        setArtists(list.map((a, i) => ({ mbid: a.mbid, name: a.name, imageUrl: a.imageUrl ?? null, note: a.note ?? null, weight: w[i] })));
      }
      const o = optionsSchema.safeParse({ ...DEFAULT_OPTIONS, ...raw?.options, idioma: raw?.options?.idioma?.trim() || DEFAULT_OPTIONS.idioma });
      if (o.success) setOpts(o.data);
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ artists, options }));
    } catch {}
  }, [ready, artists, options]);

  const add = useCallback((a: PickInput) => {
    const cur = now.current;
    if (cur.some((x) => x.mbid === a.mbid)) return "repetido" as const;
    if (cur.length >= MAX_ARTISTS) return "cheio" as const;
    // quem chega recebe uma parte igual; os outros mantêm a proporção entre si
    const share = 100 / (cur.length + 1);
    const w = toHundred([...cur.map((x) => (x.weight / 100) * (100 - share)), share]);
    const next = [...cur, { ...a, weight: 0 }].map((x, i) => ({ ...x, weight: w[i] }));
    now.current = next;
    setArtists(next);
    return "ok" as const;
  }, []);
  const remove = useCallback((mbid: string) => setArtists((cur) => {
    const left = cur.filter((x) => x.mbid !== mbid);
    const w = left.length ? toHundred(left.map((x) => x.weight)) : [];
    return left.map((x, i) => ({ ...x, weight: w[i] }));
  }), []);
  const setWeight = useCallback((mbid: string, v: number) => setArtists((cur) => {
    const i = cur.findIndex((x) => x.mbid === mbid);
    if (i < 0) return cur;
    const w = rebalance(cur.map((x) => x.weight), i, v);
    return cur.map((x, k) => ({ ...x, weight: w[k] }));
  }), []);
  const equalize = useCallback(() => setArtists((cur) => even(cur)), []);
  const replaceAll = useCallback((list: PickInput[]) => setArtists(even(list.slice(0, MAX_ARTISTS))), []);
  const setOptions = useCallback((o: Partial<SongOptions>) => setOpts((cur) => ({ ...cur, ...o })), []);

  const value = useMemo(() => ({ ready, artists, options, add, remove, setWeight, equalize, replaceAll, setOptions }), [ready, artists, options, add, remove, setWeight, equalize, replaceAll, setOptions]);
  return <Ctx value={value}>{children}</Ctx>;
}
