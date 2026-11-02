var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// .wrangler/tmp/bundle-Mm3f02/strip-cf-connecting-ip-header.js
function stripCfConnectingIPHeader(input, init) {
  const request = new Request(input, init);
  request.headers.delete("CF-Connecting-IP");
  return request;
}
__name(stripCfConnectingIPHeader, "stripCfConnectingIPHeader");
globalThis.fetch = new Proxy(globalThis.fetch, {
  apply(target, thisArg, argArray) {
    return Reflect.apply(target, thisArg, [
      stripCfConnectingIPHeader.apply(null, argArray)
    ]);
  }
});

// .wrangler/tmp/pages-IovJKL/functionsWorker-0.5652684099472463.mjs
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
function stripCfConnectingIPHeader2(input, init) {
  const request = new Request(input, init);
  request.headers.delete("CF-Connecting-IP");
  return request;
}
__name(stripCfConnectingIPHeader2, "stripCfConnectingIPHeader");
__name2(stripCfConnectingIPHeader2, "stripCfConnectingIPHeader");
globalThis.fetch = new Proxy(globalThis.fetch, {
  apply(target, thisArg, argArray) {
    return Reflect.apply(target, thisArg, [
      stripCfConnectingIPHeader2.apply(null, argArray)
    ]);
  }
});
var COOKIE = "hp10_admin";
var DAYS = 7;
var enc = new TextEncoder();
var passwordOk = /* @__PURE__ */ __name2((env) => typeof env.ADMIN_PASSWORD === "string" && env.ADMIN_PASSWORD.length >= 16, "passwordOk");
async function hmac(env, msg) {
  const key = await crypto.subtle.importKey("raw", enc.encode("hp10-session|" + env.ADMIN_PASSWORD), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
  return [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(hmac, "hmac");
__name2(hmac, "hmac");
async function samePassword(given, env) {
  if (!passwordOk(env))
    return false;
  const [a, b] = await Promise.all([given, env.ADMIN_PASSWORD].map(async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))));
  let diff = 0;
  for (let i = 0; i < a.length; i++)
    diff |= a[i] ^ b[i];
  return diff === 0;
}
__name(samePassword, "samePassword");
__name2(samePassword, "samePassword");
async function sessionCookie(env) {
  const exp = Math.floor(Date.now() / 1e3) + DAYS * 86400;
  const value = `${exp}.${await hmac(env, "admin|" + exp)}`;
  return `${COOKIE}=${value}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Strict`;
}
__name(sessionCookie, "sessionCookie");
__name2(sessionCookie, "sessionCookie");
var clearCookie = `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
async function signedIn(request, env) {
  if (!passwordOk(env))
    return false;
  const raw = (request.headers.get("Cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9]+)\\.([0-9a-f]{64})`));
  if (!raw)
    return false;
  const exp = Number(raw[1]);
  if (!(exp > Date.now() / 1e3))
    return false;
  const want = await hmac(env, "admin|" + exp);
  let diff = 0;
  for (let i = 0; i < 64; i++)
    diff |= want.charCodeAt(i) ^ raw[2].charCodeAt(i);
  return diff === 0;
}
__name(signedIn, "signedIn");
__name2(signedIn, "signedIn");
function loginPage(message = "") {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Admin login | HomePros10</title>
<style>body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#F4F5F2;color:#14212B;display:grid;place-items:center;min-height:100vh;padding:16px;box-sizing:border-box}
form{background:#fff;border:1px solid #D8DDD9;border-radius:16px;padding:24px;width:100%;max-width:360px;box-sizing:border-box}
h1{margin:0 0 4px;font-size:24px}.ten{background:#FFC400;padding:0 4px;border-radius:4px}p{color:#56646C;margin:0 0 16px}
label{display:block;font-weight:600;margin-bottom:6px}input{width:100%;box-sizing:border-box;font:inherit;padding:12px;border:1px solid #D8DDD9;border-radius:10px;min-height:44px}
button{margin-top:14px;width:100%;font:inherit;font-weight:700;background:#FFC400;border:2px solid #14212B;border-radius:12px;padding:12px;min-height:44px;cursor:pointer}
.err{color:#8A3B0C;font-weight:600}@media (prefers-color-scheme:dark){body{background:#0D1418;color:#EAF0F1}form{background:#152026;border-color:#2A3A43}p{color:#9DADB4}input{background:#0D1418;color:#EAF0F1;border-color:#2A3A43}.err{color:#F2A877}}</style></head>
<body><form method="post" action="/api/admin/login"><h1>HomePros<span class="ten">10</span> admin</h1><p>Enter the admin password.</p>
${message ? `<p class="err" role="alert">${message}</p>` : ""}<label for="pw">Password</label><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus><button type="submit">Log in</button></form></body></html>`,
    { status: 401, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}
__name(loginPage, "loginPage");
__name2(loginPage, "loginPage");
var onRequestPost = /* @__PURE__ */ __name2(async ({ request, env }) => {
  if (!passwordOk(env))
    return loginPage("Admin is locked: set ADMIN_PASSWORD (16+ characters) in Cloudflare Pages settings, then redeploy.");
  const form = await request.formData().catch(() => null);
  const pw = String(form?.get("password") || "");
  if (!await samePassword(pw, env)) {
    await new Promise((r) => setTimeout(r, 1500));
    return loginPage("Wrong password.");
  }
  return new Response(null, { status: 303, headers: { Location: "/admin/", "Set-Cookie": await sessionCookie(env), "Cache-Control": "no-store" } });
}, "onRequestPost");
var onRequestGet = /* @__PURE__ */ __name2(() => new Response(null, { status: 303, headers: { Location: "/admin/" } }), "onRequestGet");
var json = /* @__PURE__ */ __name2((data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }), "json");
function gh(env) {
  const repo = env.GITHUB_REPO || "ironman1pro/housepros10";
  if (!env.GITHUB_TOKEN)
    throw new Error("GITHUB_TOKEN is not set in Cloudflare Pages settings.");
  const call = /* @__PURE__ */ __name2(async (path, init = {}) => {
    const r = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "homepros10-admin",
        ...init.body ? { "Content-Type": "application/json" } : {}
      }
    });
    if (!r.ok)
      throw new Error(`GitHub said ${r.status}: ${(await r.text()).slice(0, 300)}`);
    return r.status === 204 ? null : r.json();
  }, "call");
  let branch = null;
  const defaultBranch = /* @__PURE__ */ __name2(async () => branch ??= (await call("")).default_branch, "defaultBranch");
  return { call, defaultBranch };
}
__name(gh, "gh");
__name2(gh, "gh");
var fail = /* @__PURE__ */ __name2((e) => json({ error: e instanceof Error ? e.message : String(e) }, 500), "fail");
async function editJsonFile(env, path, change, message) {
  const g = gh(env), ref = await g.defaultBranch();
  const dec = /* @__PURE__ */ __name2((b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, "")), (c) => c.charCodeAt(0))), "dec");
  const enc2 = /* @__PURE__ */ __name2((s) => {
    let bin = "";
    for (const b of new TextEncoder().encode(s))
      bin += String.fromCharCode(b);
    return btoa(bin);
  }, "enc");
  for (let attempt = 0; attempt < 3; attempt++) {
    const f = await g.call(`/contents/${path}?ref=${encodeURIComponent(ref)}`);
    const next = change(JSON.parse(dec(f.content) || "null"));
    try {
      await g.call(`/contents/${path}`, { method: "PUT", body: JSON.stringify({ message, content: enc2(JSON.stringify(next, null, 1) + "\n"), sha: f.sha, branch: ref }) });
      return next;
    } catch (e) {
      if (!(e instanceof Error && / 409/.test(e.message)) || attempt === 2)
        throw e;
    }
  }
  throw new Error("Could not save, please try again.");
}
__name(editJsonFile, "editJsonFile");
__name2(editJsonFile, "editJsonFile");
async function readJsonFile(env, path) {
  const g = gh(env), ref = await g.defaultBranch();
  const f = await g.call(`/contents/${path}?ref=${encodeURIComponent(ref)}`);
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.content.replace(/\n/g, "")), (c) => c.charCodeAt(0))));
}
__name(readJsonFile, "readJsonFile");
__name2(readJsonFile, "readJsonFile");
var PATH = "/contents/data/overrides.json";
var decode = /* @__PURE__ */ __name2((b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, "")), (c) => c.charCodeAt(0))), "decode");
var encode = /* @__PURE__ */ __name2((s) => {
  let bin = "";
  for (const b of new TextEncoder().encode(s))
    bin += String.fromCharCode(b);
  return btoa(bin);
}, "encode");
async function load(env) {
  const g = gh(env), ref = await g.defaultBranch();
  const f = await g.call(`${PATH}?ref=${encodeURIComponent(ref)}`);
  return { g, ref, sha: f.sha, data: JSON.parse(decode(f.content) || "{}") };
}
__name(load, "load");
__name2(load, "load");
var onRequestGet2 = /* @__PURE__ */ __name2(async ({ env }) => {
  try {
    return json({ overrides: (await load(env)).data });
  } catch (e) {
    return fail(e);
  }
}, "onRequestGet");
var onRequestPost2 = /* @__PURE__ */ __name2(async ({ request, env, data }) => {
  try {
    const b = await request.json();
    const id = String(b.id || "").trim();
    if (!/^[A-Za-z0-9_:.-]{3,200}$/.test(id))
      return json({ error: "Missing or invalid business id." }, 400);
    const o = {};
    if (b.hide === true)
      o.hide = true;
    if (b.noPhotos === true)
      o.noPhotos = true;
    const digits = String(b.phone || "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
    if (b.phone && digits.length !== 10)
      return json({ error: "Phone must be a 10-digit US number." }, 400);
    if (digits)
      o.phone = `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    const desc = String(b.description || "").trim();
    if (desc.length > 600)
      return json({ error: "Description must be 600 characters or less." }, 400);
    if (desc)
      o.description = desc;
    for (let attempt = 0; attempt < 3; attempt++) {
      const { g, ref, sha, data: cur } = await load(env);
      if (b.remove === true || !Object.keys(o).length)
        delete cur[id];
      else
        cur[id] = o;
      const sorted = Object.fromEntries(Object.entries(cur).sort(([a], [z]) => a.localeCompare(z)));
      try {
        await g.call(PATH, { method: "PUT", body: JSON.stringify({
          message: `Admin: ${b.remove === true || !Object.keys(o).length ? "clear fixes for" : "update"} ${id} (${data.email})`,
          content: encode(JSON.stringify(sorted, null, 1) + "\n"),
          sha,
          branch: ref
        }) });
        return json({ ok: true, message: "Saved. The site rebuilds in a few minutes.", overrides: sorted });
      } catch (e) {
        if (!(e instanceof Error && / 409/.test(e.message)) || attempt === 2)
          throw e;
      }
    }
    return json({ error: "Could not save, please try again." }, 409);
  } catch (e) {
    return fail(e);
  }
}, "onRequestPost");
var PATH2 = "data/scrape-plan.json";
var onRequestGet3 = /* @__PURE__ */ __name2(async ({ env }) => {
  try {
    return json({ plan: await readJsonFile(env, PATH2) });
  } catch (e) {
    return fail(e);
  }
}, "onRequestGet");
var onRequestPost3 = /* @__PURE__ */ __name2(async ({ request, env }) => {
  try {
    const b = await request.json();
    const action = String(b.action || "");
    if (action === "add") {
      const state = String(b.state || "").trim().toUpperCase(), city = String(b.city || "").trim();
      const services = String(b.services || "all").trim().toLowerCase();
      if (!/^[A-Z]{2}$/.test(state))
        return json({ error: "State must be a 2-letter code like TX." }, 400);
      if (!/^[A-Za-z][A-Za-z .'-]{1,39}$/.test(city))
        return json({ error: "Enter a city name." }, 400);
      if (!/^(all|[a-z-]+(,[a-z-]+)*)$/.test(services))
        return json({ error: 'Services must be "all" or slugs like plumbers,hvac.' }, 400);
      const plan2 = await editJsonFile(env, PATH2, (cur) => {
        const list = cur || [];
        const n = Math.max(0, ...list.map((t) => parseInt(t.id.slice(1), 10) || 0)) + 1;
        list.push({ id: "p" + String(n).padStart(3, "0"), state, city, services, neighborhoods: b.neighborhoods !== false, specialties: b.specialties !== false, status: "pending", added: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) });
        return list;
      }, `Admin: add ${city}, ${state} to the scrape plan`);
      return json({ ok: true, message: `Added ${city}, ${state}.`, plan: plan2 });
    }
    const id = String(b.id || "");
    if (!/^p\d{3,}$/.test(id))
      return json({ error: "Unknown task." }, 400);
    const plan = await editJsonFile(env, PATH2, (cur) => {
      const list = cur || [], i = list.findIndex((t) => t.id === id);
      if (i < 0)
        return list;
      if (action === "remove")
        list.splice(i, 1);
      else if (action === "retry") {
        list[i].status = "pending";
        delete list[i].note;
      } else if (action === "up" && i > 0)
        [list[i - 1], list[i]] = [list[i], list[i - 1]];
      else if (action === "down" && i < list.length - 1)
        [list[i + 1], list[i]] = [list[i], list[i + 1]];
      return list;
    }, `Admin: ${action} scrape plan task ${id}`);
    return json({ ok: true, plan });
  } catch (e) {
    return fail(e);
  }
}, "onRequestPost");
var onRequestPost4 = /* @__PURE__ */ __name2(async ({ request, env }) => {
  try {
    const b = await request.json().catch(() => ({}));
    const count = Math.round(Number(b.count || 10));
    if (!(count >= 1 && count <= 500))
      return json({ error: "Count must be between 1 and 500." }, 400);
    const g = gh(env);
    await g.call("/actions/workflows/daily-publish.yml/dispatches", { method: "POST", body: JSON.stringify({ ref: await g.defaultBranch(), inputs: { count: String(count) } }) });
    return json({ ok: true, message: `Publishing up to ${count} list page(s). The site updates a few minutes after it finishes.` });
  } catch (e) {
    return fail(e);
  }
}, "onRequestPost");
var onRequestGet4 = /* @__PURE__ */ __name2(async ({ env }) => {
  try {
    const r = await gh(env).call("/actions/runs?per_page=15");
    return json({ runs: r.workflow_runs.map((x) => ({ name: x.name, title: x.display_title, status: x.status, conclusion: x.conclusion, created: x.created_at, updated: x.updated_at, url: x.html_url, event: x.event })) });
  } catch (e) {
    return fail(e);
  }
}, "onRequestGet");
var onRequestPost5 = /* @__PURE__ */ __name2(async ({ request, env }) => {
  try {
    const b = await request.json();
    const state = String(b.state || "").trim(), city = String(b.city || "").trim();
    const services = String(b.services || "all").trim().toLowerCase();
    const depth = Math.round(Number(b.depth || 5));
    if (!/^[A-Za-z]{2}$/.test(state))
      return json({ error: "State must be a 2-letter code like TX." }, 400);
    if (city && !/^[A-Za-z][A-Za-z .'-]{1,39}$/.test(city))
      return json({ error: "City name has unexpected characters." }, 400);
    if (!/^(all|[a-z-]+(,[a-z-]+)*)$/.test(services))
      return json({ error: 'Services must be "all" or slugs like plumbers,hvac.' }, 400);
    if (!(depth >= 1 && depth <= 20))
      return json({ error: "Depth must be between 1 and 20." }, 400);
    const g = gh(env);
    await g.call("/actions/workflows/scrape.yml/dispatches", {
      method: "POST",
      body: JSON.stringify({ ref: await g.defaultBranch(), inputs: { state: state.toUpperCase(), city, services, neighborhoods: b.neighborhoods === false ? "false" : "true", specialties: b.specialties === false ? "false" : "true", depth: String(depth) } })
    });
    return json({ ok: true, message: city ? `Scrape started for ${city}, ${state.toUpperCase()}.` : "Refresh of the oldest city started." });
  } catch (e) {
    return fail(e);
  }
}, "onRequestPost");
var onRequestPost6 = /* @__PURE__ */ __name2(async ({ request, env }) => {
  try {
    const b = await request.json().catch(() => ({}));
    const services = String(b.services || "all").trim().toLowerCase();
    const depth = Math.round(Number(b.depth || 5));
    if (!/^(all|[a-z-]+(,[a-z-]+)*)$/.test(services))
      return json({ error: 'Services must be "all" or slugs like plumbers,hvac.' }, 400);
    if (!(depth >= 1 && depth <= 20))
      return json({ error: "Depth must be between 1 and 20." }, 400);
    const g = gh(env);
    await g.call("/actions/workflows/scrape-all.yml/dispatches", {
      method: "POST",
      body: JSON.stringify({ ref: await g.defaultBranch(), inputs: { services, neighborhoods: b.neighborhoods === true ? "true" : "false", specialties: b.specialties === false ? "false" : "true", depth: String(depth) } })
    });
    return json({ ok: true, message: "Scraping every city started. It runs 5 cities at a time and publishes all city lists when done (about 1\u20132 hours)." });
  } catch (e) {
    return fail(e);
  }
}, "onRequestPost");
var onRequest = /* @__PURE__ */ __name2(() => new Response(null, { status: 303, headers: { Location: "/admin/", "Set-Cookie": clearCookie, "Cache-Control": "no-store" } }), "onRequest");
var onRequest2 = /* @__PURE__ */ __name2(async (ctx) => {
  const url = new URL(ctx.request.url);
  if (ctx.request.method === "POST") {
    const origin = ctx.request.headers.get("Origin");
    if (origin && origin !== url.origin)
      return json({ error: "Bad origin" }, 403);
  }
  if (url.pathname === "/api/admin/login" || url.pathname === "/api/admin/logout")
    return ctx.next();
  if (!await signedIn(ctx.request, ctx.env))
    return json({ error: "Not signed in. Reload /admin/ and log in." }, 401);
  ctx.data.email = "admin";
  return ctx.next();
}, "onRequest");
var onRequest3 = /* @__PURE__ */ __name2(async (ctx) => {
  if (!passwordOk(ctx.env))
    return loginPage("Admin is locked: set ADMIN_PASSWORD (16+ characters) in Cloudflare Pages settings, then redeploy.");
  if (!await signedIn(ctx.request, ctx.env))
    return loginPage();
  const res = await ctx.next();
  const out = new Response(res.body, res);
  out.headers.set("Cache-Control", "no-store");
  out.headers.set("X-Robots-Tag", "noindex, nofollow");
  return out;
}, "onRequest");
var routes = [
  {
    routePath: "/api/admin/login",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet]
  },
  {
    routePath: "/api/admin/login",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost]
  },
  {
    routePath: "/api/admin/override",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet2]
  },
  {
    routePath: "/api/admin/override",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost2]
  },
  {
    routePath: "/api/admin/plan",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet3]
  },
  {
    routePath: "/api/admin/plan",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost3]
  },
  {
    routePath: "/api/admin/publish",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost4]
  },
  {
    routePath: "/api/admin/runs",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet4]
  },
  {
    routePath: "/api/admin/scrape",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost5]
  },
  {
    routePath: "/api/admin/scrape-all",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost6]
  },
  {
    routePath: "/api/admin/logout",
    mountPath: "/api/admin",
    method: "",
    middlewares: [],
    modules: [onRequest]
  },
  {
    routePath: "/api/admin",
    mountPath: "/api/admin",
    method: "",
    middlewares: [onRequest2],
    modules: []
  },
  {
    routePath: "/admin",
    mountPath: "/admin",
    method: "",
    middlewares: [onRequest3],
    modules: []
  }
];
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count--;
          if (count === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
__name2(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name2(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name2(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name2(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name2(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name2(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
__name2(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
__name2(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode2 = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name2(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode2(value, key);
        });
      } else {
        params[key.name] = decode2(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
__name2(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
__name2(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
__name2(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
__name2(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
__name2(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
__name2(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode2 = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode2(token));
    } else {
      var prefix = escapeString(encode2(token.prefix));
      var suffix = escapeString(encode2(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
__name2(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");
__name2(pathToRegexp, "pathToRegexp");
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult) {
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: mountMatchResult.path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
__name2(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name2(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: () => {
            isFailOpen = true;
          }
        };
        const response = await handler(context);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error) {
      if (isFailOpen) {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name2((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
var drainBody = /* @__PURE__ */ __name2(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
__name2(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name2(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    return Response.json(error, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = pages_template_worker_default;
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
__name2(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
__name2(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");
__name2(__facade_invoke__, "__facade_invoke__");
var __Facade_ScheduledController__ = /* @__PURE__ */ __name(class {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof __Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
}, "__Facade_ScheduledController__");
__name2(__Facade_ScheduledController__, "__Facade_ScheduledController__");
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name2(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name2(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
__name2(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = (request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    };
    #dispatcher = (type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    };
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
__name2(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;

// ../../../root/.npm/_npx/0eedb5afd4158ff3/node_modules/wrangler/templates/pages-dev-util.ts
function isRoutingRuleMatch(pathname, routingRule) {
  if (!pathname) {
    throw new Error("Pathname is undefined.");
  }
  if (!routingRule) {
    throw new Error("Routing rule is undefined.");
  }
  const ruleRegExp = transformRoutingRuleToRegExp(routingRule);
  return pathname.match(ruleRegExp) !== null;
}
__name(isRoutingRuleMatch, "isRoutingRuleMatch");
function transformRoutingRuleToRegExp(rule) {
  let transformedRule;
  if (rule === "/" || rule === "/*") {
    transformedRule = rule;
  } else if (rule.endsWith("/*")) {
    transformedRule = `${rule.substring(0, rule.length - 2)}(/*)?`;
  } else if (rule.endsWith("/")) {
    transformedRule = `${rule.substring(0, rule.length - 1)}(/)?`;
  } else if (rule.endsWith("*")) {
    transformedRule = rule;
  } else {
    transformedRule = `${rule}(/)?`;
  }
  transformedRule = `^${transformedRule.replaceAll(/\./g, "\\.").replaceAll(/\*/g, ".*")}$`;
  return new RegExp(transformedRule);
}
__name(transformRoutingRuleToRegExp, "transformRoutingRuleToRegExp");

// .wrangler/tmp/pages-IovJKL/g2zyfyi06e9.js
var define_ROUTES_default = {
  version: 1,
  include: ["/admin", "/admin/*", "/api/admin/*"],
  exclude: []
};
var routes2 = define_ROUTES_default;
var pages_dev_pipeline_default = {
  fetch(request, env, context) {
    const { pathname } = new URL(request.url);
    for (const exclude of routes2.exclude) {
      if (isRoutingRuleMatch(pathname, exclude)) {
        return env.ASSETS.fetch(request);
      }
    }
    for (const include of routes2.include) {
      if (isRoutingRuleMatch(pathname, include)) {
        const workerAsHandler = middleware_loader_entry_default;
        if (workerAsHandler.fetch === void 0) {
          throw new TypeError("Entry point missing `fetch` handler");
        }
        return workerAsHandler.fetch(request, env, context);
      }
    }
    return env.ASSETS.fetch(request);
  }
};

// ../../../root/.npm/_npx/0eedb5afd4158ff3/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody2 = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default2 = drainBody2;

// ../../../root/.npm/_npx/0eedb5afd4158ff3/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError2(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError2(e.cause)
  };
}
__name(reduceError2, "reduceError");
var jsonError2 = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError2(e);
    return Response.json(error, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default2 = jsonError2;

// .wrangler/tmp/bundle-Mm3f02/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__2 = [
  middleware_ensure_req_body_drained_default2,
  middleware_miniflare3_json_error_default2
];
var middleware_insertion_facade_default2 = pages_dev_pipeline_default;

// ../../../root/.npm/_npx/0eedb5afd4158ff3/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__2 = [];
function __facade_register__2(...args) {
  __facade_middleware__2.push(...args.flat());
}
__name(__facade_register__2, "__facade_register__");
function __facade_invokeChain__2(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__2(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__2, "__facade_invokeChain__");
function __facade_invoke__2(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__2(request, env, ctx, dispatch, [
    ...__facade_middleware__2,
    finalMiddleware
  ]);
}
__name(__facade_invoke__2, "__facade_invoke__");

// .wrangler/tmp/bundle-Mm3f02/middleware-loader.entry.ts
var __Facade_ScheduledController__2 = class {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof __Facade_ScheduledController__2)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
__name(__Facade_ScheduledController__2, "__Facade_ScheduledController__");
function wrapExportedHandler2(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__2(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__2(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler2, "wrapExportedHandler");
function wrapWorkerEntrypoint2(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  return class extends klass {
    #fetchDispatcher = (request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    };
    #dispatcher = (type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__2(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    };
    fetch(request) {
      return __facade_invoke__2(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint2, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY2;
if (typeof middleware_insertion_facade_default2 === "object") {
  WRAPPED_ENTRY2 = wrapExportedHandler2(middleware_insertion_facade_default2);
} else if (typeof middleware_insertion_facade_default2 === "function") {
  WRAPPED_ENTRY2 = wrapWorkerEntrypoint2(middleware_insertion_facade_default2);
}
var middleware_loader_entry_default2 = WRAPPED_ENTRY2;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__2 as __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default2 as default
};
//# sourceMappingURL=g2zyfyi06e9.js.map
