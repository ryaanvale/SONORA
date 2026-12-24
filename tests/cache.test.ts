import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Http = typeof import("@/lib/catalog/http");
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers });
let http: Http;

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"]) vi.stubEnv(k, "");
  vi.stubEnv("MUSICBRAINZ_INTERVAL_MS", "1000");
  http = await import("@/lib/catalog/http");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("cache", () => {
  it("lê uma vez só quando vários pedem ao mesmo tempo", async () => {
    const load = vi.fn(async () => 7);
    expect(await Promise.all([1, 2, 3].map(() => http.cached("k", 60, load)))).toEqual([7, 7, 7]);
    await http.cached("k", 60, load);
    expect(load).toHaveBeenCalledTimes(1);
  });
  it("não guarda falhas", async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error("x")).mockResolvedValue(1);
    await expect(http.cached("k", 60, load)).rejects.toThrow("x");
    expect(await http.cached("k", 60, load)).toBe(1);
  });
  it("aceita prazo conforme o valor, e zero não guarda", async () => {
    const load = vi.fn(async () => [] as number[]);
    await http.cached("k", (v) => (v.length ? 60 : 0), load);
    await http.cached("k", (v) => (v.length ? 60 : 0), load);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it("devolve o dado vencido só quando autorizado, e nunca no lugar de um 404", async () => {
    await http.cached("k", 1, async () => "antigo");
    vi.advanceTimersByTime(2000);
    const fail = async () => { throw new Error("fora do ar"); };
    await expect(http.cached("k", 1, fail)).rejects.toThrow("fora do ar");
    await expect(http.cached("k", 1, async () => { throw new http.NotFound("404"); }, { stale: true })).rejects.toBeInstanceOf(http.NotFound);
    expect(await http.cached("k", 1, fail, { stale: true })).toBe("antigo");
  });
});

describe("fila do MusicBrainz", () => {
  it("insiste quando o serviço está ocupado e respeita Retry-After", async () => {
    const at: number[] = [];
    const start = Date.now();
    const replies = [json({}, 503, { "retry-after": "3" }), json({}, 503, { "retry-after": "1" }), json({ ok: true })];
    vi.stubGlobal("fetch", vi.fn(async () => { at.push(Date.now() - start); return replies.shift()!; }));
    const r = http.musicbrainz("artist", { query: "x" });
    await vi.runAllTimersAsync();
    expect(await r).toEqual({ ok: true });
    expect(at[1]).toBeGreaterThanOrEqual(3000);
    expect(at[2] - at[1]).toBeGreaterThanOrEqual(1000);
  });
  it("não repete 404 nem 400", async () => {
    const f = vi.fn(async () => json({}, 404));
    vi.stubGlobal("fetch", f);
    await expect(http.musicbrainz("artist/x", {})).rejects.toBeInstanceOf(http.NotFound);
    expect(f).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5000);
    vi.stubGlobal("fetch", async () => json({}, 400));
    await expect(http.musicbrainz("artist", {})).rejects.toMatchObject({ code: "busca_invalida" });
  });
  it("depois de uma falha definitiva responde na hora, e volta a tentar em seguida", async () => {
    const f = vi.fn(async () => json({}, 500));
    vi.stubGlobal("fetch", f);
    const first = expect(http.musicbrainz("artist", { query: 1 })).rejects.toMatchObject({ code: "catalogo_fora" });
    await vi.advanceTimersByTimeAsync(3000);
    await first;
    expect(f).toHaveBeenCalledTimes(2);
    await expect(http.musicbrainz("artist", { query: 2 })).rejects.toMatchObject({ code: "catalogo_fora" });
    expect(f).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(16000);
    vi.stubGlobal("fetch", async () => json({ ok: 1 }));
    expect(await http.musicbrainz("artist", { query: 3 })).toEqual({ ok: 1 });
  });
  it("não repete depois de um tempo esgotado", async () => {
    const f = vi.fn(() => new Promise<Response>((_, no) => setTimeout(() => no(new DOMException("tempo", "TimeoutError")), 8000)));
    vi.stubGlobal("fetch", f);
    const r = expect(http.musicbrainz("artist", { query: 1 })).rejects.toMatchObject({ code: "catalogo_fora" });
    await vi.advanceTimersByTimeAsync(9000);
    await r;
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("quem desiste da fila não aumenta a espera dos próximos", async () => {
    vi.stubGlobal("fetch", async () => json({}));
    const all = Promise.allSettled(Array.from({ length: 60 }, (_, i) => http.musicbrainz("artist", { query: i })));
    await vi.advanceTimersByTimeAsync(14000);
    const states = (await all).map((x) => x.status);
    expect(states.filter((x) => x === "fulfilled")).toHaveLength(13);
    const next = http.musicbrainz("artist", { query: "depois" });
    await vi.advanceTimersByTimeAsync(1);
    expect(await next).toEqual({});
  });
});
