// Emulador mínimo do Supabase (Auth + PostgREST + Storage) sobre um Postgres real.
// Serve só para testes: executa cada consulta com o papel e o JWT de quem pediu,
// então as políticas de RLS das migrações são exercitadas de verdade.
import { createHmac, randomUUID } from "node:crypto";
import http from "node:http";
import pg from "pg";

const PORT = Number(process.env.EMU_PORT ?? 54321);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5432/sonora", max: 12 });
for (const oid of [20, 1700]) pg.types.setTypeParser(oid, Number);
for (const oid of [1114, 1184]) pg.types.setTypeParser(oid, (v) => v.replace(" ", "T") + (/[+-]\d\d$/.test(v) ? ":00" : ""));
const SECRET = "segredo-de-teste-com-32-caracteres!!";
const b64 = (x) => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");
const sign = (p) => { const h = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(p)}`; return `${h}.${createHmac("sha256", SECRET).update(h).digest("base64url")}`; };
const verify = (t) => { const [h, p, s] = (t ?? "").split("."); if (!s || createHmac("sha256", SECRET).update(`${h}.${p}`).digest("base64url") !== s) return null; const c = JSON.parse(Buffer.from(p, "base64url")); return c.exp > Date.now() / 1000 ? c : null; };
const refresh = new Map();
const files = new Map();
const id = (s) => `"${s.replace(/"/g, "")}"`;

const userJson = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, user_metadata: u.raw_user_meta_data, app_metadata: {}, identities: [{ id: u.id }], created_at: u.created_at });
function session(u) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const rt = randomUUID();
  refresh.set(rt, u.id);
  return { access_token: sign({ sub: u.id, email: u.email, role: "authenticated", aud: "authenticated", exp, iat: exp - 3600, session_id: randomUUID() }), token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: rt, user: userJson(u) };
}
const one = async (q, a) => (await pool.query(q, a)).rows[0];

async function auth(path, url, req, body, send) {
  if (path === "signup") {
    if (await one("select 1 from auth.users where email=$1", [body.email])) return send(422, { code: 422, error_code: "user_already_exists", msg: "User already registered" });
    return send(200, session(await one("insert into auth.users(email,password,raw_user_meta_data) values($1,$2,$3) returning *", [body.email, body.password, body.data ?? {}])));
  }
  if (path === "token") {
    const type = url.searchParams.get("grant_type");
    const u = type === "password" ? await one("select * from auth.users where email=$1 and password=$2", [body.email, body.password]) : await one("select * from auth.users where id=$1", [refresh.get(body.refresh_token) ?? null]);
    return u ? send(200, session(u)) : send(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
  }
  if (path === ".well-known/jwks.json") return send(200, { keys: [] });
  if (path === "recover") return send(200, {});
  const c = verify(req.headers.authorization?.slice(7));
  if (path === "logout") return send(204);
  if (path === "user") {
    if (!c) return send(401, { msg: "invalid JWT" });
    if (req.method === "PUT" && body.password) await pool.query("update auth.users set password=$2 where id=$1", [c.sub, body.password]);
    return send(200, userJson(await one("select * from auth.users where id=$1", [c.sub])));
  }
  send(404, { msg: path });
}

function filters(params, args) {
  const out = [];
  for (const [k, raw] of params) {
    if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(k)) continue;
    const m = raw.match(/^(eq|neq|gt|gte|lt|lte|in|is)\.(.*)$/s);
    if (!m) throw new Error(`filtro não suportado: ${k}=${raw}`);
    const [, op, v] = m;
    if (op === "in") {
      const list = [...v.slice(1, -1).matchAll(/"((?:[^"\\]|\\.)*)"|([^,]+)/g)].map((x) => x[1] ?? x[2]);
      args.push(list);
      out.push(`${id(k)}::text = any($${args.length}::text[])`);
    } else if (op === "is") out.push(`${id(k)} is ${v === "null" ? "null" : v}`);
    else { args.push(v); out.push(`${id(k)} ${{ eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" }[op]} $${args.length}`); }
  }
  return out.length ? ` where ${out.join(" and ")}` : "";
}

const types = new Map();
async function columnTypes(table) {
  if (!types.has(table)) types.set(table, new Map((await pool.query("select column_name, data_type, udt_name from information_schema.columns where table_schema='public' and table_name=$1", [table])).rows.map((r) => [r.column_name, r])));
  return types.get(table);
}
const encode = (v, t) => (v === null || v === undefined ? null : t?.udt_name === "jsonb" ? JSON.stringify(v) : v);

