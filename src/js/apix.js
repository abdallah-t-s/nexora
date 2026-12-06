/* ==========================================================================
   NEXORA API platform (module 7.3). A real request dispatcher over the data
   this device already holds: keys with scopes, endpoints that answer with real
   rows, honest status codes, and a request log.

   Pure functions, no DOM, no network: the screen passes the store in, node runs
   the same dispatcher in the tests. The ceiling is written on the screen: an
   outside service cannot reach a static page, so calling in from outside needs
   a server that holds the keys and forwards the request.
   ========================================================================== */
const APIX = (function () {
  "use strict";
  const VERSION = "1.0";
  const SCOPES = ["read", "write", "audit"];
  const LOG_CAP = 200;
  const DEFAULT_LIMIT = 25;

  /* the token is hashed with the same fingerprint the audit chain uses: the device
     keeps the hash, never the token, so a backup cannot leak a working key */
  function hasher() {
    if (typeof SECX !== "undefined" && SECX && SECX.hash) return SECX.hash;
    if (typeof module !== "undefined" && module.exports) return require("./secx.js").SECX.hash;
    return function (s) { let h = 0; for (let i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) >>> 0; } return ("00000000" + h.toString(16)).slice(-8); };
  }
  const H = hasher();

  function randHex(n) {
    const bytes = [];
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const a = new Uint8Array(n); crypto.getRandomValues(a);
      for (let i = 0; i < n; i++) bytes.push(a[i]);
    } else {
      for (let i = 0; i < n; i++) bytes.push(Math.floor(Math.random() * 256));
    }
    return bytes.map(function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }

  const ENDPOINTS = [
    { method: "GET", path: "/describe", scope: "read", params: [], about: { ar: "وصف الواجهة: كل المسارات والصلاحيات المطلوبة", en: "The descriptor: every path and the scope it needs" } },
    { method: "GET", path: "/customers", scope: "read", params: [{ k: "limit", t: "int" }, { k: "q", t: "string" }], about: { ar: "قائمة العملاء، مع بحث بالاسم أو الهاتف", en: "The customer list, with a search over name and phone" } },
    { method: "GET", path: "/customers/get", scope: "read", params: [{ k: "id", t: "id" }], about: { ar: "عميل واحد بمعرّفه، أو 404 لو مش موجود", en: "One customer by id, or 404 when it is not there" } },
    { method: "GET", path: "/invoices", scope: "read", params: [{ k: "status", t: "string" }, { k: "limit", t: "int" }], about: { ar: "الفواتير، مفلترة بالحالة", en: "The invoices, filtered by status" } },
    { method: "GET", path: "/tasks", scope: "read", params: [{ k: "status", t: "string" }, { k: "limit", t: "int" }], about: { ar: "المهام، مفلترة بالحالة", en: "The tasks, filtered by status" } },
    { method: "POST", path: "/tasks/create", scope: "write", params: [{ k: "title", t: "string" }, { k: "due", t: "string" }, { k: "owner", t: "string" }], about: { ar: "إنشاء مهمة حقيقية في قائمة المهام", en: "Create a real task in the task list" } },
    { method: "GET", path: "/metrics/summary", scope: "read", params: [], about: { ar: "أرقام محسوبة من البيانات: الإيراد المحصّل، الفواتير المفتوحة، المهام", en: "Numbers computed from the data: collected revenue, open invoices, tasks" } },
    { method: "GET", path: "/companies", scope: "read", params: [], about: { ar: "الشركات المسجلة على الجهاز", en: "The companies registered on this device" } },
    { method: "GET", path: "/audit", scope: "audit", params: [{ k: "limit", t: "int" }], about: { ar: "آخر سطور سجل التدقيق (صلاحية audit)", en: "The latest audit lines (the audit scope)" } }
  ];

  function list(data, name) { return data && Array.isArray(data[name]) ? data[name] : []; }
  function nowISO(env) { return (env && typeof env.now === "function" && env.now()) || new Date().toISOString(); }
  function limitOf(p) {
    const n = Number(p && p.limit);
    if (!p || p.limit === undefined || p.limit === "") return DEFAULT_LIMIT;
    if (!isFinite(n) || n < 1) return null;
    return Math.min(Math.floor(n), 200);
  }
  function txt(v) { return String(v == null ? "" : v).trim(); }

  function findKey(data, token) {
    const t = txt(token);
    if (!t) return null;
    const h = H(t);
    return list(data, "apiKeys").filter(function (k) { return k.hash === h; })[0] || null;
  }

  function addKey(data, opts, now) {
    const name = txt(opts && opts.name);
    const scopes = (opts && opts.scopes ? opts.scopes : ["read"]).filter(function (s) { return SCOPES.indexOf(s) !== -1; });
    if (!name) return { ok: false, reason: "name" };
    if (!scopes.length) return { ok: false, reason: "scopes" };
    if (!data.apiKeys) data.apiKeys = [];
    const token = "nx_" + (scopes.indexOf("write") !== -1 ? "live_" : "test_") + randHex(20);
    const key = {
      id: "ak_" + randHex(6), name: name, hash: H(token), scopes: scopes,
      createdAt: now || new Date().toISOString(), lastUsedAt: "", calls: 0
    };
    data.apiKeys = data.apiKeys.concat([key]);
    return { ok: true, token: token, key: key };
  }

  function revokeKey(data, id) {
    const before = list(data, "apiKeys").length;
    data.apiKeys = list(data, "apiKeys").filter(function (k) { return k.id !== id; });
    return data.apiKeys.length < before;
  }

  function describe() {
    return {
      app: "nexora", api: "local", version: VERSION, scopes: SCOPES,
      endpoints: ENDPOINTS.map(function (e) {
        return { method: e.method, path: e.path, scope: e.scope, params: e.params.map(function (p) { return { name: p.k, type: p.t }; }) };
      }),
      note: { ar: "الواجهة دي بتنفّذ على الجهاز نفسه. استدعاؤها من خدمة خارجية محتاج سيرفر.", en: "This API runs on this device. Calling it from an outside service needs a server." }
    };
  }

  /* one request in, {status, body} out. The status is the honest one, not always 200. */
  function dispatch(env, req) {
    const data = (env && env.data) || {};
    const method = txt(req && req.method).toUpperCase() || "GET";
    const path = txt(req && req.path);
    const params = (req && req.params) || {};
    const key = findKey(data, req && req.token);
    if (!key) return { status: 401, body: { ok: false, error: { code: "unauthorized", message: "A valid key is required" } }, key: null };
    const ep = ENDPOINTS.filter(function (e) { return e.path === path; })[0];
    if (!ep) return { status: 404, body: { ok: false, error: { code: "no_such_path", message: "No endpoint at " + path } }, key: key };
    if (ep.method !== method) return { status: 405, body: { ok: false, error: { code: "wrong_method", message: ep.path + " takes " + ep.method } }, key: key };
    if (key.scopes.indexOf(ep.scope) === -1) {
      return { status: 403, body: { ok: false, error: { code: "scope", message: "This key does not carry the " + ep.scope + " scope" } }, key: key };
    }
    const lim = limitOf(params);
    if (lim === null) return { status: 400, body: { ok: false, error: { code: "bad_limit", message: "limit has to be a whole number above zero" } }, key: key };

    if (path === "/describe") return { status: 200, body: { ok: true, data: describe() }, key: key };
    if (path === "/customers") {
      const q = txt(params.q).toLowerCase();
      let rows = list(data, "customers").map(function (c) { return { id: c.id, name: c.name || "", phone: c.phone || "", email: c.email || "", status: c.status || "" }; });
      if (q) rows = rows.filter(function (c) { return (c.name + " " + c.phone + " " + c.email).toLowerCase().indexOf(q) !== -1; });
      return { status: 200, body: { ok: true, data: { count: rows.length, rows: rows.slice(0, lim) } }, key: key };
    }
    if (path === "/customers/get") {
      const id = txt(params.id);
      if (!id) return { status: 400, body: { ok: false, error: { code: "missing_id", message: "id is required" } }, key: key };
      const c = list(data, "customers").filter(function (x) { return x.id === id; })[0];
      if (!c) return { status: 404, body: { ok: false, error: { code: "not_found", message: "No customer " + id } }, key: key };
      return { status: 200, body: { ok: true, data: c }, key: key };
    }
    if (path === "/invoices") {
      const st = txt(params.status);
      let rows = list(data, "invoices");
      if (st) rows = rows.filter(function (i) { return String(i.status || "") === st; });
      return { status: 200, body: { ok: true, data: { count: rows.length, rows: rows.slice(0, lim) } }, key: key };
    }
    if (path === "/tasks") {
      const st = txt(params.status);
      let rows = list(data, "tasks");
      if (st) rows = rows.filter(function (t) { return String(t.status || "") === st; });
      return { status: 200, body: { ok: true, data: { count: rows.length, rows: rows.slice(0, lim) } }, key: key };
    }
    if (path === "/tasks/create") {
      if (env && typeof env.allow === "function" && !env.allow("write")) {
        return { status: 403, body: { ok: false, error: { code: "role", message: "The current role is not allowed to write" } }, key: key };
      }
      const title = txt(params.title);
      if (!title) return { status: 400, body: { ok: false, error: { code: "missing_title", message: "title is required" } }, key: key };
      const rec = { id: "task_" + randHex(5), title: title, status: "todo", due: txt(params.due), owner: txt(params.owner), source: "api", createdAt: nowISO(env) };
      if (env && typeof env.add === "function") env.add("tasks", rec);
      else { if (!data.tasks) data.tasks = []; data.tasks = data.tasks.concat([rec]); }
      return { status: 201, body: { ok: true, data: rec }, key: key };
    }
    if (path === "/metrics/summary") {
      const invoices = list(data, "invoices"), tasks = list(data, "tasks");
      const paid = invoices.filter(function (i) { return String(i.status || "") === "paid"; });
      const open = invoices.filter(function (i) { return String(i.status || "") !== "paid"; });
      const sum = function (rows) { return rows.reduce(function (a, r) { return a + (Number(r.total || r.amount || 0) || 0); }, 0); };
      return {
        status: 200,
        body: { ok: true, data: {
          customers: list(data, "customers").length,
          invoices: invoices.length, paidCount: paid.length, collected: sum(paid),
          openCount: open.length, openAmount: sum(open),
          tasksOpen: tasks.filter(function (t) { return String(t.status || "") !== "done"; }).length,
          tasksDone: tasks.filter(function (t) { return String(t.status || "") === "done"; }).length
        } }, key: key
      };
    }
    if (path === "/companies") {
      const rows = list(data, "companies").map(function (c) { return { id: c.id, name: c.name || "", active: c.id === (data.activeCompany || data.activeId) }; });
      return { status: 200, body: { ok: true, data: { count: rows.length, rows: rows } }, key: key };
    }
    if (path === "/audit") {
      const chain = list(data, "audit");
      const rows = chain.slice(Math.max(0, chain.length - lim));
      return { status: 200, body: { ok: true, data: { count: chain.length, rows: rows } }, key: key };
    }
    return { status: 404, body: { ok: false, error: { code: "no_such_path", message: "No endpoint at " + path } }, key: key };
  }

  /* every call is logged with its real status, so the log cannot flatter the API */
  function call(env, req) {
    const t0 = (typeof Date !== "undefined" ? Date.now() : 0);
    const out = dispatch(env, req);
    const ms = (typeof Date !== "undefined" ? Date.now() : 0) - t0;
    const data = (env && env.data) || {};
    if (out.key) {
      out.key.calls = (Number(out.key.calls) || 0) + 1;
      out.key.lastUsedAt = nowISO(env);
    }
    const entry = {
      at: nowISO(env), key: out.key ? out.key.name : "-", method: txt(req && req.method).toUpperCase() || "GET",
      path: txt(req && req.path), status: out.status, ms: ms
    };
    data.apilog = list(data, "apilog").concat([entry]).slice(-LOG_CAP);
    return { status: out.status, body: out.body, ms: ms, at: entry.at };
  }

  function lastLog(data, n) {
    const rows = list(data, "apilog");
    return rows.slice(Math.max(0, rows.length - (n || 20))).reverse();
  }

  return {
    VERSION: VERSION, SCOPES: SCOPES, ENDPOINTS: ENDPOINTS, LOG_CAP: LOG_CAP,
    describe: describe, addKey: addKey, revokeKey: revokeKey, findKey: findKey,
    dispatch: dispatch, call: call, lastLog: lastLog, hash: H
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = APIX;
