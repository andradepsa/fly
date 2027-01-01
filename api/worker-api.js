// Dragonfly Identifier API (Paulo, 2027-01-01). One base URL that works for
// every endpoint, for people and for AIs, no login, no key, free.
// Base: https://dragonfly-api-andradepsageral.andradepsageral.workers.dev
// Registry tables dg_codes/dg_code_rate live in the existing D1 bound as DB.
const BASE = "https://dragonfly-api-andradepsageral.andradepsageral.workers.dev";
const MAP_URL = "https://raw.githubusercontent.com/andradepsa/dragonfly/main/resolve-map.json";
let MAP = null, MAP_AT = 0;
const DISCIPLINES = [
  ["Mathematics","mathematics"],["Portuguese","portuguese"],["English","english"],
  ["Chemistry","chemistry"],["Physics","physics"],["History","history"],
  ["Geography","geography"],["Biology","biology"],["Philosophy","philosophy"],
  ["Sociology","sociology"],["Literature","literature"],
  ["General Knowledge","general-knowledge"],["Computer Science","computer-science"],
  ["Game","game"]].map(([name,slug])=>({name,slug,
    journal:"Dragonfly "+name,
    url:"https://andradepsa.github.io/dragonfly-"+slug+"/"}));
function disciplineStats(map){
  const counts={}; let total=0;
  if(map) for(const hit of Object.values(map)){ total++;
    const d=String(hit.discipline||"").trim(); if(d) counts[d]=(counts[d]||0)+1; }
  const known=new Set(DISCIPLINES.map(d=>d.name));
  const disciplines=DISCIPLINES.map(d=>({...d,papers:counts[d.name]||0,
    api:BASE+"/api/disciplines/"+d.slug}));
  const other=Object.entries(counts).filter(([n])=>!known.has(n))
    .map(([name,papers])=>({name,papers}));
  return {total_papers:total,disciplines_count:disciplines.length,disciplines,
    ...(other.length?{other_disciplines_in_map:other}:{})};
}
function cors() {
  return { "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,HEAD,OPTIONS",
    "access-control-allow-headers": "content-type,accept" };
}
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status,
    headers: { "content-type": "application/json; charset=utf-8", ...cors() } });
}
function bareCode(s) {
  return String(s || "").trim().replace(/^(dragonfly|dra|gon|fly)[-_.~]/i, "");
}
async function ensureSchema(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS dg_codes(
      code TEXT PRIMARY KEY, url TEXT UNIQUE NOT NULL, title TEXT,
      created_at INTEGER NOT NULL)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS dg_code_rate(
      visitor TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL,
      PRIMARY KEY(visitor,day))`),
  ]);
}
async function staticMap() {
  if (MAP && Date.now() - MAP_AT < 3600e3) return MAP;
  try {
    const r = await fetch(MAP_URL, { cf: { cacheTtl: 3600, cacheEverything: true } });
    if (r.ok) { MAP = await r.json(); MAP_AT = Date.now(); }
  } catch { /* live registry still works */ }
  return MAP;
}
async function liveCode(env, code) {
  if (!env.DB || !/^[A-Za-z0-9]{12}$/.test(code)) return null;
  try {
    await ensureSchema(env.DB);
    return await env.DB.prepare("SELECT code,url,title FROM dg_codes WHERE code=?")
      .bind(code).first();
  } catch { return null; }
}
function privateHost(host) {
  const h = String(host || "").toLowerCase().replace(/\.$/, "");
  if (!h || h === "localhost" || /\.(local|internal|home|lan|invalid|test|example)$/.test(h)
      || !h.includes(".")) return true;
  const v4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [+v4[1], +v4[2]];
    return a === 0 || a === 10 || a === 127 || a >= 224
      || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 0 || b === 88 || b === 168))
      || (a === 198 && (b === 18 || b === 19 || b === 51))
      || (a === 203 && b === 0) || v4.slice(1).some((x) => +x > 255);
  }
  if (h.includes(":")) {
    const first = h.replace(/^\[|\]$/g, "").split(":")[0];
    const n = first === "" ? 0 : parseInt(first, 16);
    return !(n >= 0x2000 && n <= 0x3fff);
  }
  return false;
}
function normalizeUrl(raw) {
  let u;
  try { u = new URL(String(raw || "").trim()); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password) return null;
  if (u.port && u.port !== "443") return null;
  if (privateHost(u.hostname)) return null;
  if (/^\/(r|api|urn)(\/|$)/.test(u.pathname)
      && /(d-fly\.pages\.dev|dgfly\.pages\.dev|workers\.dev)$/.test(u.hostname))
    return null;
  u.hash = ""; u.port = "";
  return u.toString();
}
async function hash(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function mintSuffix() {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let s = ""; const b = new Uint8Array(24);
  while (s.length < 12) {
    crypto.getRandomValues(b);
    for (const x of b) if (x < 248 && s.length < 12) s += A[x % 62];
  }
  return s;
}
const DOCS = {
  name: "Dragonfly Identifier API", version: "1.0", base_url: BASE,
  auth: "none: no login, no API key, free",
  code_format: "Dragonfly-<12 alphanumeric characters>",
  endpoints: [
    { method: "GET", path: "/api/docs", purpose: "this documentation (HTML, or JSON with ?format=json)" },
    { method: "GET", path: "/api/openapi.json", purpose: "OpenAPI 3 description" },
    { method: "GET", path: "/api/health", purpose: "check the API is up" },
    { method: "POST", path: "/api/register", purpose: "register one exact https URL, receive its code; same URL always returns the same code",
      request: { content_type: "application/json", body: { url: "https://example.org/paper" } },
      responses: { "201": { code: "Dragonfly-<12>", url: "...", title: "...|null", existing: false, resolver: BASE + "/r/Dragonfly-<12>" },
        "200": "same shape with existing:true when the URL already has a code",
        "400": { error: "only a public https URL without credentials can be registered" },
        "429": { error: "daily registration limit reached, try again tomorrow" } } },
    { method: "GET", path: "/api/resolve/Dragonfly-<12>", purpose: "code -> title, discipline and URL as JSON",
      responses: { "200": { code: "Dragonfly-<12>", title: "...", discipline: "...", url: "https://...", resolver: BASE + "/r/Dragonfly-<12>" },
        "400": { error: "invalid code" }, "404": { error: "code not found", code: "Dragonfly-<12>" } } },
    { method: "GET", path: "/r/Dragonfly-<12>", purpose: "redirect (302) to the registered URL" },
    { method: "GET", path: "/api/search/Dragonfly-<12>", purpose: "whether registered, plus exact web searches for the code" },
    { method: "GET", path: "/api/register/export", purpose: "public registry export (registered URLs, up to 10000)" },
    { method: "GET", path: "/api/disciplines", purpose: "all 14 Dragonfly disciplines with paper counts, journal and site URL" },
    { method: "GET", path: "/api/disciplines/<slug>", purpose: "one discipline (e.g. biology, computer-science) with count and sample papers; ?limit=1..100" },
    { method: "GET", path: "/api/stats", purpose: "total papers, all 14 disciplines with counts, and URLs registered through this API" },
  ],
  limits: "max 20 new registrations/day per visitor and 500/day in total; resolving is unlimited",
  errors: "every error is JSON {error: string} with HTTP 400, 404, 405, 429 or 503",
  example_register: `curl -X POST ${BASE}/api/register -H 'content-type: application/json' -d '{"url":"https://www.matematico10.com.br/"}'`,
  example_resolve: `curl ${BASE}/api/resolve/Dragonfly-r58dOYbowBYY`,
};
function docsHtml() {
  const rows = DOCS.endpoints.map((e) =>
    `<tr><td><code>${e.method}</code></td><td><code>${e.path}</code></td><td>${e.purpose}</td></tr>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dragonfly Identifier API - documentation</title></head>
<body style="font-family:system-ui,sans-serif;max-width:860px;margin:auto;padding:24px;line-height:1.6">
<h1>🪰 Dragonfly Identifier API</h1>
<p>Complete documentation for people and AIs. No login, no API key, free.</p>
<p><strong>Base URL (use this exact address for every endpoint):</strong><br><code>${BASE}</code></p>
<h2>Step by step</h2>
<ol>
<li><strong>Check it is up:</strong> <code>GET ${BASE}/api/health</code> returns <code>{"ok":true,...}</code>.</li>
<li><strong>Register a URL and get its code:</strong>
<pre>curl -X POST ${BASE}/api/register \\
  -H 'content-type: application/json' \\
  -d '{"url":"https://www.matematico10.com.br/"}'</pre>
Answer (201 new, 200 if it already had a code - the same URL always returns the same code, never a duplicate):
<pre>{"code":"Dragonfly-&lt;12&gt;","url":"https://www.matematico10.com.br/","title":"...","existing":false,"resolver":"${BASE}/r/Dragonfly-&lt;12&gt;"}</pre>
Only a public <code>https</code> URL without credentials can be registered. Limit: 20 new registrations/day per visitor, 500/day in total (HTTP 429).</li>
<li><strong>Resolve a code to its URL:</strong>
<pre>curl ${BASE}/api/resolve/Dragonfly-r58dOYbowBYY</pre>
Answer: <code>{"code":...,"title":...,"discipline":...,"url":...,"resolver":...}</code>.
Unknown code: HTTP 404 <code>{"error":"code not found",...}</code>. Malformed code: HTTP 400.</li>
<li><strong>Open the URL directly:</strong> <code>GET ${BASE}/r/Dragonfly-&lt;12&gt;</code> redirects (302) to it.
Real example: <a href="${BASE}/api/resolve/Dragonfly-r58dOYbowBYY">GET /api/resolve/Dragonfly-r58dOYbowBYY</a> ·
<a href="${BASE}/r/Dragonfly-r58dOYbowBYY">/r/Dragonfly-r58dOYbowBYY</a></li>
<li><strong>Find where a code was placed on the web:</strong> <code>GET ${BASE}/api/search/Dragonfly-&lt;12&gt;</code>
returns whether it is registered plus exact Google/Bing/DuckDuckGo searches.</li>
<li><strong>All 14 disciplines with paper counts:</strong> <code>GET ${BASE}/api/disciplines</code>;
one discipline with sample papers: <code>GET ${BASE}/api/disciplines/biology?limit=10</code>
(slugs: mathematics, portuguese, english, chemistry, physics, history, geography, biology,
philosophy, sociology, literature, general-knowledge, computer-science, game).</li>
<li><strong>Machine-readable docs:</strong> <a href="${BASE}/api/docs?format=json">/api/docs?format=json</a> and
<a href="${BASE}/api/openapi.json">/api/openapi.json</a>. Public registry export:
<a href="${BASE}/api/register/export">/api/register/export</a>.</li>
</ol>
<h2>All endpoints</h2>
<table border="1" cellspacing="0" cellpadding="6"><tr><th>Method</th><th>Path</th><th>What it does</th></tr>${rows}</table>
<h2>Errors</h2>
<p>Every error is JSON <code>{"error":"..."}</code>: 400 invalid code/URL/JSON, 404 code not found,
405 wrong method, 429 daily registration limit, 503 registry unavailable (retry later).</p>
<p>Code format: <code>Dragonfly-&lt;12 alphanumeric characters&gt;</code>. CORS is open (<code>*</code>),
so browser code can call the API directly.</p>
</body></html>`;
}
function openapi() {
  const p = (summary, responses, requestBody) => ({ summary, responses, ...(requestBody ? { requestBody } : {}) });
  const err = { description: "JSON error", content: { "application/json": { schema: {
    type: "object", properties: { error: { type: "string" } } } } } };
  const ok = (d) => ({ description: d, content: { "application/json": { schema: { type: "object" } } } });
  return { openapi: "3.0.3", info: { title: DOCS.name, version: DOCS.version,
      description: "Register a URL, get a permanent Dragonfly-<12> code; resolve the code back to the URL. No login, no key." },
    servers: [{ url: BASE }],
    paths: {
      "/api/health": { get: p("Health check", { 200: ok("ok") }) },
      "/api/register": { post: p("Register one exact https URL; same URL returns same code",
        { 201: ok("new code"), 200: ok("existing code"), 400: err, 429: err, 503: err },
        { required: true, content: { "application/json": { schema: { type: "object",
          required: ["url"], properties: { url: { type: "string", format: "uri",
            example: "https://www.matematico10.com.br/" } } } } } }) },
      "/api/resolve/{code}": { get: p("Resolve Dragonfly-<12> to title/discipline/url",
        { 200: ok("resolved"), 400: err, 404: err }) },
      "/r/{code}": { get: p("Redirect to the registered URL", { 302: { description: "redirect" }, 404: err }) },
      "/api/search/{code}": { get: p("Registered? plus exact web searches", { 200: ok("searches"), 400: err }) },
      "/api/register/export": { get: p("Public registry export", { 200: ok("export"), 503: err }) },
      "/api/disciplines": { get: p("All 14 disciplines with paper counts", { 200: ok("disciplines") }) },
      "/api/disciplines/{slug}": { get: p("One discipline with count and sample papers", { 200: ok("discipline"), 404: err }) },
      "/api/stats": { get: p("Total papers, disciplines with counts, registered count", { 200: ok("stats") }) },
      "/api/docs": { get: p("Documentation", { 200: ok("docs") }) },
    } };
}
async function serveRegister(request, env) {
  if (!env.DB) return json({ error: "registry database not bound" }, 503);
  await ensureSchema(env.DB);
  let data;
  try { data = await request.json(); } catch { return json({ error: "invalid JSON" }, 400); }
  if (data.website) return json({ error: "invalid registration" }, 400);
  const url = normalizeUrl(data.url);
  if (!url) return json({ error: "only a public https URL without credentials can be registered" }, 400);
  const reply = (row, existing, status) => json({ code: "Dragonfly-" + row.code,
    url: row.url, title: row.title || null, existing,
    resolver: BASE + "/r/Dragonfly-" + row.code }, status);
  const map = await staticMap();
  if (map) for (const hit of Object.values(map))
    if (hit.url === url) return reply({ code: hit.code, url, title: hit.title }, true, 200);
  const found = await env.DB.prepare("SELECT code,url,title FROM dg_codes WHERE url=?")
    .bind(url).first();
  if (found) return reply(found, true, 200);
  const day = new Date().toISOString().slice(0, 10);
  const visitor = await hash(`${day}|dragonfly-api|${request.headers.get("cf-connecting-ip") || ""}|${request.headers.get("user-agent") || ""}`);
  await env.DB.prepare(`INSERT INTO dg_code_rate (visitor,day,n) VALUES (?,?,1)
    ON CONFLICT(visitor,day) DO UPDATE SET n=n+1`).bind(visitor, day).run();
  const mine = await env.DB.prepare("SELECT n FROM dg_code_rate WHERE visitor=? AND day=?")
    .bind(visitor, day).first();
  const total = await env.DB.prepare("SELECT COALESCE(SUM(n),0) AS n FROM dg_code_rate WHERE day=?")
    .bind(day).first();
  if ((mine && mine.n > 20) || (total && total.n > 500))
    return json({ error: "daily registration limit reached, try again tomorrow" }, 429);
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = mintSuffix();
    if (map && map[code]) continue;
    try {
      await env.DB.prepare("INSERT INTO dg_codes (code,url,title,created_at) VALUES (?,?,?,?)")
        .bind(code, url, "", Date.now()).run();
      return reply({ code, url, title: "" }, false, 201);
    } catch {
      const raced = await env.DB.prepare("SELECT code,url,title FROM dg_codes WHERE url=?")
        .bind(url).first();
      if (raced) return reply(raced, true, 200);
    }
  }
  return json({ error: "could not mint a free code, try again" }, 503);
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (request.method === "OPTIONS") return new Response(null, { headers: cors() });
    try {
      if (path === "/" || path === "/api" || path === "/api/docs") {
        if (request.method !== "GET" && request.method !== "HEAD")
          return json({ error: "method not allowed" }, 405);
        if (url.searchParams.get("format") === "json"
            || (request.headers.get("accept") || "").includes("application/json")
               && path !== "/")
          return json(DOCS);
        return new Response(docsHtml(), { headers: {
          "content-type": "text/html; charset=utf-8", ...cors() } });
      }
      if (path === "/api/openapi.json") return json(openapi());
      if (path === "/api/health") return json({ ok: true, api: DOCS.name,
        version: DOCS.version, base_url: BASE, docs: BASE + "/api/docs" });
      if (path === "/api/register") {
        if (request.method !== "POST") return json({ error: "method not allowed: use POST with JSON {\"url\":\"https://...\"}" }, 405);
        return await serveRegister(request, env);
      }
      if (path === "/api/register/export") {
        if (!env.DB) return json({ error: "registry database not bound" }, 503);
        await ensureSchema(env.DB);
        const rows = (await env.DB.prepare(
          "SELECT code,url,title,created_at FROM dg_codes ORDER BY created_at,code LIMIT 10000").all()).results;
        return json({ count: rows.length, codes: rows.map((r) => ({
          code: "Dragonfly-" + r.code, url: r.url, title: r.title || null,
          created_at: new Date(r.created_at).toISOString() })) });
      }
      if (path === "/api/disciplines" || path.startsWith("/api/disciplines/")) {
        if (request.method !== "GET" && request.method !== "HEAD")
          return json({ error: "method not allowed" }, 405);
        const map = await staticMap();
        const stats = disciplineStats(map);
        if (path === "/api/disciplines") return json({ ...stats, base_url: BASE });
        const slug = decodeURIComponent(path.slice("/api/disciplines/".length)).toLowerCase();
        const d = stats.disciplines.find((x) => x.slug === slug || x.name.toLowerCase() === slug);
        if (!d) return json({ error: "discipline not found",
          disciplines: DISCIPLINES.map((x) => x.slug) }, 404);
        const limit = Math.min(100, Math.max(1,
          parseInt(url.searchParams.get("limit") || "10", 10) || 10));
        const papers = [];
        if (map) for (const [code, hit] of Object.entries(map)) {
          if (hit.discipline !== d.name) continue;
          papers.push({ code: "Dragonfly-" + (hit.code || code), title: hit.title,
            discipline: hit.discipline, url: hit.url,
            resolver: BASE + "/r/Dragonfly-" + (hit.code || code) });
          if (papers.length >= limit) break;
        }
        return json({ ...d, papers_sample: papers, base_url: BASE });
      }
      if (path === "/api/stats") {
        let registered = null;
        if (env.DB) { await ensureSchema(env.DB);
          const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM dg_codes").first();
          registered = r ? r.n : null; }
        const map = await staticMap();
        return json({ ...disciplineStats(map), registered_urls: registered, base_url: BASE });
      }
      const mResolve = path.match(/^\/api\/resolve\/(.+)$/);
      const mSearch = path.match(/^\/api\/search\/(.+)$/);
      const mR = path.match(/^\/r\/(.+)$/);
      if (mResolve || mSearch || mR) {
        if (request.method !== "GET" && request.method !== "HEAD")
          return json({ error: "method not allowed" }, 405);
        const code = bareCode(decodeURIComponent((mResolve || mSearch || mR)[1]));
        if (!/^[A-Za-z0-9]{10}([A-Za-z0-9]{2})?$/.test(code))
          return json({ error: "invalid code" }, 400);
        const map = await staticMap();
        const hit = map && map[code];
        const live = hit ? null : await liveCode(env, code);
        if (mR) {
          if (hit) return Response.redirect(hit.url, 302);
          if (live) return Response.redirect(live.url, 302);
          return json({ error: "code not found", code: "Dragonfly-" + code }, 404);
        }
        if (mSearch) {
          const full = "Dragonfly-" + code;
          const q = encodeURIComponent('"' + full + '"');
          return json({ code: full, registered: !!(hit || live),
            article: hit ? { title: hit.title, discipline: hit.discipline, url: hit.url }
              : live ? { title: live.title || null, discipline: "Registered URL", url: live.url } : null,
            resolver: BASE + "/r/" + full,
            search: { google: "https://www.google.com/search?q=" + q,
              bing: "https://www.bing.com/search?q=" + q,
              duckduckgo: "https://duckduckgo.com/?q=" + q },
            note: "Exact web search only finds the code after a search engine indexes that page." });
        }
        if (hit) return json({ code: "Dragonfly-" + (hit.code || code),
          title: hit.title, discipline: hit.discipline, url: hit.url,
          resolver: BASE + "/r/Dragonfly-" + (hit.code || code) });
        if (live) return json({ code: "Dragonfly-" + live.code,
          title: live.title || null, discipline: "Registered URL", url: live.url,
          resolver: BASE + "/r/Dragonfly-" + live.code });
        return json({ error: "code not found", code: "Dragonfly-" + code }, 404);
      }
      return json({ error: "not found", docs: BASE + "/api/docs" }, 404);
    } catch (e) {
      return json({ error: "internal error, retry later" }, 503);
    }
  },
};
