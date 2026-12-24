import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { userClient } from "@/lib/supabase/server";

/** Destino dos links de e-mail (confirmação de conta e nova senha). */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const next = safeNext(p.get("next"));
  const db = await userClient();
  const code = p.get("code");
  const token_hash = p.get("token_hash");
  const type = p.get("type") as EmailOtpType | null;
  const { error } = code
    ? await db.auth.exchangeCodeForSession(code)
    : token_hash && type
      ? await db.auth.verifyOtp({ token_hash, type })
      : { error: new Error("link sem código") };
  return NextResponse.redirect(new URL(error ? "/entrar?aviso=link" : next, req.url));
}
