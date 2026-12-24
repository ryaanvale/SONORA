import type { Metadata } from "next";
import { Suspense } from "react";
import { MixStudio } from "@/components/mix-studio";
import { Page } from "@/components/ui";
import { hasAdmin, hasAI } from "@/lib/env";
import { getViewer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Artist Mix", description: "Funda o DNA musical de dois a cinco artistas e crie uma música inédita." };

export default async function MixPage() {
  const v = await getViewer();
  return (
    <Suspense fallback={<Page title="Artist Mix" intro="Escolha os artistas, ajuste quanto cada um influencia e veja a fusão mudar na hora."><div className="esqueleto h-11 lg:max-w-[21rem]" /></Page>}>
      <MixStudio logged={!!v} ai={hasAI()} db={hasAdmin()} />
    </Suspense>
  );
}
