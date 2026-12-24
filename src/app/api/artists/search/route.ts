import { searchArtists } from "@/lib/catalog";
import { toResponse } from "@/lib/errors";
import { throttleByIp } from "@/lib/limits";

export async function GET(req: Request) {
  try {
    await throttleByIp("busca", 40, 60);
    const p = new URL(req.url).searchParams;
    const get = (k: string, n = 60) => (p.get(k) ?? "").slice(0, n);
    const found = await searchArtists({ q: get("q", 120), genero: get("genero"), pais: get("pais", 2), decada: get("decada", 4), tipo: get("tipo", 12), pagina: Number(p.get("pagina")) || 1 });
    // Repetir a mesma busca logo em seguida (voltar uma letra, por exemplo) não precisa vir ao servidor.
    return Response.json(found, { headers: { "Cache-Control": found.parcial ? "no-store" : "private, max-age=120" } });
  } catch (e) {
    return toResponse(e);
  }
}
