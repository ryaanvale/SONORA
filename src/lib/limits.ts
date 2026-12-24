import "server-only";
import { headers } from "next/headers";
import { hasAdmin, env } from "./env";
import { AppError } from "./errors";
import { adminClient } from "./supabase/server";

const DAY = 86400;
type Action = "COMPOSE" | "EDIT" | "DNA" | "AUDIO";
const DEFAULTS: Record<Action, number> = { COMPOSE: 15, EDIT: 80, DNA: 60, AUDIO: 3 };
const LABEL: Record<Action, string> = { COMPOSE: "músicas novas", EDIT: "edições com IA", DNA: "análises", AUDIO: "áudios" };

/** Consome uma unidade da cota diária e devolve a função que a estorna em caso de falha. */
export async function spend(userId: string, action: Action): Promise<() => Promise<void>> {
  const limit = env.limit(action, DEFAULTS[action]);
  const db = adminClient();
  const { data, error } = await db.rpc("consume_quota", { p_subject: userId, p_action: action, p_limit: limit, p_window_seconds: DAY });
  if (error) throw error;
  if (!data) throw new AppError(`Você chegou ao limite de ${limit} ${LABEL[action]} por dia. A cota volta à meia-noite (UTC).`, 429, "cota");
  return async () => {
    await db.rpc("refund_quota", { p_subject: userId, p_action: action, p_window_seconds: DAY });
  };
}

const memory = new Map<string, { until: number; used: number }>();

/** Limite por IP para rotas abertas. Usa o banco quando existe; senão, a memória do processo. */
export async function throttleByIp(action: string, limit: number, seconds: number) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local";
  let ok: boolean;
  if (hasAdmin()) {
    const { data, error } = await adminClient().rpc("consume_quota", { p_subject: `ip:${ip}`, p_action: action, p_limit: limit, p_window_seconds: seconds });
    if (error) console.error("[sonora] limite por IP indisponível:", error.message);
    ok = error ? true : !!data;
  } else {
    const now = Date.now();
    const k = `${action}:${ip}`;
    const cur = memory.get(k);
    if (memory.size > 5000) memory.clear();
    if (!cur || cur.until < now) memory.set(k, { until: now + seconds * 1000, used: 1 });
    else cur.used++;
    ok = (memory.get(k)?.used ?? 1) <= limit;
  }
  if (!ok) throw new AppError("Muitas buscas seguidas. Espere alguns segundos e tente de novo.", 429, "ritmo");
}
