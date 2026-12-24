import "@fontsource-variable/anybody/standard.css";
import "@fontsource-variable/instrument-sans";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { MixProvider } from "@/components/mix-store";
import { Shell } from "@/components/shell";
import { ToastProvider } from "@/components/toast";
import { getViewer } from "@/lib/supabase/server";
import { fontes } from "./fonts";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: { default: "SONORA: laboratório de fusão musical", template: "%s | SONORA" },
  description: "Escolha artistas de qualquer época e gênero, combine o DNA musical deles e componha uma letra inédita com inteligência artificial.",
};
// Tudo depende da sessão e das chaves do servidor em tempo de execução.
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#000000" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const v = await getViewer();
  return (
    <html lang="pt-BR" className={fontes}>
      <body>
        <ToastProvider>
          <MixProvider>
            <Shell viewer={v && { username: v.username, displayName: v.displayName }}>{children}</Shell>
          </MixProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
