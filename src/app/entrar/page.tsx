import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn } from "@/actions/auth";
import { ActionForm } from "@/components/auth-form";
import { AuthPage } from "@/components/auth-page";
import { Notice } from "@/components/ui";
import { safeNext } from "@/lib/safe-next";
import { getViewer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Entrar" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; aviso?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getViewer()) redirect(next);
  return (
    <AuthPage title="Entrar" foot={<><p>Ainda não tem conta? <Link href={`/cadastro?next=${encodeURIComponent(next)}`} className="ligacao inline-block py-1">Criar conta</Link></p><p><Link href="/recuperar-senha" className="ligacao inline-block py-1">Esqueci a senha</Link></p></>}>
      {sp.aviso === "link" && <div className="mb-5"><Notice>Esse link expirou ou já foi usado. Entre com sua senha ou peça um novo link.</Notice></div>}
      <ActionForm action={signIn} next={next} submit="Entrar" pendingLabel="Entrando" fields={[{ name: "email", label: "E-mail", type: "email", autoComplete: "email" }, { name: "password", label: "Senha", type: "password", autoComplete: "current-password" }]} />
    </AuthPage>
  );
}
