/* The module note travels with this bundle instead of the core dictionary. */
if (typeof I18N !== "undefined") {
  const AX_NOTE = {
    ar: "واجهة برمجية حقيقية جوّه الصفحة: مفاتيح بصلاحيات (قراءة / كتابة / تدقيق) بتتخزن بصمتها بس مش المفتاح نفسه، و9 مسارات بترجّع بيانات حقيقية من جهازك بأكواد حالة صح (200 / 201 / 400 / 401 / 403 / 404 / 405)، وسجل لكل استدعاء بحالته الحقيقية، وكونسول بتجرّب منه من غير ما تكتب كود. الحد الحقيقي: الصفحة ثابتة، فمفيش خدمة خارجية تقدر تنادي الواجهة دي من برّه — ده محتاج سيرفر بيحفظ المفاتيح ويحوّل الطلب.",
    en: "A real API surface inside the page: keys with scopes (read / write / audit) stored as a fingerprint and never as the token itself, 9 paths that return real rows from this device with honest status codes (200 / 201 / 400 / 401 / 403 / 404 / 405), a log of every call with its real status, and a console to try any path without writing code. The real ceiling: the page is static, so an outside service cannot call this API - that needs a server holding the keys and forwarding the request."
  };
  Object.keys(AX_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.api"] = AX_NOTE[lang]; });
}
/* ==========================================================================
   NEXORA module 7.3 on screen: the endpoints, the keys, the console and the
   request log. Every rule lives in apix.js; this file only draws and dispatches,
   so the same dispatcher runs in the node tests.
   ========================================================================== */
function apiTab() { if (!UI.apiTab) UI.apiTab = "endpoints"; return UI.apiTab; }
function apiTabBtn(id, label) {
  return '<button class="btn ' + (apiTab() === id ? "btn-primary" : "btn-ghost") + ' btn-sm" data-act="api-tab" data-tab="' + id + '">' + esc(label) + "</button>";
}
function apiEnv() {
  return { data: DB.data, add: function (c, r) { return DB.add(c, r); }, allow: function (p) { return DB.allow(p); }, now: function () { return new Date().toISOString(); } };
}
/* the console needs a token in hand; it is made once, kept in memory only, and listed
   in the key table like any other key so nothing about it is hidden */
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

/* ------------------------------- the actions ------------------------------ */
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
