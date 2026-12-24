import { describe, expect, it } from "vitest";
import { eraClause, filterClauses, fuzzyClause, genreClause, interpret, nameClause } from "@/lib/catalog/query";

describe("leitura da busca", () => {
  it.each([
    ["rock psicodélico brasileiro anos 70", { genero: "psychedelic rock", pais: "BR", decada: "1970", resto: "" }],
    ["funk", { genero: "baile funk", resto: "" }],
    ["bandas de punk rock inglesas dos anos 1970", { genero: "punk rock", pais: "GB", decada: "1970", resto: "" }],
    ["jazz japonês", { genero: "jazz", pais: "JP", resto: "" }],
    ["música clássica", { genero: "classical", resto: "" }],
    ["samba", { genero: "samba", resto: "" }],
    ["trap anos 2010", { genero: "trap", decada: "2010", resto: "" }],
    ["Cabo Verde", { pais: "CV", resto: "" }],
    ["Blues Brothers", { genero: "blues", resto: "brothers" }],
    ["Raul Seixas", { resto: "raul seixas" }],
    ["jazz anos 1920", { genero: "jazz", decada: "1920", resto: "" }],
    ["jazz anos 20", { genero: "jazz", decada: "2020", resto: "" }],
    ["música clássica do século XIX", { genero: "classical", decada: "1800", resto: "" }],
    ["África do Sul", { pais: "ZA", resto: "" }],
    ["Trinidad e Tobago", { pais: "TT", resto: "" }],
    ["rock uruguaio", { genero: "rock", pais: "UY", resto: "" }],
  ])("%s", (q, expected) => {
    expect(interpret(q)).toMatchObject(expected);
  });
});

describe("consulta ao MusicBrainz", () => {
  it("usa os nomes de gênero que existem lá", () => {
    expect(genreClause("baile funk")).toContain('tag:"funk carioca"');
    expect(genreClause("manguebeat")).toContain('tag:"mangue beat"');
    expect(genreClause("brazilian rock")).toBe('(tag:"rock" AND country:BR)');
    expect(genreClause("samba")).toBe('tag:"samba"');
  });
  it("neutraliza operadores digitados pela pessoa", () => {
    const c = nameClause('AC/DC" OR arid:*');
    expect(c).toContain('AC\\/DC\\"');
    expect(c).not.toContain("arid:*");
  });
  it("descarta filtros inválidos", () => {
    expect(filterClauses({ genero: "", pais: "BRASIL", decada: "abc", tipo: "x" })).toEqual([]);
  });
  it("separa época de pessoas e de grupos", () => {
    expect(eraClause("1970")).toBe("((type:group AND begin:[1966 TO 1979]) OR (type:person AND begin:[1935 TO 1960]))");
  });
  it("trata séculos inteiros e recusa décadas impossíveis", () => {
    expect(eraClause("1800")).toBe("begin:[1770 TO 1875]");
    for (const d of ["5", "19701", "Infinity", "1975", ""]) expect(eraClause(d), d).toBe("");
  });
  it("não deixa AND, OR e NOT digitados virarem operadores", () => {
    expect(nameClause("LOVE OR NOT")).toContain("artist:(LOVE AND or AND not)");
    expect(nameClause("Simon & Garfunkel")).toContain("artist:(Simon AND Garfunkel)");
    expect(nameClause("!!!")).toContain("\\!\\!\\!");
  });
  it("tolera erro de digitação", () => {
    expect(fuzzyClause("Raul Seixa")).toContain("Raul~1 AND Seixa~1");
  });
});
