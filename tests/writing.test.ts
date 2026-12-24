import { describe, expect, it } from "vitest";
import { fusionBrief, reviewSong } from "@/lib/ai/compose";
import { audioBrief } from "@/lib/audio/brief";
import { dnaFromTags } from "@/lib/music/dna";
import { fuse } from "@/lib/music/fusion";
import { mentionsName, redactNames } from "@/lib/music/names";
import { FULL_STRUCTURE, type Block, type Proposal } from "@/lib/music/song";

const names = ["Raul Seixas", "Cartola"];
const good = (): Block[] => FULL_STRUCTURE.map((tipo) => ({ id: tipo, tipo, direcao: "Só violão", texto: Array.from({ length: 8 }, (_, i) => `${tipo} verso número ${i}`).join("\n") }));

describe("nomes de artistas", () => {
  it("retira o nome sem estragar outras palavras", () => {
    expect(redactNames("quero algo RAUL SEIXAS, com chuva", names)).toBe("quero algo a referência, com chuva");
    expect(redactNames("um homem de cartola", names)).toBe("um homem de cartola");
    expect(redactNames("no clima de Cartola", names)).toBe("no clima de a referência");
    expect(redactNames("banana", ["Ana"])).toBe("banana");
  });
  it("nunca chegam ao texto que orienta a composição", () => {
    const dna = { ...dnaFromTags([{ name: "rock", count: 3 }], { country: "BR" })!, contexto: "Raul Seixas gravou nos anos 70." };
    const mix = [{ mbid: "1", name: "Raul Seixas", weight: 60, dna }, { mbid: "2", name: "Cartola", weight: 40, dna: dnaFromTags([{ name: "samba", count: 4 }])! }];
    const brief = fusionBrief(mix, fuse(mix));
    expect(mentionsName(brief, names)).toBe(false);
    expect(brief).toContain("REFERÊNCIA A (60%)");
    expect(brief).toContain("Rock brasileiro");
  });
});

describe("revisão da letra", () => {
  it("aprova uma letra completa", () => expect(reviewSong(good(), names)).toEqual([]));
  it("aponta nome de artista, repetição, refrão idêntico e trecho curto", () => {
    const b = good();
    b[1].texto = b[4].texto; // verso 1 = verso 2
    b[6].texto = b[3].texto; // refrão final = refrão
    b[5].texto = "ponte com Raul Seixas";
    const issues = reviewSong(b, names).join(" ");
    expect(issues).toContain("Ponte, linha 1");
    expect(issues).toContain("Ponte está curto");
    expect(issues).toContain("verso 2 repete");
    expect(issues).toContain("refrão final está idêntico");
    expect(mentionsName(issues, names)).toBe(false);
  });
});

describe("roteiro de áudio", () => {
  const p: Proposal = { identidade: "Samba elétrico à Cartola", bpm: 92, tonalidade: "Dó maior", atmosfera: "", instrumentacao: ["cavaquinho"], ritmo: "", arranjo: "", narrativa: "", vetor: Array(10).fill(50) };
  it("respeita os limites do serviço e não cita artistas", () => {
    const long = good().map((b) => ({ ...b, texto: Array.from({ length: 60 }, () => "x".repeat(300)).join("\n") }));
    const r = audioBrief(long, p, names);
    expect(r.duracaoMs).toBeLessThanOrEqual(600_000);
    for (const t of r.trechos) {
      expect(t.duracaoMs).toBeGreaterThanOrEqual(3000);
      expect(t.duracaoMs).toBeLessThanOrEqual(120_000);
      expect(t.linhas.length).toBeLessThan(30);
      expect(Math.max(...t.linhas.map((l) => l.length))).toBeLessThanOrEqual(200);
    }
    expect(JSON.stringify(r.estilos)).not.toContain("Cartola");
  });
});