async function rest(path, url, req, body, send) {
  const key = req.headers.authorization?.slice(7) || req.headers.apikey;
  const claims = key === "sb_secret_teste" ? null : verify(key);
  const role = key === "sb_secret_teste" ? "service_role" : claims ? "authenticated" : "anon";
  const accept = req.headers.accept ?? "";
  const prefer = req.headers.prefer ?? "";
  const db = await pool.connect();
  try {
    await db.query("begin");
    await db.query(`set local role ${role}`);
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims ?? { role })]);
    const args = [];
    const select = (url.searchParams.get("select") ?? "*").split(",").map((c) => (c === "*" ? "*" : id(c.trim()))).join(",");
    let rows = [];
    let count = null;
    if (path.startsWith("rpc/")) {
      const fn = path.slice(4);
      const sig = (await pool.query("select p.proargnames, p.proargtypes::regtype[]::text[] t, p.proretset, p.pronargs from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and proname=$1", [fn])).rows[0];
      const tOf = new Map((sig?.proargnames ?? []).slice(0, sig?.pronargs).map((n, i) => [n, (Array.isArray(sig.t) ? sig.t : Object.values(sig.t))[i]]));
      const a = Object.entries(body ?? {}).map(([k, v]) => { args.push(tOf.get(k) === "jsonb" ? JSON.stringify(v) : v); return `${id(k)} => $${args.length}::${tOf.get(k)}`; });
      const r = await db.query(`select * from public.${id(fn)}(${a.join(",")})`, args);
      await db.query("commit");
      return send(200, sig.proretset ? r.rows : r.rows[0]?.[fn] === "" ? null : r.rows[0]?.[fn]);
    }
    const t = `public.${id(path)}`;
    if (req.method === "GET" || req.method === "HEAD") {
      const w = filters(url.searchParams, args);
      if (prefer.includes("count=exact")) count = Number((await db.query(`select count(*) n from ${t}${w}`, args)).rows[0].n);
      if (req.method === "GET") {
        const order = url.searchParams.get("order")?.split(",").map((o) => { const [c, d] = o.split("."); return `${id(c)} ${d === "desc" ? "desc nulls first" : "asc nulls last"}`; }).join(",");
        const lim = url.searchParams.get("limit"), off = url.searchParams.get("offset");
        rows = (await db.query(`select ${select} from ${t}${w}${order ? ` order by ${order}` : ""}${lim ? ` limit ${Number(lim)}` : ""}${off ? ` offset ${Number(off)}` : ""}`, args)).rows;
      }
    } else {
      const ct = await columnTypes(path);
      const ret = prefer.includes("return=representation") ? ` returning ${select}` : "";
      if (req.method === "POST") {
        const list = Array.isArray(body) ? body : [body];
        const cols = [...new Set(list.flatMap(Object.keys))];
        const vals = list.map((r) => `(${cols.map((c) => { args.push(encode(r[c], ct.get(c))); return `$${args.length}`; }).join(",")})`);
        let sql = `insert into ${t} (${cols.map(id).join(",")}) values ${vals.join(",")}`;
        if (prefer.includes("resolution=merge-duplicates")) sql += ` on conflict (${url.searchParams.get("on_conflict").split(",").map(id).join(",")}) do update set ${cols.map((c) => `${id(c)}=excluded.${id(c)}`).join(",")}`;
        rows = (await db.query(sql + ret, args)).rows;
      } else if (req.method === "PATCH") {
        const set = Object.entries(body).map(([c, v]) => { args.push(encode(v, ct.get(c))); return `${id(c)}=$${args.length}`; });
        rows = (await db.query(`update ${t} set ${set.join(",")}${filters(url.searchParams, args)}${ret}`, args)).rows;
      } else rows = (await db.query(`delete from ${t}${filters(url.searchParams, args)}${ret}`, args)).rows;
    }
    await db.query("commit");
    const head = count === null ? {} : { "content-range": `0-${Math.max(0, rows.length - 1)}/${count}` };
    if (accept.includes("vnd.pgrst.object")) return rows.length === 1 ? send(200, rows[0], head) : send(406, { code: "PGRST116", message: "0 or many rows", details: `The result contains ${rows.length} rows` });
    send(200, rows, head);
  } catch (e) {
    await db.query("rollback").catch(() => {});
    if (e.code !== "23505") console.error("[emu]", role, req.method, path, e.code, e.message);
    send(e.code === "42501" ? 403 : e.code === "23505" ? 409 : 400, { code: e.code ?? "XX", message: e.message });
  } finally {
    db.release();
  }
}

http.createServer((req, res) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", async () => {
    const raw = Buffer.concat(chunks);
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const send = (s, b, h = {}) => { res.writeHead(s, { "content-type": "application/json", "access-control-allow-origin": "*", ...h }); res.end(b === undefined || req.method === "HEAD" ? undefined : JSON.stringify(b)); };
    try {
      const body = raw.length && req.headers["content-type"]?.includes("json") ? JSON.parse(raw) : undefined;
      if (url.pathname.startsWith("/auth/v1/")) return await auth(url.pathname.slice(9), url, req, body, send);
      if (url.pathname.startsWith("/rest/v1/")) return await rest(url.pathname.slice(9), url, req, body, send);
      const s = url.pathname.replace("/storage/v1/object/", "");
      if (s.startsWith("sign/") && req.method === "POST") return send(200, { signedURL: `/object/sign/${s.slice(5)}?token=x` });
      if (s.startsWith("sign/")) { res.writeHead(200, { "content-type": "audio/mpeg" }); return res.end(files.get(s.slice(5))); }
      files.set(s, raw);
      send(200, { Key: s, Id: randomUUID() });
    } catch (e) { console.error("[emu]", e); send(500, { message: e.message }); }
  });
}).listen(PORT, () => console.log(`emulador em ${PORT}`));
