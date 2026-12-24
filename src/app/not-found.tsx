import Link from "next/link";
import { Page } from "@/components/ui";
export default function NotFound() {
  return <Page title="Página não encontrada" intro="O endereço pode ter mudado, ou o que estava aqui foi retirado por quem criou."><div className="flex gap-2.5"><Link href="/explorar" className="botao">Explorar artistas</Link><Link href="/" className="botao-quieto">Ir para o início</Link></div></Page>;
}
