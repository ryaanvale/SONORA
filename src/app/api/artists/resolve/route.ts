import { findByName } from "@/lib/catalog";
import { AppError, toResponse } from "@/lib/errors";
import { throttleByIp } from "@/lib/limits";

export async function GET(req: Request) {
  try {
    await throttleByIp("busca", 40, 60);
    const p = new URL(req.url).searchParams;
    const nome = (p.get("nome") ?? "").trim().slice(0, 100);
    if (!nome) throw new AppError("Informe um nome.");
    const artist = await findByName(nome, (p.get("pais") ?? "").slice(0, 2));
    if (!artist) throw new AppError(`Nenhum artista chamado ${nome} no catálogo.`, 404, "nao_encontrado");
    return Response.json({ artist });
  } catch (e) {
    return toResponse(e);
  }
}
