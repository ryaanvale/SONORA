/** Erro cuja mensagem pode ser mostrada ao usuário. */
export class AppError extends Error {
  constructor(message: string, public status = 400, public code = "erro") {
    super(message);
  }
}

export function toResponse(e: unknown) {
  if (e instanceof AppError) return Response.json({ error: e.message, code: e.code }, { status: e.status });
  console.error("[sonora]", e);
  return Response.json({ error: "Algo falhou no servidor. Tente de novo em instantes.", code: "interno" }, { status: 500 });
}

export function userMessage(e: unknown) {
  if (e instanceof AppError) return e.message;
  console.error("[sonora]", e);
  return "Algo falhou no servidor. Tente de novo em instantes.";
}
