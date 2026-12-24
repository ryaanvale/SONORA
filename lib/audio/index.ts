import "server-only";
import { env, hasAudio } from "@/lib/env";
import { AppError } from "@/lib/errors";
import type { AudioBrief } from "./brief";

/** Contrato que qualquer serviço de geração musical precisa cumprir para entrar na SONORA. */
export interface AudioProvider {
  id: string;
  nome: string;
  generate(brief: AudioBrief): Promise<{ data: ArrayBuffer; contentType: string; extension: string }>;
}

/** Eleven Music: aceita plano de composição por trechos, com letra. */
const eleven: AudioProvider = {
  id: "elevenlabs",
  nome: "Eleven Music",
  async generate(brief) {
    const res = await fetch(`${env.elevenUrl()}/v1/music`, {
      method: "POST",
      headers: { "xi-api-key": env.elevenKey()!, "Content-Type": "application/json" },
      body: JSON.stringify({
        model_id: env.elevenModel(),
        composition_plan: {
          chunks: brief.trechos.map((t, i) => ({
            text: [`[${t.nome}]`, ...t.linhas].join("\n"),
            duration_ms: t.duracaoMs,
            positive_styles: i === 0 ? [...brief.estilos, ...t.estilos] : t.estilos.length ? t.estilos : brief.estilos.slice(0, 2),
            negative_styles: brief.evitar,
          })),
        },
      }),
      signal: AbortSignal.timeout(280_000),
    });
    if (!res.ok) {
      console.error("[sonora] áudio:", res.status, (await res.text()).slice(0, 500));
      if (res.status === 401 || res.status === 402) throw new AppError("O serviço de áudio recusou a conta configurada. Quem administra o site precisa revisá-la.", 503);
      if (res.status === 422 || res.status === 400) throw new AppError("O serviço de áudio não aceitou esta letra. Revise trechos muito longos ou citações e tente de novo.", 422);
      throw new AppError("O serviço de áudio falhou. Tente de novo em alguns minutos.", 502);
    }
    return { data: await res.arrayBuffer(), contentType: res.headers.get("content-type")?.split(";")[0] || "audio/mpeg", extension: "mp3" };
  },
};

/** Para somar outro serviço autorizado, implemente AudioProvider e escolha-o aqui. */
export const audioProvider = (): AudioProvider | null => (hasAudio() ? eleven : null);
