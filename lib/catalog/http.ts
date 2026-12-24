import "server-only";
import { createHash } from "node:crypto";
import { env, hasAdmin } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { adminClient } from "@/lib/supabase/server";

export const userAgent = () => `Sonora/0.1 ( ${env.mbContact() ?? env.siteUrl()} )`;

const memory = new Map<string, { value: unknown; until: number }>();

/** Cache em duas camadas: memória do processo e tabela api_cache. */
export async function cached<T>(name: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
  const key = shortKey(name);
  const now = Date.now();
  const hit = memory.get(key);
  if (hit && hit.until > now) return hit.value as T;
  if (hasAdmin()) {
    const { data } = await adminClient().from("api_cache").select("value,expires_at").eq("key", key).maybeSingle();
    const until = data ? Date.parse(data.expires_at) : 0;
    if (data && until > now) {
      remember(key, data.value, until);
      return data.value as T;
    }
  }
  const value = await load();
  const until = now + ttlSeconds * 1000;
  remember(key, value, until);
  if (hasAdmin()) {
    const { error } = await adminClient().from("api_cache").upsert({ key, value: value as object, expires_at: new Date(until).toISOString() }, { onConflict: "key" });
    if (error) console.error("[sonora] cache:", error.message);
    // Faxina ocasional, para não depender de uma tarefa agendada.
    if (Math.random() < 0.02) await adminClient().rpc("purge_expired");
  }
  return value;
}

const shortKey = (k: string) => (k.length > 300 ? `${k.slice(0, 40)}#${createHash("sha256").update(k).digest("hex")}` : k);

export async function dropCache(name: string) {
  const key = shortKey(name);
  memory.delete(key);
  if (hasAdmin()) await adminClient().from("api_cache").delete().eq("key", key);
}

function remember(key: string, value: unknown, until: number) {
  if (memory.size > 800) for (const k of [...memory.keys()].slice(0, 200)) memory.delete(k);
  memory.set(key, { value, until });
}

export class NotFound extends Error {}

export async function getJson<T>(url: string, init: { timeout?: number; accept?: string; authorization?: string } = {}): Promise<T> {
  const res = await fetch(url, {
    headers: { "User-Agent": userAgent(), Accept: init.accept ?? "application/json", ...(init.authorization ? { Authorization: init.authorization } : {}) },
    signal: AbortSignal.timeout(init.timeout ?? 9000),
    cache: "no-store",
  });
  if (res.status === 404 || res.status === 400) throw new NotFound(`${res.status} ${url}`);
  if (res.status === 204) return {} as T;
  if (!res.ok) throw Object.assign(new Error(`${res.status} em ${new URL(url).host}`), { status: res.status });
  return (await res.json()) as T;
}

let localNext = 0;
async function waitForMusicBrainz() {
  let wait: number;
  if (hasAdmin()) {
    const { data, error } = await adminClient().rpc("claim_api_slot", { p_provider: "musicbrainz", p_interval_ms: env.mbInterval() });
    if (error) throw error;
    wait = Number(data) || 0;
  } else {
    const now = Date.now();
    wait = Math.max(0, localNext - now);
    localNext = Math.max(localNext, now) + env.mbInterval();
  }
  if (wait > 12000) throw new AppError("O catálogo está recebendo muitas buscas agora. Tente de novo em alguns segundos.", 503, "fila");
  if (wait) await new Promise((r) => setTimeout(r, wait));
}

/** Consulta ao MusicBrainz respeitando o limite de uma requisição por segundo. */
export async function musicbrainz<T>(path: string, params: Record<string, string | number>): Promise<T> {
  const qs = new URLSearchParams({ fmt: "json", ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) });
  const url = `${env.mbUrl()}/${path}?${qs}`;
  for (let attempt = 0; ; attempt++) {
    await waitForMusicBrainz();
    try {
      return await getJson<T>(url);
    } catch (e) {
      if (e instanceof NotFound) throw e;
      if (attempt < 1) continue;
      console.error("[sonora] MusicBrainz:", e);
      throw new AppError("O MusicBrainz não respondeu. Tente de novo em instantes.", 502, "catalogo_fora");
    }
  }
}
