/**
 * Reconhece um nome de artista num texto. Nomes de uma palavra só contam com a
 * grafia exata: "Cartola" é o artista, "cartola" é o chapéu.
 */
function pattern(name: string) {
  const n = name.trim();
  const escaped = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, /\s/.test(n) ? "giu" : "gu");
}

const usable = (names: string[]) => names.filter((n) => n.trim().length > 1).sort((a, b) => b.length - a.length);

export const redactNames = (text: string, names: string[], by = "a referência") => usable(names).reduce((s, n) => s.replace(pattern(n), by), text);
export const mentionsName = (text: string, names: string[]) => usable(names).some((n) => pattern(n).test(text));
