/** Só aceita caminhos internos, para o parâmetro "next" não virar redirecionamento aberto. */
export function safeNext(value: string | null | undefined, fallback = "/") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\s]/.test(value)) return fallback;
  return value;
}
