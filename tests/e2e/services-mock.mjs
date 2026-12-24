// Dublês dos serviços externos, no formato documentado por cada API. Os dados são
// fictícios ("Artista Alfa"…): nada daqui faz parte do produto.
import http from "node:http";

const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222", C = "33333333-3333-4333-8333-333333333333", D = "44444444-4444-4444-8444-444444444444";
const artists = [
  { id: A, name: "Artista Alfa", "sort-name": "Alfa, Artista", type: "Person", country: "BR", score: 100, area: { name: "Salvador" }, disambiguation: "cantor de teste", "life-span": { begin: "1945-06-28", end: "1989-08-21", ended: true }, tags: [{ name: "psychedelic rock", count: 6 }, { name: "brazilian rock", count: 5 }, { name: "blues", count: 2 }] },
  { id: B, name: "Artista Beta", "sort-name": "Beta, Artista", type: "Person", country: "BR", score: 95, area: { name: "Niterói" }, "life-span": { begin: "1999", ended: false }, tags: [{ name: "trap", count: 5 }, { name: "hip hop", count: 2 }] },
  { id: C, name: "Grupo Gama", "sort-name": "Gama, Grupo", type: "Group", country: "US", score: 90, area: { name: "Seattle" }, "life-span": { begin: "1987", end: "1994", ended: true }, tags: [{ name: "grunge", count: 9 }] },
  { id: D, name: "Delta Sem Gênero", "sort-name": "Delta", type: "Person", country: "IS", score: 60, "life-span": {}, tags: [] },
];
const calls = { mb: [], ai: [], moderation: 0, audio: [] };
const song = (n) => ({
  titulo: `Canção de teste ${n}`,
  ...Object.fromEntries(["introducao", "verso1", "pre_refrao", "refrao", "verso2", "ponte", "refrao_final", "encerramento"].map((k) => [k, { texto: Array.from({ length: /verso/.test(k) ? 8 : 4 }, (_, i) => `Linha ${i + 1} do trecho ${k}, rodada ${n}`).join("\n"), direcao: `Indicação para ${k}` }])),
});
let songs = 0;

function ai(body) {
  const name = body.text.format.name;
  const text = body.input.map((m) => m.content).join("\n");
  calls.ai.push({ name, model: body.model, text });
  if (name === "dna_musical") {
    const f = JSON.parse(body.input[1].content);
    const alfa = f.nome.includes("Alfa");
    const v = alfa ? [66, 40, 78, 44, 66, 52, 66, 78, 70, 58] : [64, 66, 6, 92, 44, 26, 82, 42, 38, 46];
    const dims = ["energia", "danca", "organico", "graves", "melodia", "harmonia", "palavra", "introspeccao", "experimentacao", "aspereza"];
    return { reconhecido: !f.nome.includes("Gama"), dimensoes: Object.fromEntries(dims.map((d, i) => [d, v[i]])), bpm: alfa ? { min: 90, tipico: 118, max: 140 } : { min: 125, tipico: 142, max: 150 }, generos: alfa ? [{ nome: "Rock psicodélico", peso: 60 }, { nome: "Rock brasileiro", peso: 40 }] : [{ nome: "Trap", peso: 100 }], tracos: Object.fromEntries(["ritmo", "instrumentos", "atmosfera", "composicao", "tematicas", "melodia", "culturais"].map((t) => [t, [1, 2, 3, 4].map((i) => `${t} ${alfa ? "alfa" : "beta"} ${i}`)])), contexto: `Contexto de ${f.nome} para teste.` };
  }
  if (name === "identidade_hibrida") return { identidade: "Trap psicodélico de estrada", bpm: 131, tonalidade: "Lá menor dórico", atmosfera: "Noite aberta e grave.", instrumentacao: ["Guitarra com fuzz em loop", "808 afinado no riff", "Viola em arpejos"], ritmo: "Tercinas sobre bateria viva.", arranjo: "Começa seco e abre no refrão.", narrativa: "Alguém volta para casa diferente.", gancho: "A estrada responde", imagens: ["farol", "asfalto"], versificacao: "Versos de oito sílabas", evitar: ["coração partido"] };
  if (name === "letra") return song(++songs);
  if (name === "trecho") return { texto: "Trecho novo linha um\nTrecho novo linha dois", direcao: "Só voz e baixo" };
  if (name === "refroes") return { opcoes: [1, 2, 3].map((i) => ({ texto: `Refrão opção ${i}\nSegunda linha ${i}`, direcao: "Abre tudo", abordagem: `Abordagem ${i}` })) };
  if (name === "estilos_em_ingles") { const f = JSON.parse(body.input[1].content); return { estilos: ["psychedelic trap", "fuzz guitar", "808 bass"], trechos: f.trechos.map((_, i) => [`english tag ${i}`]) }; }
  if (name === "titulos") return { titulos: ["Título um", "Título dois", "Título três"] };
}

