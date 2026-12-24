import "server-only";
import { createHash } from "node:crypto";
import { artistWithDna, saveDna } from "@/lib/catalog";
import { cached } from "@/lib/catalog/http";
import { hasAI } from "@/lib/env";
import { AppError } from "@/lib/errors";
import type { SongOptions } from "@/lib/music/song";
import { isFinalDna, type MixArtist } from "@/lib/music/types";
import { conceive } from "./compose";
import { refineDna } from "./dna";

/** Carrega os artistas pedidos com o melhor DNA disponível, refinando com IA os que ainda não foram. */
export async function loadMix(items: { mbid: string; weight: number }[]): Promise<MixArtist[]> {
  return Promise.all(
    items.map(async ({ mbid, weight }) => {
      const { artist, dna } = await artistWithDna(mbid);
      let use = dna;
      if (!isFinalDna(dna) && hasAI()) {
        try {
          use = await refineDna(artist, dna);
          await saveDna(artist, use);
        } catch (e) {
          if (!dna) throw e; // sem alternativa
        }
      }
      if (!use) throw new AppError(`O catálogo não tem gêneros registrados para ${artist.name}, então não dá para montar o DNA. Escolha outra referência.`, 422, "sem_dna");
      return { mbid, name: artist.name, weight, dna: use };
    }),
  );
}

/** A leitura feita na tela do Mix é a mesma usada na composição, sem pagar duas vezes. */
export const conceptKey = (userId: string, artists: { mbid: string; weight: number }[], o: SongOptions) =>
  `conceito:${userId}:${createHash("sha256").update(JSON.stringify([artists.map((a) => [a.mbid, a.weight]), o])).digest("hex").slice(0, 32)}`;

export const conceiveCached = (userId: string, mix: MixArtist[], o: SongOptions) => cached(conceptKey(userId, mix, o), 6 * 3600, () => conceive(mix, o));
