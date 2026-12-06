/* ---- apix.js ---- */
const APIX = (function () {
  "use strict";
  const VERSION = "1.0";
  const SCOPES = ["read", "write", "audit"];
  const LOG_CAP = 200;
  const DEFAULT_LIMIT = 25;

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

/* ---- app.api.js ---- */
if (typeof I18N !== "undefined") {
  const AX_NOTE = {
    ar: "واجهة برمجية حقيقية جوّه الصفحة: مفاتيح بصلاحيات (قراءة / كتابة / تدقيق) بتتخزن بصمتها بس مش المفتاح نفسه، و9 مسارات بترجّع بيانات حقيقية من جهازك بأكواد حالة صح (200 / 201 / 400 / 401 / 403 / 404 / 405)، وسجل لكل استدعاء بحالته الحقيقية، وكونسول بتجرّب منه من غير ما تكتب كود. الحد الحقيقي: الصفحة ثابتة، فمفيش خدمة خارجية تقدر تنادي الواجهة دي من برّه — ده محتاج سيرفر بيحفظ المفاتيح ويحوّل الطلب.",
    en: "A real API surface inside the page: keys with scopes (read / write / audit) stored as a fingerprint and never as the token itself, 9 paths that return real rows from this device with honest status codes (200 / 201 / 400 / 401 / 403 / 404 / 405), a log of every call with its real status, and a console to try any path without writing code. The real ceiling: the page is static, so an outside service cannot call this API - that needs a server holding the keys and forwarding the request."
  };
  Object.keys(AX_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.api"] = AX_NOTE[lang]; });
}
function apiTab() { if (!UI.apiTab) UI.apiTab = "endpoints"; return UI.apiTab; }
function apiTabBtn(id, label) {
  return '<button class="btn ' + (apiTab() === id ? "btn-primary" : "btn-ghost") + ' btn-sm" data-act="api-tab" data-tab="' + id + '">' + esc(label) + "</button>";
}
function apiEnv() {
  return { data: DB.data, add: function (c, r) { return DB.add(c, r); }, allow: function (p) { return DB.allow(p); }, now: function () { return new Date().toISOString(); } };
}
function apiSession() {
  if (UI.apiSessionToken) return UI.apiSessionToken;
  const made = APIX.addKey(DB.data, { name: "Console (session)", scopes: ["read", "write", "audit"] });
  if (!made.ok) return "";
  UI.apiSessionToken = made.token;
  DB.flush();
  return made.token;
}
function apiDefaultParams(path) {
  const ep = APIX.ENDPOINTS.filter(function (e) { return e.path === path; })[0];
  const out = {};
  if (!ep) return out;
  ep.params.forEach(function (p) { if (p.t === "int") out[p.k] = 10; else out[p.k] = p.k === "id" ? "c_1" : ""; });
  return out;
}
function apiEndpointsTab() {
  const rows = APIX.ENDPOINTS.map(function (e) {
    const params = e.params.length ? e.params.map(function (p) { return p.k + " (" + p.t + ")"; }).join(", ") : "-";
    return "<tr><td><span class=\"badge " + (e.method === "GET" ? "b-muted" : "b-ok") + '">' + esc(e.method) + '</span></td><td><code>' + esc(e.path) + "</code></td>" +
      '<td><span class="badge ' + (e.scope === "write" ? "b-warn" : e.scope === "audit" ? "b-warn" : "b-muted") + '">' + esc(e.scope) + "</span></td>" +
      '<td class="small">' + esc(params) + '</td><td class="small muted">' + esc(L(e.about.ar, e.about.en)) + "</td>" +
      '<td><button class="btn btn-sm btn-ghost" data-act="api-try" data-path="' + esc(e.path) + '">' + esc(L("جرّب", "Try")) + "</button></td></tr>";
  }).join("");
  return '<div class="note">' + icon("info", 15) + "<span>" + esc(L("كل مسار بيرجّع صفوف حقيقية من بيانات الجهاز. الصلاحية المكتوبة جنبه هي اللي المفتاح لازم يحملها.", "Every path returns real rows from this device. The scope beside it is what a key has to carry.")) + "</span></div>" +
    '<div class="table-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>' + esc(L("الطريقة", "Method")) + "</th><th>" + esc(L("المسار", "Path")) + "</th><th>" + esc(L("الصلاحية", "Scope")) + "</th><th>" + esc(L("المعاملات", "Params")) + "</th><th>" + esc(L("بيعمل إيه", "What it does")) + "</th><th></th></tr></thead><tbody>" + rows + "</tbody></table></div>";
}
function apiKeysTab() {
  const keys = (DB.data && DB.data.apiKeys) || [];
  const box = UI.apiNewToken ? '<div class="note warn" id="apiNewToken" style="margin-top:10px">' + icon("lock", 15) +
    "<span>" + esc(L("ده المفتاح، وهيتعرض مرة واحدة بس. انسخه دلوقتي: الجهاز بيحفظ بصمته مش نصه.", "This is the key, shown once only. Copy it now: the device keeps its fingerprint, not the text.")) +
    ' <code style="display:inline-block;margin-top:6px">' + esc(UI.apiNewToken) + "</code> " +
    '<button class="btn btn-sm btn-ghost" data-act="api-copy-token">' + esc(L("انسخ", "Copy")) + "</button></span></div>" : "";
  const form = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">' +
    '<div class="field" style="min-width:180px"><label for="apiKeyName">' + esc(L("اسم المفتاح", "Key name")) + '</label><input class="input" id="apiKeyName" placeholder="' + esc(L("مثال: نظام المحاسبة", "For example: the accounting system")) + '"></div>' +
    '<div class="field"><label>' + esc(L("الصلاحيات", "Scopes")) + "</label>" + APIX.SCOPES.map(function (s) {
      return '<label class="small" style="display:inline-flex;gap:6px;align-items:center;margin-inline-end:10px"><input type="checkbox" id="apiScope_' + s + '"' + (s === "read" ? " checked" : "") + "> " + esc(s) + "</label>";
    }).join("") + "</div>" +
    '<button class="btn btn-primary" data-act="api-key-add">' + esc(L("اعمل مفتاح", "Create a key")) + "</button></div>";
  const table = keys.length ? '<div class="table-wrap" style="margin-top:14px"><table class="tbl"><thead><tr><th>' + esc(L("الاسم", "Name")) + "</th><th>" + esc(L("الصلاحيات", "Scopes")) + "</th><th>" + esc(L("البصمة", "Fingerprint")) + "</th><th>" + esc(L("الاستدعاءات", "Calls")) + "</th><th>" + esc(L("آخر استخدام", "Last used")) + "</th><th></th></tr></thead><tbody>" +
    keys.map(function (k) {
      return "<tr><td>" + esc(k.name || "") + "</td><td>" + (k.scopes || []).map(function (s) { return '<span class="badge b-muted">' + esc(s) + "</span>"; }).join(" ") + "</td><td><code>" + esc(String(k.hash || "").slice(0, 12)) + "</code></td><td>" + esc(String(k.calls || 0)) + '</td><td class="small">' + esc(k.lastUsedAt ? k.lastUsedAt.slice(0, 16).replace("T", " ") : "-") + '</td><td><button class="btn btn-sm btn-ghost" data-act="api-key-del" data-id="' + esc(k.id) + '">' + esc(L("إلغاء", "Revoke")) + "</button></td></tr>";
    }).join("") + "</tbody></table></div>" : '<div class="small muted" style="margin-top:10px">' + esc(L("مفيش مفاتيح. اعمل مفتاح الأول عشان تقدر تستدعي أي مسار.", "No keys yet. Create one before any path can be called.")) + "</div>";
  return '<div class="note">' + icon("lock", 15) + "<span>" + esc(L("المفتاح بيتحفظ كبصمة، ومش بينزل في أي نسخة احتياطية. لو ضاع، اعمله جديد وألغي القديم.", "The key is stored as a fingerprint and never written into a backup. If it is lost, make a new one and revoke the old.")) + "</span></div>" + form + box + table;
}
function apiConsoleTab() {
  const cur = UI.apiPath || APIX.ENDPOINTS[1].path;
  const opts = APIX.ENDPOINTS.map(function (e) {
    return '<option value="' + esc(e.path) + '"' + (e.path === cur ? " selected" : "") + ">" + esc(e.method + " " + e.path) + "</option>";
  }).join("");
  const params = UI.apiParams !== undefined ? UI.apiParams : JSON.stringify(apiDefaultParams(cur), null, 2);
  const res = UI.apiResult;
  const out = res ? '<div id="apiResult" style="margin-top:12px"><div class="row" style="gap:8px;align-items:center"><span class="badge ' + (res.status < 300 ? "b-ok" : res.status < 500 ? "b-warn" : "b-warn") + '">' + esc(res.status + " " + res.ms + "ms") + '</span><span class="small muted">' + esc(res.at) + "</span></div>" +
    '<pre class="code" style="white-space:pre-wrap;margin-top:8px">' + esc(JSON.stringify(res.body, null, 2)) + "</pre></div>" : '<div id="apiResult" class="small muted" style="margin-top:10px">' + esc(L("لسه مفيش استدعاء.", "No call yet.")) + "</div>";
  return '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end">' +
    '<div class="field" style="min-width:240px"><label for="apiPath">' + esc(L("المسار", "Path")) + '</label><select class="input" id="apiPath">' + opts + "</select></div>" +
    '<div class="field" style="flex:1;min-width:220px"><label for="apiParams">' + esc(L("المعاملات (JSON)", "Params (JSON)")) + '</label><textarea class="input" id="apiParams" rows="3" style="font-family:monospace">' + esc(params) + "</textarea></div>" +
    '<button class="btn btn-primary" data-act="api-run">' + esc(L("نفّذ", "Run")) + "</button></div>" + out;
}
function apiLogTab() {
  const rows = APIX.lastLog(DB.data, 25);
  if (!rows.length) return emptyState(L("السجل فاضي", "The log is empty"), L("أول استدعاء من الكونسول هيظهر هنا بحالته الحقيقية وزمنه.", "The first console call lands here with its real status and timing."), "activity");
  return '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(L("الوقت", "Time")) + "</th><th>" + esc(L("المفتاح", "Key")) + "</th><th>" + esc(L("الطلب", "Request")) + "</th><th>" + esc(L("الحالة", "Status")) + "</th><th>" + esc(L("الزمن", "Time taken")) + "</th></tr></thead><tbody>" +
    rows.map(function (r) {
      return '<tr><td class="small">' + esc(String(r.at || "").slice(0, 19).replace("T", " ")) + "</td><td>" + esc(r.key || "-") + '</td><td><code>' + esc((r.method || "") + " " + (r.path || "")) + '</code></td><td><span class="badge ' + (r.status < 300 ? "b-ok" : "b-warn") + '">' + esc(String(r.status)) + "</span></td><td>" + esc(String(r.ms || 0) + "ms") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
}
function viewApi() {
  const t = apiTab();
  const head = '<div class="page-head"><div><h1>' + esc(L("منصة الـ API", "API platform")) + "</h1><p class=\"sub\">" + esc(L("واجهة منظمة على بياناتك: مفاتيح بصلاحيات، مسارات بترجّع صفوف حقيقية، وكونسول وسجل.", "An organized interface over your data: keys with scopes, paths that return real rows, a console and a log.")) + "</p></div></div>";
  const tabs = '<div class="row" style="gap:6px;flex-wrap:wrap">' + apiTabBtn("endpoints", L("المسارات", "Endpoints")) + apiTabBtn("keys", L("المفاتيح", "Keys")) + apiTabBtn("console", L("الكونسول", "Console")) + apiTabBtn("log", L("السجل", "Log")) + "</div>";
  const body = t === "keys" ? apiKeysTab() : t === "console" ? apiConsoleTab() : t === "log" ? apiLogTab() : apiEndpointsTab();
  return head + tabs + '<div class="card" style="margin-top:12px">' + body + "</div>";
}

window.nxAct = (function (prev) {
  return function (act, el) {
    const A = String(act || "");
    if (A.indexOf("api-") !== 0) return prev ? prev(act, el) : false;
    if (A === "api-tab") { UI.apiTab = el.dataset.tab || "endpoints"; UI.apiResult = null; renderPage(); return true; }
    if (A === "api-try") { UI.apiPath = el.dataset.path || ""; UI.apiParams = JSON.stringify(apiDefaultParams(UI.apiPath), null, 2); UI.apiTab = "console"; UI.apiResult = null; renderPage(); return true; }
    if (A === "api-key-add") {
      if (!DB.allow("write")) return true;
      const name = ((document.getElementById("apiKeyName") || {}).value || "").trim();
      const scopes = APIX.SCOPES.filter(function (s) { const c = document.getElementById("apiScope_" + s); return !!(c && c.checked); });
      const made = APIX.addKey(DB.data, { name: name, scopes: scopes });
      if (!made.ok) { toast(made.reason === "scopes" ? L("اختار صلاحية واحدة على الأقل", "Pick at least one scope") : L("اكتب اسم للمفتاح", "Type a name for the key"), "err"); return true; }
      UI.apiNewToken = made.token;
      DB.audit("api.key.add", "apiKeys", made.key.id, scopes.join(","));
      DB.flush(); renderPage();
      toast(L("المفتاح اتعمل، انسخه دلوقتي", "The key is made, copy it now"), "ok");
      return true;
    }
    if (A === "api-key-del") {
      if (!DB.allow("delete")) return true;
      const id = el.dataset.id;
      const k = ((DB.data.apiKeys || []).filter(function (x) { return x.id === id; })[0]) || { name: id };
      if (APIX.revokeKey(DB.data, id)) { DB.audit("api.key.revoke", "apiKeys", id, k.name || ""); DB.flush(); renderPage(); toast(L("المفتاح اتلغى", "The key is revoked")); }
      return true;
    }
    if (A === "api-copy-token") {
      const t = UI.apiNewToken || "";
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t);
        else { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
        toast(L("اتنسخ", "Copied"));
      } catch (e) { toast(L("النسخ مش متاح، حدد المفتاح بإيدك", "Copy is not available, select the key yourself"), "err"); }
      return true;
    }
    if (A === "api-run") {
      const path = ((document.getElementById("apiPath") || {}).value || "").trim();
      const raw = ((document.getElementById("apiParams") || {}).value || "").trim() || "{}";
      let params = {};
      try { params = JSON.parse(raw); } catch (e) { toast(L("المعاملات لازم تكون JSON صحيح", "The params have to be valid JSON"), "err"); return true; }
      const ep = APIX.ENDPOINTS.filter(function (e) { return e.path === path; })[0] || { method: "GET" };
      const token = apiSession();
      if (!token) { toast(L("مش قادر أعمل مفتاح للكونسول", "Could not create a console key"), "err"); return true; }
      UI.apiParams = raw;
      UI.apiResult = APIX.call(apiEnv(), { token: token, method: ep.method, path: path, params: params });
      DB.flush(); renderPage();
      return true;
    }
    return prev ? prev(act, el) : false;
  };
})(window.nxAct);
