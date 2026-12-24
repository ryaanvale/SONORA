import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut, updateProfile } from "@/actions/auth";
import { ActionForm } from "@/components/auth-form";
import { Notice, Page } from "@/components/ui";
import { plural } from "@/lib/community";
import { hasDatabase } from "@/lib/env";
import { getViewer, userClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Seu perfil" };

export default async function Profile({ searchParams }: { searchParams: Promise<{ senha?: string }> }) {
  if (!hasDatabase()) return <Page title="Seu perfil"><Notice>O perfil depende do Supabase, que ainda não foi configurado neste servidor. Siga o passo 2 do README.</Notice></Page>;
  const v = await getViewer();
  if (!v) redirect("/entrar?next=/perfil");
  const db = await userClient();
  const count = async (t: string, c: string) => (await db.from(t).select("*", { count: "exact", head: true }).eq(c, v.id)).count ?? 0;
  const [songs, pubs, followers, following] = await Promise.all([count("projects", "user_id"), count("publications", "author_id"), count("follows", "followed_id"), count("follows", "follower_id")]);
  return (
    <Page title="Seu perfil" action={<Link href={`/criador/${v.username}`} className="botao-quieto">Ver página pública</Link>}>
      {(await searchParams).senha && <p role="status" className="mb-6 text-lilas">Senha alterada.</p>}
      <div className="grid gap-12 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:gap-20">
        <ActionForm action={updateProfile} submit="Salvar perfil" pendingLabel="Salvando" fields={[
          { name: "display_name", label: "Nome artístico", max: 60, value: v.displayName, autoComplete: "name" },
          { name: "username", label: "Nome de usuário", max: 24, value: v.username, autoComplete: "username", hint: "Mudar o nome de usuário muda o endereço da sua página pública." },
          { name: "bio", label: "Apresentação", max: 400, area: true, value: v.bio },
        ]} />
        <div className="space-y-8">
          <ul className="space-y-1 text-lg"><li>{plural(songs, "música criada", "músicas criadas")}</li><li>{plural(pubs, "publicação", "publicações")}</li><li>{plural(followers, "seguidor", "seguidores")}</li><li>Você segue {plural(following, "pessoa", "pessoas")}</li></ul>
          <div><h2 className="titulo mb-2 text-xl">Conta</h2><p className="text-cinza">{v.email}</p><div className="mt-3 flex gap-2"><Link href="/nova-senha" className="botao-quieto">Trocar senha</Link><form action={signOut}><button className="botao-quieto">Sair</button></form></div></div>
        </div>
      </div>
    </Page>
  );
}
