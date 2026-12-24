import type { Metadata } from "next";
import Link from "next/link";
import { requestReset } from "@/actions/auth";
import { ActionForm } from "@/components/auth-form";
import { AuthPage } from "@/components/auth-page";

export const metadata: Metadata = { title: "Recuperar senha" };
export default function Page() {
  return (
    <AuthPage title="Recuperar senha" foot={<p><Link href="/entrar" className="ligacao inline-block py-1">Voltar para entrar</Link></p>}>
      <ActionForm action={requestReset} submit="Enviar link" pendingLabel="Enviando" fields={[{ name: "email", label: "E-mail da conta", type: "email", autoComplete: "email" }]} />
    </AuthPage>
  );
}
