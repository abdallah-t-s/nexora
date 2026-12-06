/* ==========================================================================
   Plans and limits (module 15). Pure catalogue and checks, no DOM.

   The five plans the specification names, each with the limits it sets: how many
   members and companies, which modules are included, storage, AI agents, the
   operations-research depth, integrations, reports, support and security.

   What is real here: the catalogue, the plan stored with the data, and limits
   that are actually enforced when a member or a company is added and when a
   module is opened. What needs a server and is not faked: charging, subscription
   invoices and seat-based billing.
   ========================================================================== */
const PLANSX = (function () {
  "use strict";

  const BASE = ["dashboard", "search", "notifications", "tasks", "calendar", "personal", "pcal", "settings", "plans"];

  const PLANS = [
    { key: "starter", ar: "Starter", en: "Starter", price: 0,
      limits: { members: 3, companies: 1 },
      modules: BASE.slice(),
      storageMb: 200, aiAgents: 0, orDepth: "none", integrations: 1, reports: 5, support: { ar: "مجتمع", en: "Community" }, security: { ar: "أساسي", en: "Basic" } },
    { key: "professional", ar: "Professional", en: "Professional", price: 490,
      limits: { members: 10, companies: 2 },
      modules: BASE.concat(["crm", "projects", "docs", "knowledge", "finance"]),
      storageMb: 2000, aiAgents: 0, orDepth: "basic", integrations: 3, reports: 20, support: { ar: "بريد", en: "Email" }, security: { ar: "أساسي", en: "Basic" } },
    { key: "growth", ar: "Growth", en: "Growth", price: 1290,
      limits: { members: 25, companies: 4 },
      modules: BASE.concat(["crm", "projects", "docs", "knowledge", "finance", "ledger", "hr", "inventory", "operations", "bi", "risk", "team"]),
      storageMb: 10000, aiAgents: 1, orDepth: "basic", integrations: 8, reports: 60, support: { ar: "أولوية", en: "Priority" }, security: { ar: "أدوار متقدمة", en: "Advanced roles" } },
    { key: "business", ar: "Business", en: "Business", price: 2490,
      limits: { members: 60, companies: 10 },
      modules: BASE.concat(["crm", "projects", "docs", "knowledge", "finance", "ledger", "hr", "inventory", "operations", "bi", "risk", "team", "intel", "automation", "continuity", "twin", "story"]),
      storageMb: 50000, aiAgents: 3, orDepth: "full", integrations: 20, reports: 200, support: { ar: "مخصص", en: "Dedicated" }, security: { ar: "أدوار + سجل", en: "Roles + audit" } },
    { key: "enterprise", ar: "Enterprise", en: "Enterprise", price: null,
      limits: { members: 250, companies: 50 },
      modules: BASE.concat(["crm", "projects", "docs", "knowledge", "finance", "ledger", "hr", "inventory", "operations", "bi", "risk", "team", "intel", "automation", "continuity", "twin", "story", "or", "nlp", "ai", "companies"]),
      storageMb: 250000, aiAgents: 10, orDepth: "full", integrations: 100, reports: 1000, support: { ar: "مخصص + اتفاقية", en: "Dedicated + SLA" }, security: { ar: "مؤسسي", en: "Enterprise" } }
  ];

  function plan(key) {
    for (let i = 0; i < PLANS.length; i++) if (PLANS[i].key === key) return PLANS[i];
    return null;
  }

  function defaultKey() { return "enterprise"; }

  /* what gets stored with the data: the key and the numbers a check needs, so an
     enforcement point never has to load this bundle to know the limits */
  function resolve(key) {
    const p = plan(key) || plan(defaultKey());
    return {
      key: p.key,
      limits: { members: p.limits.members, companies: p.limits.companies },
      modules: p.modules.slice(),
      setAt: new Date().toISOString()
    };
  }

  function check(resolved, kind, count) {
    const lim = resolved && resolved.limits ? resolved.limits[kind] : null;
    if (lim == null) return { ok: true };
    if (Number(count) < Number(lim)) return { ok: true };
    return {
      ok: false,
      reason: "limit",
      kind: kind,
      limit: lim,
      message: {
        ar: kind === "members" ? "خطتك الحالية بتسمح بـ" + lim + " عضو. ارفع الخطة من شاشة الاشتراك." : "خطتك الحالية بتسمح بـ" + lim + " شركة. ارفع الخطة من شاشة الاشتراك.",
        en: kind === "members" ? "Your plan allows " + lim + " member(s). Raise the plan from the subscription screen." : "Your plan allows " + lim + " company(ies). Raise the plan from the subscription screen."
      }
    };
  }


  /* How much of the plan is actually used, read from the data on this device.
     The meters are the limits the catalogue sets; a meter that is over its
     limit is the same thing the enforcement points refuse. */
  function usage(resolved, data, modules) {
    const d = data || {};
    const p = plan(resolved && resolved.key) || plan(defaultKey());
    const lim = p.limits || {};
    const members = (d.members || []).length;
    const companies = (d.companies || []).length || 1;
    const mods = modules || [];
    const included = mods.filter(function (m) { return allowsModule(resolved, m); }).length;
    let bytes = 0;
    try { bytes = JSON.stringify(d).length; } catch (e) { bytes = 0; }
    const storageMb = bytes / 1048576;
    const rows = [
      { key: "members", used: members, limit: lim.members, unit: "" },
      { key: "companies", used: companies, limit: lim.companies, unit: "" },
      { key: "modules", used: included, limit: mods.length, unit: "" },
      { key: "storage", used: Math.round(storageMb * 100) / 100, limit: p.storageMb, unit: "MB" }
    ];
    rows.forEach(function (r) {
      r.pct = r.limit ? Math.min(1, r.used / r.limit) : 0;
      r.over = r.limit != null && r.used > r.limit;
      r.full = r.limit != null && r.used >= r.limit;
    });
    return { rows: rows, plan: p.key, over: rows.filter(function (r) { return r.over; }).length,
      near: rows.filter(function (r) { return !r.over && r.pct >= 0.9; }).length, bytes: bytes };
  }

  function allowsModule(resolved, moduleKey) {
    if (!resolved || !Array.isArray(resolved.modules)) return true;
    return resolved.modules.indexOf(moduleKey) !== -1;
  }

  function missing(resolved, allModules) {
    const out = [];
    (allModules || []).forEach(function (m) { if (!allowsModule(resolved, m)) out.push(m); });
    return out;
  }

  return {
    PLANS: PLANS, plan: plan, defaultKey: defaultKey, resolve: resolve,
    check: check, allowsModule: allowsModule, missing: missing, usage: usage, BASE: BASE
  };
})();
if (typeof module !== "undefined") module.exports = PLANSX;
