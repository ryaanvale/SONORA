import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProjectList } from "@/components/project-list";
import { Empty, Notice, Page } from "@/components/ui";
import { hasDatabase } from "@/lib/env";
import { projectRows } from "@/lib/project-rows";
import { getViewer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Estúdio" };

export default async function StudioHome() {
  if (!hasDatabase()) return <Page title="Estúdio"><Notice>O estúdio guarda suas músicas no Supabase, que ainda não foi configurado neste servidor. Siga o passo 2 do README.</Notice></Page>;
  if (!(await getViewer())) redirect("/entrar?next=/estudio");
  const rows = await projectRows();
  return (
    <Page title="Estúdio" intro="Suas músicas em andamento. Cada uma guarda letra, proposta musical e histórico de versões." action={<Link href="/mix" className="botao">Nova música</Link>}>
      {rows.length ? <ProjectList rows={rows} /> : <Empty title="Nenhuma música ainda" href="/mix" cta="Abrir o Artist Mix">Escolha dois artistas no Artist Mix e a primeira letra aparece aqui, pronta para editar.</Empty>}
    </Page>
  );
}
