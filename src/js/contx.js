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
