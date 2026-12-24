import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { cache } from "react";
import { env, hasAdmin, hasDatabase } from "@/lib/env";
import { AppError } from "@/lib/errors";

/** Cliente com a sessão de quem está navegando. O RLS vale para tudo. */
export async function userClient(): Promise<SupabaseClient> {
  if (!hasDatabase()) throw new AppError("O banco de dados ainda não foi configurado neste servidor.", 503, "sem_banco");
  const store = await cookies();
  return createServerClient(env.supabaseUrl()!, env.supabaseKey()!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (all) => {
        try {
          all.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Components não gravam cookies; o proxy.ts renova a sessão.
        }
      },
    },
  });
}

let admin: SupabaseClient | undefined;
/** Cliente administrativo: só para catálogo, cotas, moderação e áudio. Nunca chega ao navegador. */
export function adminClient(): SupabaseClient {
  if (!hasAdmin()) throw new AppError("Falta configurar a chave secreta do Supabase no servidor.", 503, "sem_banco");
  admin ??= createClient(env.supabaseUrl()!, env.supabaseSecret()!, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}

export type Viewer = { id: string; email: string; username: string; displayName: string; bio: string };

/** Usuário autenticado (token verificado) com seu perfil, ou null. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  if (!hasDatabase()) return null;
  const db = await userClient();
  const { data } = await db.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return null;
  const { data: p } = await db.from("profiles").select("username,display_name,bio").eq("id", id).maybeSingle();
  if (!p) return null;
  return { id, email: String(data.claims.email ?? ""), username: p.username, displayName: p.display_name, bio: p.bio };
});

export async function requireViewer() {
  const v = await getViewer();
  if (!v) throw new AppError("Entre na sua conta para continuar.", 401, "sem_sessao");
  return v;
}