http.createServer((req, res) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    const url = new URL(req.url, "http://x");
    const p = url.pathname, q = url.searchParams;
    const send = (b, s = 200) => { res.writeHead(s, { "content-type": "application/json" }); res.end(JSON.stringify(b)); };
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks)) : null;
    if (p === "/__calls") return send(calls);
    if (p.startsWith("/mb/")) {
      calls.mb.push({ at: Date.now(), url: req.url, ua: req.headers["user-agent"] });
      if (p === "/mb/artist") {
        const query = q.get("query") ?? "";
        const name = query.match(/^\(artist:"([^"]+)"/)?.[1]?.toLowerCase();
        const tag = query.match(/tag:"([^"]+)"/)?.[1];
        const typo = query.match(/\(artist:\((.+?)\)/)?.[1]?.match(/[^\s(]+(?=~)/g);
        const hit = artists.filter((a) => (typo ? typo.every((t) => a.name.toLowerCase().includes(t.toLowerCase().slice(0, -1))) : name ? a.name.toLowerCase().includes(name) : !tag || a.tags.some((t) => t.name === tag)));
        return send({ count: hit.length, offset: 0, artists: hit });
      }
      if (p === "/mb/release-group") return send({ "release-groups": [{ id: "aaaaaaaa-0000-4000-8000-000000000001", title: "Disco de Teste", "primary-type": "Album", "secondary-types": [], "first-release-date": "1974-01-01" }, { id: "aaaaaaaa-0000-4000-8000-000000000002", title: "Compacto", "primary-type": "Single", "secondary-types": [], "first-release-date": "1973" }] });
      const a = artists.find((x) => p.endsWith(x.id));
      return a ? send({ ...a, genres: a.tags, relations: [{ type: "wikidata", "target-type": "url", url: { resource: `https://www.wikidata.org/wiki/Q${a.id[0]}` } }, { type: "official homepage", url: { resource: "https://example.com" } }, ...(a.id === A ? [{ type: "member of band", direction: "forward", artist: { id: C, name: "Grupo Gama" } }] : [])] }) : send({ error: "Not Found" }, 404);
    }
    if (p === "/labs/similar-artists/json") return send(artists.filter((a) => a.id !== q.get("artist_mbids") && a.id !== D).map((a, i) => ({ artist_mbid: a.id, name: a.name, comment: "", type: a.type, gender: null, score: 300 - i * 50, reference_mbid: q.get("artist_mbids") })));
    if (p.includes("/popularity/")) return send([{ recording_mbid: "bbbbbbbb-0000-4000-8000-000000000001", recording_name: "Faixa de Teste", release_name: "Disco de Teste", length: 215000, total_listen_count: 4321 }]);
    if (p.includes("/stats/sitewide")) return send({ payload: { artists: artists.slice(0, 3).map((a, i) => ({ artist_mbid: a.id, artist_name: a.name, listen_count: 9000 - i * 1000 })) } });
    if (p === "/sparql") return send({ results: { bindings: [] } });
    if (p === "/w/api.php" && q.get("action") === "wbgetentities") {
      const ids = q.get("ids").split("|");
      return send({ entities: Object.fromEntries(ids.map((i) => [i, q.get("props") === "labels" ? { labels: { pt: { value: i === "Q900" ? "guitarra" : "Influência de Teste" } } } : { sitelinks: { ptwiki: { title: "Teste" } }, claims: { P1303: [{ mainsnak: { datavalue: { value: { id: "Q900" } } } }], P737: [{ mainsnak: { datavalue: { value: { id: "Q901" } } } }], P2031: [{ mainsnak: { datavalue: { value: { time: "+1963-00-00T00:00:00Z" } } } }] } }])) });
    }
    if (p === "/w/api.php") return send({ query: { pages: [{ extract: "Biografia fictícia usada nos testes.\nSegundo parágrafo." }] } });
    if (p === "/v1/moderations") { calls.moderation++; return send({ id: "m", model: "omni", results: [{ flagged: false, categories: { "illicit/violent": JSON.stringify(body.input).includes("PROIBIDO") }, category_scores: {} }] }); }
    if (p === "/v1/responses") {
      const out = ai(body);
      return setTimeout(() => send({ id: "r", object: "response", status: "completed", model: body.model, output: [{ type: "message", id: "m", role: "assistant", status: "completed", content: [{ type: "output_text", text: JSON.stringify(out), annotations: [] }] }] }), 250);
    }
    if (p === "/v1/music") { calls.audio.push(body); res.writeHead(200, { "content-type": "audio/mpeg" }); return setTimeout(() => res.end(Buffer.from("ID3teste")), 800); }
    send({ error: p }, 404);
  });
}).listen(Number(process.env.MOCK_PORT ?? 54400), () => console.log("dublês prontos"));
