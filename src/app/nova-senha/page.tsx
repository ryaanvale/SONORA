import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { setPassword } from "@/actions/auth";
import { ActionForm } from "@/components/auth-form";
import { AuthPage } from "@/components/auth-page";
import { hasDatabase } from "@/lib/env";
import { getViewer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Nova senha" };
export default async function Page() {
  if (hasDatabase() && !(await getViewer())) redirect("/recuperar-senha");
  return (
    <AuthPage title="Nova senha">
      <ActionForm action={setPassword} submit="Salvar nova senha" pendingLabel="Salvando" fields={[{ name: "password", label: "Nova senha", type: "password", autoComplete: "new-password", hint: "Pelo menos 8 caracteres." }]} />
    </AuthPage>
  );
}
