/* ==========================================================================
   NEXORA business continuity maths (pure, no DOM): backup inspection before a
   restore, and a health check of the data in this browser.
   ========================================================================== */
var CONT_COLLECTIONS = ["customers", "leads", "projects", "tasks", "invoices", "expenses", "employees", "inventory", "notes", "purchases", "attendance", "leaves", "appointments", "notifications", "automations", "autoLog", "risks", "scenarios"];

/* FNV-1a, 32 bit, as 8 hex digits. A quick fingerprint to compare two backups, not a security hash. */
function contHash(str) {
  var h = 0x811c9dc5; str = String(str);
  for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; }
  return ("00000000" + h.toString(16)).slice(-8);
}

/* Row-level problems in one business data object: rows that are not objects, rows with no id, duplicate ids. */
function contHealth(biz) {
  var issues = [], counts = {}, total = 0; biz = biz || {};
  CONT_COLLECTIONS.forEach(function (k) {
    var rows = Array.isArray(biz[k]) ? biz[k] : []; counts[k] = rows.length; total += rows.length;
    var seen = {};
    rows.forEach(function (r, i) {
      if (!r || typeof r !== "object" || Array.isArray(r)) { issues.push({ kind: "badrow", coll: k, index: i }); return; }
      if (!r.id) { issues.push({ kind: "noid", coll: k, index: i }); return; }
      if (seen[r.id]) issues.push({ kind: "dupid", coll: k, id: r.id }); seen[r.id] = true;
    });
  });
  return { counts: counts, total: total, issues: issues, ok: issues.length === 0 };
}

/* Inspect backup text before it replaces anything. current = the live business data, used for the side-by-side counts. */
function contInspect(text, current) {
  var parsed; try { parsed = JSON.parse(text); } catch (e) { return { ok: false, reason: "parse" }; }
  if (!parsed || typeof parsed !== "object") return { ok: false, reason: "shape" };
  var biz = parsed.business;
  if (!biz || !Array.isArray(biz.customers) || !Array.isArray(biz.tasks) || !Array.isArray(biz.projects)) return { ok: false, reason: "shape" };
  var h = contHealth(biz), cur = contHealth(current || {});
  var diff = CONT_COLLECTIONS.map(function (k) { return { coll: k, current: cur.counts[k], incoming: h.counts[k], delta: h.counts[k] - cur.counts[k] }; });
  return {
    ok: true, app: parsed.app || "", schema: parsed.schema || 0, exportedAt: parsed.exportedAt || "",
    foreign: parsed.app !== "nexora", total: h.total, currentTotal: cur.total, issues: h.issues, diff: diff,
    hasPersonal: !!(parsed.personal && Array.isArray(parsed.personal.tasks)), fingerprint: contHash(JSON.stringify(biz))
  };
}
/* Safe to restore: it is a NEXORA export and no row problem was found. Anything else needs the user to see it first. */
function contSafe(info) { return !!(info && info.ok && !info.foreign && info.issues.length === 0); }

/* Rolling local snapshots: the last few copies of the whole dataset kept in this
   browser, so a bad edit or a bad import does not need a file from outside. They
   are a convenience, not a backup: clearing the browser removes them too, which is
   why the screen still asks for a downloaded file. */
var CONTX_SNAP = {
  key: "nexora.snapshots",
  MAX: 4,
  LIMIT_BYTES: 1500000,
  push: function (list, entry, max) {
    var out = (Array.isArray(list) ? list.slice() : []);
    if (!entry || !entry.at) return out;
    out.unshift(entry);
    var cap = max || 4;
    return out.slice(0, cap);
  },
  /* A snapshot is due when there is none, or the newest one is older than the
     interval. An unreadable timestamp counts as due rather than blocking. */
  due: function (list, nowIso, hours) {
    var last = Array.isArray(list) && list[0] ? list[0].at : "";
    if (!last) return true;
    var ms = Date.parse(nowIso) - Date.parse(last);
    return !isFinite(ms) || ms >= (hours || 24) * 3600000;
  },
  /* What the screen shows: the list without the payloads, so rendering never
     copies megabytes of JSON into the page. */
  meta: function (list) {
    return (Array.isArray(list) ? list : []).map(function (s) { return { at: s.at, bytes: s.bytes || 0, records: s.records || 0 }; });
  },
  /* A dataset too big for the browser's storage is skipped with a reason instead
     of throwing a quota error in the user's face. */
  fits: function (text) { return typeof text === "string" && text.length <= 1500000; }
};
if (typeof module !== "undefined" && module.exports) module.exports = { CONTX_SNAP: CONTX_SNAP };
