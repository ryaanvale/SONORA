import "server-only";
import { createHash } from "node:crypto";
import { getDefaultAutoSelectFamilyAttemptTimeout, setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import { env, hasAdmin } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { adminClient } from "@/lib/supabase/server";

// O Node desiste de cada endereço em 250 ms. É pouco para servidores distantes: um único
// pacote perdido já derruba a conexão. Com 1,5 s cabe uma retransmissão.
if (getDefaultAutoSelectFamilyAttemptTimeout() < 1500) setDefaultAutoSelectFamilyAttemptTimeout(1500);

export const userAgent = () => `Sonora/0.1 ( ${env.mbContact() ?? env.siteUrl()} )`;

const memory = new Map<string, { value: unknown; until: number }>();

const pending = new Map<string, Promise<unknown>>();

type CacheOptions = {
  /** Se a fonte falhar, devolve o último valor conhecido, mesmo vencido. Só para dados de catálogo. */
  stale?: boolean;
};

/**
 * Cache em duas camadas: memória do processo e tabela api_cache. Pedidos simultâneos
 * da mesma chave compartilham uma só leitura. O prazo pode depender do valor, para que
 * respostas vazias ou parciais durem pouco; com prazo zero, nada é guardado.
 */
export function cached<T>(name: string, ttl: number | ((value: T) => number), load: () => Promise<T>, options: CacheOptions = {}): Promise<T> {
  const key = shortKey(name);
  const running = pending.get(key) as Promise<T> | undefined;
  if (running) return running;
  const task = readThrough(key, ttl, load, options).finally(() => pending.delete(key));
  pending.set(key, task);
  return task;
}

async function readThrough<T>(key: string, ttl: number | ((value: T) => number), load: () => Promise<T>, options: CacheOptions): Promise<T> {
  const now = Date.now();
  const hit = memory.get(key);
  if (hit && hit.until > now) return hit.value as T;
  let old = hit as { value: unknown } | undefined;
  if (hasAdmin()) {
    const { data } = await adminClient().from("api_cache").select("value,expires_at").eq("key", key).maybeSingle();
    const until = data ? Date.parse(data.expires_at) : 0;
    if (data && until > now) {
      remember(key, data.value, until);
      return data.value as T;
    }
    if (data) old = data;
  }
  let value: T;
  try {
    value = await load();
  } catch (e) {
    if (!options.stale || !old || e instanceof NotFound) throw e;
    console.error("[sonora] usando dado vencido:", key.slice(0, 80), (e as Error).message);
    remember(key, old.value, Date.now() + 60_000); // dá um minuto de folga à fonte antes de tentar de novo
    return old.value as T;
  }
  const seconds = typeof ttl === "function" ? ttl(value) : ttl;
  if (seconds <= 0) return value;
  const until = Date.now() + seconds * 1000;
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
  memory.delete(key); // regravar leva a chave para o fim da fila de descarte
  memory.set(key, { value, until });
}

export class NotFound extends Error {}
/** A fonte recusou o pedido em si. Para quem busca por identificador, equivale a não existir. */
export class BadRequest extends NotFound {}

export async function getJson<T>(url: string, init: { timeout?: number; accept?: string; authorization?: string } = {}): Promise<T> {
  const res = await fetch(url, {
    headers: { "User-Agent": userAgent(), Accept: init.accept ?? "application/json", ...(init.authorization ? { Authorization: init.authorization } : {}) },
    signal: AbortSignal.timeout(init.timeout ?? 9000),
    cache: "no-store",
  });
  if (res.status === 404) throw new NotFound(`404 ${url}`);
  if (res.status === 400) throw new BadRequest(`400 ${url}`);
  if (res.status === 204) return {} as T;
  if (!res.ok) throw Object.assign(new Error(`${res.status} em ${new URL(url).host}`), { status: res.status, retryAfter: Number(res.headers.get("retry-after")) || 0 });
  return (await res.json()) as T;
}

const MAX_WAIT = 12000;
const crowded = () => new AppError("O catálogo está recebendo muitas buscas agora. Tente de novo em alguns segundos.", 503, "fila");

let localNext = 0;
/** Fila deste processo. Quem desiste por excesso de espera não ocupa lugar. */
function claimLocalSlot() {
  const now = Date.now();
  const wait = Math.max(0, localNext - now);
  if (wait > MAX_WAIT) throw crowded();
  localNext = Math.max(localNext, now) + env.mbInterval();
  return wait;
}

async function waitForMusicBrainz() {
  let wait: number;
  if (hasAdmin()) {
    const { data, error } = await adminClient().rpc("claim_api_slot", { p_provider: "musicbrainz", p_interval_ms: env.mbInterval() });
    if (error) console.error("[sonora] fila do MusicBrainz no banco indisponível:", error.message);
    wait = error ? claimLocalSlot() : Number(data) || 0;
  } else wait = claimLocalSlot();
  if (wait > MAX_WAIT) throw crowded();
  if (wait) await new Promise((r) => setTimeout(r, wait));
}

const unavailable = () => new AppError("O MusicBrainz não respondeu. Tente de novo em instantes.", 502, "catalogo_fora");
/** Depois de uma falha definitiva, novos pedidos recebem a resposta na hora em vez de esperar pela fonte parada. */
const OUTAGE = 15_000;
let downUntil = 0;

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Consulta ao MusicBrainz respeitando o limite de uma requisição por segundo. Quando ele
 * responde "ocupado" (429 ou 503), insiste mais e espera o tempo pedido em Retry-After.
 */
export async function musicbrainz<T>(path: string, params: Record<string, string | number>): Promise<T> {
  const qs = new URLSearchParams({ fmt: "json", ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) });
  const url = `${env.mbUrl()}/${path}?${qs}`;
  for (let attempt = 0; ; attempt++) {
    if (Date.now() < downUntil) throw unavailable();
    await waitForMusicBrainz();
    if (Date.now() < downUntil) throw unavailable(); // caiu enquanto este pedido esperava na fila
    const started = Date.now();
    try {
      return await getJson<T>(url, { timeout: 8000 });
    } catch (e) {
      if (e instanceof BadRequest) throw new AppError("O catálogo não entendeu esta busca. Tente com menos símbolos.", 400, "busca_invalida");
      if (e instanceof NotFound) throw e;
      const { status, retryAfter = 0 } = e as { status?: number; retryAfter?: number };
      const busy = status === 429 || status === 503;
      // Repetir depois de um tempo esgotado só dobraria a espera de quem está na página.
      if (busy ? attempt < 3 : attempt < 1 && Date.now() - started < 3000) {
        if (busy) await pause(Math.min(retryAfter * 1000, 5000));
        continue;
      }
      console.error("[sonora] MusicBrainz:", (e as Error).message);
      downUntil = Date.now() + OUTAGE;
      throw unavailable();
    }
  }
}
