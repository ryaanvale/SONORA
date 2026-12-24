import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signUp } from "@/actions/auth";
import { ActionForm } from "@/components/auth-form";
import { AuthPage } from "@/components/auth-page";
import { safeNext } from "@/lib/safe-next";
import { getViewer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Criar conta" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) redirect(next);
  return (
    <AuthPage title="Criar conta" foot={<p>Já tem conta? <Link href={`/entrar?next=${encodeURIComponent(next)}`} className="ligacao inline-block py-1">Entrar</Link></p>}>
      <ActionForm action={signUp} next={next} submit="Criar conta" pendingLabel="Criando a conta" fields={[
        { name: "display_name", label: "Nome artístico", autoComplete: "name", max: 60, hint: "Aparece como autor das suas músicas." },
        { name: "username", label: "Nome de usuário", autoComplete: "username", max: 24, hint: "De 3 a 24 letras minúsculas, números ou _." },
        { name: "email", label: "E-mail", type: "email", autoComplete: "email" },
        { name: "password", label: "Senha", type: "password", autoComplete: "new-password", hint: "Pelo menos 8 caracteres." },
      ]} />
    </AuthPage>
  );
}
