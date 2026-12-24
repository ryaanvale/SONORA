import { describe, expect, it } from "vitest";
import { affinityOf, genreHints, vectorDistance } from "@/lib/music/affinity";
import { dnaFromTags } from "@/lib/music/dna";
import { equalWeights, fuse, fuseBpm, rebalance } from "@/lib/music/fusion";
import { GENRES, GENRE_ALIASES, resolveGenre } from "@/lib/music/genres";
import { DIMENSIONS, TRAITS } from "@/lib/music/types";
import { wave } from "@/lib/music/wave";

const rock = dnaFromTags([{ name: "psychedelic rock", count: 6 }, { name: "brazilian rock", count: 5 }, { name: "blues", count: 2 }])!;
const trap = dnaFromTags([{ name: "trap", count: 5 }, { name: "hip hop", count: 2 }])!;
const mix = (a = 60, o = {}) => fuse([{ mbid: "1", name: "A", weight: a, dna: rock }, { mbid: "2", name: "B", weight: 100 - a, dna: trap }], o);

describe("perfis de gênero", () => {
  it("estão completos e coerentes", () => {
    for (const g of GENRES) {
      expect(g.vetor, g.id).toHaveLength(DIMENSIONS.length);
      expect(g.bpm[0] <= g.bpm[1] && g.bpm[1] <= g.bpm[2], g.id).toBe(true);
      for (const t of TRAITS) expect(g.tracos[t.id].filter(Boolean).length, `${g.id}.${t.id}`).toBeGreaterThan(0);
    }
    expect(new Set(GENRES.map((g) => g.id)).size).toBe(GENRES.length);
  });
  it("todos os apelidos apontam para um perfil", () => {
    for (const k of Object.keys(GENRE_ALIASES)) expect(resolveGenre(k), k).not.toBeNull();
  });
  it("aproxima variações e recusa o desconhecido", () => {
    expect(resolveGenre("Swedish death metal")?.profile.id).toBe("heavy metal");
    expect(resolveGenre("funk carioca")?.profile.id).toBe("baile funk");
    expect(resolveGenre("seen live")).toBeNull();
    expect(dnaFromTags([{ name: "seen live", count: 9 }])).toBeNull();
  });
});

describe("pesos", () => {
  it("sempre somam 100, com qualquer número de artistas", () => {
    for (let n = 2; n <= 5; n++) {
      let w = equalWeights(n);
      for (let k = 0; k < 300; k++) {
        w = rebalance(w, k % n, (k * 37) % 101);
        expect(w.reduce((a, b) => a + b, 0)).toBe(100);
        expect(Math.min(...w)).toBeGreaterThanOrEqual(5);
        expect(w.every(Number.isInteger)).toBe(true);
      }
    }
  });
});

describe("fusão", () => {
  it("move o vetor na direção de quem tem mais peso", () => {
    const i = 3; // graves
    expect(mix(90).vetor[i]).toBeLessThan(mix(10).vetor[i]);
  });
  it("mantém os dois artistas presentes mesmo com pouco peso", () => {
    const f = mix(95);
    for (const t of TRAITS) expect(f.tracos[t.id].some((x) => x.de.includes(1)), t.id).toBe(true);
  });
  it("nomeia a fusão e respeita o gênero escolhido", () => {
    expect(mix().identidade).toBe("Rock psicodélico com trap");
    expect(mix(60, { genero: "segundo" }).identidade).toBe("Trap com rock psicodélico");
    expect(mix(60, { genero: "personalizado", generoPersonalizado: "Baião espacial" }).identidade).toBe("Baião espacial");
  });
  it("trata meio-tempo e dobro como o mesmo pulso", () => {
    expect(fuseBpm([{ tipico: 70, weight: 50 }, { tipico: 140, weight: 50 }])).toSatisfy((b: number) => b === 70 || b === 140);
    // MPB (92) com trap (140): 80 e 160 são o mesmo pulso, e o mais lento é o que se sente
    expect(fuseBpm([{ tipico: 92, weight: 50 }, { tipico: 140, weight: 50 }])).toBeLessThan(100);
    // o desempate nunca desloca um andamento que já era exato
    expect(fuseBpm([{ tipico: 140, weight: 50 }, { tipico: 140, weight: 50 }])).toBe(140);
    const b = fuseBpm([{ tipico: 76, weight: 50 }, { tipico: 150, weight: 50 }], "lento");
    expect(b).toBeGreaterThanOrEqual(74);
    expect(b).toBeLessThanOrEqual(77);
  });
  it("respeita o ritmo pedido", () => {
    expect(mix(60, { ritmo: "lento" }).bpm).toBeLessThanOrEqual(84);
    expect(mix(60, { ritmo: "acelerado" }).bpm).toBeGreaterThanOrEqual(120);
  });
  it("a onda da fusão é a soma ponderada das ondas", () => {
    const a = wave(rock.vetor), b = wave(trap.vetor);
    const f = wave(rock.vetor.map((v, i) => 0.6 * v + 0.4 * trap.vetor[i]));
    f.forEach((y, i) => expect(y).toBeCloseTo(0.6 * a[i] + 0.4 * b[i], 9));
  });
});

describe("afinidade", () => {
  it("usa a mesma régua da fusão", () => {
    expect(affinityOf(vectorDistance(rock.vetor, trap.vetor))).toBe(mix(50).afinidade);
    expect(affinityOf(0)).toBe(100);
  });
  it("sugere vizinhos que o artista ainda não faz e contrastes de famílias diferentes", () => {
    const h = genreHints(rock);
    const own = rock.generos.map((g) => g.nome);
    expect(h.proximos).toHaveLength(4);
    expect(h.contrastes).toHaveLength(4);
    for (const g of [...h.proximos, ...h.contrastes]) expect(own).not.toContain(g.nome);
    expect(Math.min(...h.proximos.map((g) => g.afinidade))).toBeGreaterThan(Math.max(...h.contrastes.map((g) => g.afinidade)));
    const family = (id: string) => GENRES.find((g) => g.id === id)!.familia;
    expect(new Set(h.contrastes.map((g) => family(g.id))).size).toBe(4);
  });
});
