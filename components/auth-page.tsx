import { hasDatabase } from "@/lib/env";
import { Notice } from "./ui";
import { FusionWave } from "./wave";

export function AuthPage({ title, children, foot }: { title: string; children: React.ReactNode; foot?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-4 pt-8 lg:pt-14">
      <FusionWave sources={[{ vector: [60, 36, 70, 48, 64, 62, 40, 70, 86, 62], weight: 50 }]} fused={[64, 52, 38, 70, 54, 45, 58, 57, 63, 55]} className="h-24 w-full" label="Onda sonora" />
      <h1 className="titulo mb-6 mt-5 text-[2.1rem]">{title}</h1>
      {hasDatabase() ? children : <Notice>As contas dependem do Supabase, que ainda não foi configurado neste servidor. Siga o passo 2 do README.</Notice>}
      {foot && <div className="mt-6 space-y-1.5 text-cinza">{foot}</div>}
    </div>
  );
}
