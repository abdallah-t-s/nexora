/* ============ NEXORA app: shell, router, dashboard, CRM, projects, tasks ============ */

const DEPTS = {
  pm: { ar: "إدارة المشروعات", en: "PMO" }, eng: { ar: "الهندسة", en: "Engineering" },
  design: { ar: "التصميم", en: "Design" }, data: { ar: "البيانات", en: "Data" },
  fin: { ar: "المالية", en: "Finance" }, sales: { ar: "المبيعات", en: "Sales" },
  people: { ar: "الموارد البشرية", en: "People" }, marketing: { ar: "التسويق", en: "Marketing" },
  ops: { ar: "العمليات", en: "Operations" }
};
const EXP_CATS = {
  salaries: { ar: "رواتب", en: "Salaries" }, rent: { ar: "إيجار", en: "Rent" },
  software: { ar: "برمجيات", en: "Software" }, marketing: { ar: "تسويق", en: "Marketing" },
  hardware: { ar: "أجهزة", en: "Hardware" }, travel: { ar: "سفر", en: "Travel" },
  services: { ar: "خدمات", en: "Services" }
};
const STAGES = ["new", "contacted", "qualified", "proposal", "won", "lost"];
const STAGE_BADGE = { new: "b-muted", contacted: "b-info", qualified: "b-cyan", proposal: "b-violet", won: "b-ok", lost: "b-danger" };
const PROJ_BADGE = { planning: "b-muted", active: "b-info", at_risk: "b-warn", done: "b-ok" };
const TASK_BADGE = { todo: "b-muted", doing: "b-info", review: "b-violet", done: "b-ok" };
const PRI_BADGE = { low: "b-muted", medium: "b-info", high: "b-warn", urgent: "b-danger" };
const INV_BADGE = { draft: "b-muted", sent: "b-info", paid: "b-ok", overdue: "b-danger" };
const UI = { calMonth: "", calDay: "", taskQ: "", taskStatus: "all", taskPriority: "all", taskOverdue: false, taskProject: "all", crmQ: "", invStatus: "all" };
const OR_STATE = {};

/* ---------------- schemas for generic CRUD ---------------- */
const SCHEMAS = {
  customers: {
    coll: "customers", prefix: "cus", titleKey: "crm.new_customer", editKey: "crm.customer",
    fields: [
      { k: "name", labelKey: "crm.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "crm.f.nameEn", type: "text" },
      { k: "company", labelKey: "crm.f.company", type: "text" },
      { k: "email", labelKey: "crm.f.email", type: "text" },
      { k: "phone", labelKey: "crm.f.phone", type: "text" },
      { k: "segment", labelKey: "crm.f.segment", type: "select", opts: ["enterprise", "smb", "startup", "individual"], optPrefix: "crm.seg." },
      { k: "owner", labelKey: "crm.f.owner", type: "text" },
      { k: "value", labelKey: "crm.f.value", type: "number" },
      { k: "since", labelKey: "crm.f.since", type: "date" }
    ]
  },
  leads: {
    coll: "leads", prefix: "led", titleKey: "crm.new_lead", editKey: "crm.lead",
    fields: [
      { k: "name", labelKey: "crm.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "crm.f.nameEn", type: "text" },
      { k: "company", labelKey: "crm.f.company", type: "text" },
      { k: "value", labelKey: "crm.f.value", type: "number" },
      { k: "stage", labelKey: "crm.f.stage", type: "select", opts: STAGES, optPrefix: "crm.stage." },
      { k: "probability", labelKey: "crm.f.probability", type: "number" },
      { k: "source", labelKey: "crm.f.source", type: "text" },
      { k: "owner", labelKey: "crm.f.owner", type: "text" },
      { k: "due", labelKey: "common.due", type: "date" }
    ]
  },
  projects: {
    coll: "projects", prefix: "prj", titleKey: "proj.new", editKey: "proj.title",
    fields: [
      { k: "name", labelKey: "proj.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "proj.f.nameEn", type: "text" },
      { k: "client", labelKey: "proj.f.client", type: "text" },
      { k: "manager", labelKey: "proj.f.manager", type: "text" },
      { k: "start", labelKey: "proj.f.start", type: "date" },
      { k: "end", labelKey: "proj.f.end", type: "date" },
      { k: "budget", labelKey: "proj.f.budget", type: "number" },
      { k: "spent", labelKey: "proj.f.spent", type: "number" },
      { k: "status", labelKey: "common.status", type: "select", opts: ["planning", "active", "at_risk", "done"], optPrefix: "proj.status." }
    ]
  },
  tasks: {
    coll: "tasks", prefix: "tsk", titleKey: "task.new", editKey: "task.title",
    fields: [
      { k: "title", labelKey: "task.f.title", type: "text", req: true },
      { k: "projectId", labelKey: "task.f.project", type: "selectDynamic", source: "projects" },
      { k: "assignee", labelKey: "task.f.assignee", type: "selectDynamic", source: "employees" },
      { k: "start", labelKey: "proj.f.start", type: "date" },
      { k: "due", labelKey: "task.f.due", type: "date" },
      { k: "status", labelKey: "task.f.status", type: "select", opts: ["todo", "doing", "review", "done"], optPrefix: "task.status." },
      { k: "priority", labelKey: "task.f.priority", type: "select", opts: ["low", "medium", "high", "urgent"], optPrefix: "task.pri." },
      { k: "desc", labelKey: "task.f.desc", type: "textarea" }
    ]
  },
  notes: {
    coll: "notes", prefix: "note", titleKey: "kn.new", editKey: "kn.title",
    fields: [
      { k: "title", labelKey: "kn.f.title", type: "text", req: true },
      { k: "tags", labelKey: "kn.f.tags", type: "text" },
      { k: "link", labelKey: "kn.f.link", type: "text" },
      { k: "body", labelKey: "kn.f.body", type: "textarea" }
    ]
  },
  appointments: {
    coll: "appointments", prefix: "apt", titleKey: "cal.new", editKey: "cal.new",
    fields: [
      { k: "title", labelKey: "cal.f.title", type: "text", req: true },
      { k: "date", labelKey: "cal.f.date", type: "date", req: true },
      { k: "start", labelKey: "cal.f.start", type: "text", req: true },
      { k: "end", labelKey: "cal.f.end", type: "text", req: true },
      { k: "withWho", labelKey: "cal.f.with", type: "text" },
      { k: "place", labelKey: "cal.f.place", type: "text" },
      { k: "notes", labelKey: "cal.f.notes", type: "textarea" }
    ]
  },
  leaves: {
    coll: "leaves", prefix: "lv", titleKey: "hr.lv.new", editKey: "hr.lv.new",
    defaults: { status: "pending", decided: "" },
    fields: [
      { k: "empId", labelKey: "hr.f.name", type: "selectDynamic", source: "employeesId" },
      { k: "type", labelKey: "hr.lv.f.type", type: "select", opts: ["annual", "sick", "unpaid"], optPrefix: "hr.lv.type." },
      { k: "from", labelKey: "hr.lv.f.from", type: "date", req: true },
      { k: "to", labelKey: "hr.lv.f.to", type: "date", req: true },
      { k: "reason", labelKey: "hr.lv.f.reason", type: "text" }
    ]
  },
  risks: {
    coll: "risks", prefix: "rsk", titleKey: "risk.new", editKey: "risk.edit",
    defaults: { status: "open", likelihood: 3, impact: 3 },
    fields: [
      { k: "title", labelKey: "risk.f.title", type: "text", req: true },
      { k: "category", labelKey: "risk.f.cat", type: "select", opts: ["fin", "ops", "legal", "cyber", "people", "market"], optPrefix: "risk.cat." },
      { k: "likelihood", labelKey: "risk.f.likelihood", type: "number" },
      { k: "impact", labelKey: "risk.f.impact", type: "number" },
      { k: "cost", labelKey: "risk.f.cost", type: "number" },
      { k: "owner", labelKey: "risk.f.owner", type: "text" },
      { k: "status", labelKey: "risk.f.status", type: "select", opts: ["open", "mitigating", "closed"], optPrefix: "risk.st." },
      { k: "mitigation", labelKey: "risk.f.mitigation", type: "textarea" },
      { k: "review", labelKey: "risk.f.review", type: "date" }
    ]
  },
  automations: {
    coll: "automations", prefix: "aut", titleKey: "au.new", editKey: "au.edit",
    defaults: { enabled: true, priority: "high", param: 0 },
    onSave: (c) => { const err = typeof ruleCheck === "function" ? ruleCheck(c) : ""; if (err) { toast(err, "err"); return false; } return true; },
    fields: [
      { k: "name", labelKey: "au.f.name", type: "text", req: true },
      { k: "trigger", labelKey: "au.f.trigger", type: "select", opts: ["invoice_overdue", "invoice_amount", "stock_low", "task_overdue", "leave_pending", "customer_idle", "expense_large", "project_deadline"], optPrefix: "au.tr." },
      { k: "param", labelKey: "au.f.param", type: "number" },
      { k: "action", labelKey: "au.f.action", type: "select", opts: ["create_task", "create_note", "raise_priority"], optPrefix: "au.ac." },
      { k: "title", labelKey: "au.f.title", type: "text" },
      { k: "priority", labelKey: "au.f.priority", type: "select", opts: ["low", "medium", "high", "urgent"], optPrefix: "task.pri." }
    ]
  },
  invoices: {
    coll: "invoices", prefix: "inv", titleKey: "fin.new_invoice", editKey: "fin.invoice",
    fields: [
      { k: "number", labelKey: "fin.f.number", type: "text", req: true },
      { k: "customer", labelKey: "fin.f.customer", type: "selectDynamic", source: "customers" },
      { k: "issue", labelKey: "fin.f.issue", type: "date" },
      { k: "due", labelKey: "fin.f.due", type: "date" },
      { k: "amount", labelKey: "fin.f.amount", type: "number", req: true },
      { k: "status", labelKey: "fin.f.status", type: "select", opts: ["draft", "sent", "paid", "overdue"], optPrefix: "fin.inv." }
    ]
  },
  expenses: {
    coll: "expenses", prefix: "exp", titleKey: "fin.new_expense", editKey: "fin.f.category",
    fields: [
      { k: "category", labelKey: "fin.f.category", type: "select", opts: Object.keys(EXP_CATS), optMap: "EXP_CATS" },
      { k: "vendor", labelKey: "fin.f.vendor", type: "text" },
      { k: "date", labelKey: "fin.f.date", type: "date" },
      { k: "amount", labelKey: "fin.f.amount", type: "number", req: true },
      { k: "notes", labelKey: "fin.f.notes", type: "textarea" }
    ]
  },
  employees: {
    coll: "employees", prefix: "emp", titleKey: "hr.new", editKey: "hr.f.name",
    fields: [
      { k: "name", labelKey: "hr.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "hr.f.nameEn", type: "text" },
      { k: "role", labelKey: "hr.f.role", type: "text" },
      { k: "dept", labelKey: "hr.f.dept", type: "select", opts: Object.keys(DEPTS), optMap: "DEPTS" },
      { k: "email", labelKey: "hr.f.email", type: "text" },
      { k: "salary", labelKey: "hr.f.salary", type: "number" },
      { k: "hired", labelKey: "hr.f.hired", type: "date" },
      { k: "status", labelKey: "hr.f.status", type: "select", opts: ["active", "leave", "ended"], optPrefix: "hr.status." },
      { k: "performance", labelKey: "hr.f.performance", type: "number" }
    ]
  },
  inventory: {
    coll: "inventory", prefix: "itm", titleKey: "inv.new", editKey: "inv.f.name",
    fields: [
      { k: "name", labelKey: "inv.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "inv.f.nameEn", type: "text" },
      { k: "sku", labelKey: "inv.f.sku", type: "text" },
      { k: "qty", labelKey: "inv.f.qty", type: "number" },
      { k: "reorder", labelKey: "inv.f.reorder", type: "number" },
      { k: "cost", labelKey: "inv.f.cost", type: "number" },
      { k: "price", labelKey: "inv.f.price", type: "number" },
      { k: "warehouse", labelKey: "inv.f.warehouse", type: "text" },
      { k: "supplier", labelKey: "inv.f.supplier", type: "text" },
      { k: "demand", label: "Annual demand", labelAr: "الطلب السنوي", type: "number" },
      { k: "orderCost", label: "Ordering cost", labelAr: "تكلفة الطلب", type: "number" },
      { k: "holdCost", label: "Holding cost / unit / year", labelAr: "تكلفة التخزين للوحدة/سنة", type: "number" },
      { k: "lead", label: "Lead time (days)", labelAr: "مدة التوريد (يوم)", type: "number" },
      { k: "dev", label: "Daily demand std. dev.", labelAr: "انحراف الطلب اليومي", type: "number" }
    ]
  },
  ptasks: { coll: "tasks", prefix: "pt", personal: true, titleKey: "per.new_task", editKey: "per.f.title", fields: [
      { k: "title", labelKey: "per.f.title", type: "text", req: true },
      { k: "due", labelKey: "per.f.due", type: "date" },
      { k: "done", labelKey: "per.f.done", type: "checkbox" }
    ] },
  pgoals: { coll: "goals", prefix: "goal", personal: true, titleKey: "per.new_goal", editKey: "per.f.title", fields: [
      { k: "title", labelKey: "per.f.title", type: "text", req: true },
      { k: "target", labelKey: "per.f.target", type: "number" },
      { k: "current", labelKey: "per.f.current", type: "number" },
      { k: "unit", labelKey: "per.f.unit", type: "text" },
      { k: "deadline", labelKey: "per.f.deadline", type: "date" }
    ] },
  phabits: { coll: "habits", prefix: "hab", personal: true, titleKey: "per.new_habit", editKey: "per.f.habit", fields: [
      { k: "name", labelKey: "per.f.habit", type: "text", req: true },
      { k: "nameEn", labelKey: "hr.f.nameEn", type: "text" }
    ] },
  pexpenses: { coll: "expenses", prefix: "pex", personal: true, titleKey: "per.new_expense", editKey: "per.f.category", fields: [
      { k: "category", labelKey: "per.f.category", type: "text", req: true },
      { k: "amount", labelKey: "common.amount", type: "number", req: true },
      { k: "date", labelKey: "common.date", type: "date" },
      { k: "notes", labelKey: "common.notes", type: "textarea" }
    ] }
};

/* ---------------- shell ---------------- */
const NAV = [
  { group: "nav.group.business", items: [
    { id: "dashboard", icon: "grid" }, { id: "search", icon: "search" }, { id: "notifications", icon: "bell" }, { id: "crm", icon: "users" }, { id: "projects", icon: "folder" },
    { id: "tasks", icon: "check" }, { id: "collab", icon: "users" }, { id: "calendar", icon: "clock" }, { id: "knowledge", icon: "book" }, { id: "docs", icon: "folder" }, { id: "finance", icon: "wallet" }, { id: "ledger", icon: "wallet" }, { id: "hr", icon: "briefcase" },
    { id: "inventory", icon: "box" }, { id: "contracts", icon: "briefcase" }, { id: "quality", icon: "checkCircle" }, { id: "innovation", icon: "sparkles" }, { id: "procurement", icon: "cube" }, { id: "operations", icon: "zap" }
  ] },
  { group: "nav.group.intel", items: [
    { id: "bi", icon: "bars" }, { id: "twin", icon: "cube" }, { id: "or", icon: "sigma" }, { id: "aior", icon: "sigma" }, { id: "salesagent", icon: "trend" }, { id: "knowledgeagent", icon: "book" }, { id: "opsagent", icon: "activity" }, { id: "portal", icon: "external" }, { id: "integrations", icon: "layers" }, { id: "workforce", icon: "users" }, { id: "industry", icon: "layers" }, { id: "esg", icon: "globe" }, { id: "globalbi", icon: "globe" }, { id: "competitive", icon: "gauge" }, { id: "eco", icon: "layers" }, { id: "planner", icon: "bars" }, { id: "nlp", icon: "trend" }, { id: "ai", icon: "sparkles" }, { id: "intel", icon: "users" }, { id: "risk", icon: "shield" }, { id: "strategy", icon: "bars" }, { id: "mining", icon: "activity" }, { id: "automation", icon: "zap" }, { id: "workflow", icon: "layers" }, { id: "events", icon: "globe" }
  ] },
  { group: "nav.group.personal", items: [{ id: "personal", icon: "heart" }, { id: "pcal", icon: "calendar" }, { id: "learning", icon: "book" }, { id: "story", icon: "sparkles" }] },
  { group: "nav.group.system", items: [{ id: "plans", icon: "wallet" }, { id: "continuity", icon: "shield" }, { id: "companies", icon: "briefcase" }, { id: "holding", icon: "layers" }, { id: "team", icon: "users" }, { id: "api", icon: "layers" }, { id: "security", icon: "shield" }, { id: "settings", icon: "settings" }] }
];

function route() {
  const h = (location.hash || "#/dashboard").replace(/^#\/?/, "");
  const parts = h.split("/").filter(Boolean);
  return { name: parts[0] || "dashboard", p1: parts[1] || "", p2: parts[2] || "" };
}

/* Per-module completeness notes. Each module states on screen what is complete,
   what is limited, and what needs a server, so nothing incomplete reads as done. */
const MODULE_STATE = {
  dashboard: "complete", crm: "complete", tasks: "complete", or: "complete",
  personal: "complete", settings: "complete", calendar: "limited", knowledge: "limited",
  projects: "limited", finance: "limited", hr: "limited", inventory: "limited",
  ai: "limited", automation: "limited", risk: "complete", intel: "complete", bi: "complete", twin: "complete"
, ledger: "limited", search: "complete", notifications: "limited", plans: "complete", continuity: "complete", story: "limited", team: "complete", pcal: "complete", docs: "complete", companies: "complete", holding: "complete", operations: "complete", strategy: "complete", learning: "complete", workflow: "complete", mining: "complete", nlp: "complete", security: "complete", api: "complete", planner: "complete", contracts: "complete", quality: "complete", innovation: "complete", procurement: "complete", aior: "complete", salesagent: "complete", knowledgeagent: "complete", opsagent: "complete", portal: "complete", integrations: "limited", events: "complete", collab: "complete", workforce: "complete", industry: "complete", esg: "complete", globalbi: "complete", competitive: "complete", eco: "complete" };
function moduleNote(name) {
  if (!nxStarted()) return "";
  const st = MODULE_STATE[name];
  if (!st) return "";
  const ic = st === "complete" ? "checkCircle" : st === "limited" ? "alert" : "info";
  const label = t(st === "complete" ? "note.complete" : st === "limited" ? "note.limited" : "note.server");
  const text = t("note." + name);
  if (!text || text === "note." + name) return "";
  return '<div class="modnote modnote-' + st + '">' + icon(ic, 14) +
    "<b>" + esc(label) + "</b><span>" + esc(text) + "</span></div>";
}

function shellHTML() {
  const r = route();
  const planMods = (typeof DB !== "undefined" && DB.data && DB.data.plan && DB.data.plan.modules) || null;
  const nav = NAV.map((g) => '<div class="nav-group"><div class="nav-group-label">' + esc(t(g.group)) + "</div>" +
    g.items.map((it) => {
      const active = r.name === it.id ? " is-active" : "";
      const locked = !!planMods && planMods.indexOf(it.id) === -1;
      return '<a class="nav-item' + active + '" href="#/' + it.id + '" data-nav="' + it.id + '"' + (active ? ' aria-current="page"' : "") + ">" + icon(it.icon, 17) +
        "<span>" + esc(t("nav." + it.id)) + "</span>" + (it.soon ? '<span class="soon">' + esc(t("common.soon")) + "</span>" : "") +
        (locked ? '<span class="soon">' + esc(L("مش في خطتك", "Not in plan")) + "</span>" : "") + "</a>";
    }).join("") + "</div>").join("");
  return '<a class="skip-link" href="#page" data-act="skip">' + esc(L("تخطّي إلى المحتوى", "Skip to content")) + "</a>" + '<div class="app">' +
    '<aside class="sidebar" id="sidebar">' +
      '<a class="brand" href="index.html"><span class="brand-mark"></span><span>NEXORA</span></a>' +
      nav +
      '<div class="sidebar-foot">' + esc(t("app.os")) + "<br>" + esc(t("app.demo_notice")) + "</div>" +
    "</aside>" +
    '<div class="scrim" id="scrim" data-act="closemenu"></div>' +
    '<div class="main">' +
      '<header class="topbar">' +
        '<button class="icon-btn menu-btn" data-act="menu" aria-label="' + esc(L("القائمة", "Menu")) + '">' + icon("menu") + "</button>" +
        '<div class="gsearch"><span class="gsearch-ic">' + icon("search", 17) + "</span>" +
          '<input class="input" id="gsearch" type="search" placeholder="' + esc(t("top.search")) + '" autocomplete="off">' +
          '<div class="gsearch-results hide" id="gresults"></div></div>' +
        '<div class="topbar-actions">' +
          '<button class="icon-btn" data-act="lang" title="' + esc(t("common.language")) + '" aria-label="' + esc(t("common.language")) + '">' + icon("globe", 17) + "</button>" +
          '<button class="icon-btn" data-act="theme" title="' + esc(t("common.theme")) + '" aria-label="' + esc(t("common.theme")) + '">' + icon(APP.theme === "dark" ? "sun" : "moon", 17) + "</button>" +
          '<div class="bell"><button class="icon-btn" data-act="bell" aria-label="' + esc(t("top.notifications")) + '">' + icon("bell", 17) +
            '<span class="dot-badge" id="bellCount">0</span></button><div class="popover hide" id="bellPop"></div></div>' +
          '<div class="avatar">N</div>' +
        "</div>" +
      "</header>" +
      '<main class="page" id="page" tabindex="-1"></main>' +
    "</div></div>";
}

/* ---------------- generic table / form ---------------- */
function dataTable(cols, rows, opts) {
  const o = opts || {};
  if (!rows.length) return emptyState(o.empty || t("common.no_data"), o.emptyHint, o.icon);
  return '<div class="table-wrap"><table class="tbl"><thead><tr>' +
    cols.map((c) => '<th' + (c.align === "end" ? ' style="text-align:end"' : "") + ">" + esc(c.label) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + cols.map((c) => '<td' + (c.align === "end" ? ' style="text-align:end"' : "") + ">" + c.render(r) + "</td>").join("") + "</tr>").join("") +
    "</tbody></table></div>";
}
function rowActions(schema, id) {
  return '<div class="t-actions">' +
    '<button class="btn-quiet" data-act="edit" data-schema="' + schema + '" data-id="' + id + '" aria-label="' + esc(t("common.edit")) + '" title="' + esc(t("common.edit")) + '">' + icon("edit", 15) + "</button>" +
    '<button class="btn-quiet" data-act="del" data-schema="' + schema + '" data-id="' + id + '" aria-label="' + esc(t("common.delete")) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 15) + "</button></div>";
}
function fieldLabel(f) { return f.labelKey ? t(f.labelKey) : (isAr() ? (f.labelAr || f.label) : f.label); }
function optionsFor(f) {
  if (f.type === "selectDynamic") {
    const src = f.source;
    if (src === "projects") return [["", "—"]].concat(DB.data.projects.map((p) => [p.id, pick(p, "name")]));
    if (src === "customers") return [["", "—"]].concat(DB.data.customers.map((c) => [c.name, pick(c, "name")]));
    if (src === "employees") return [["", "—"]].concat(DB.data.employees.map((e) => [e.name, pick(e, "name")]));
    if (src === "studyPlans") return [["", "—"]].concat(((DB.personal && DB.personal.studyPlans) || []).map((p) => [p.id, p.title || p.id]));
    if (src === "objectives") return [["", "—"]].concat((DB.data.objectives || []).map((o) => [o.id, o.title || o.id]));
    if (src === "employeesId") return [["", "—"]].concat(DB.data.employees.map((e) => [e.id, pick(e, "name")]));
    return [];
  }
  const map = f.optMap === "DEPTS" ? DEPTS : f.optMap === "EXP_CATS" ? EXP_CATS : null;
  return (f.opts || []).map((o) => [o, map ? (map[o] ? L(map[o].ar, map[o].en) : o) : f.optPrefix ? t(f.optPrefix + o) : o]);
}
function formHTML(schema, rec) {
  return '<div class="grid g2" style="gap:14px">' + schema.fields.map((f) => {
    const val = rec && rec[f.k] !== undefined ? rec[f.k] : (f.k === "due" || f.k === "date" ? todayISO() : "");
    let input;
    if (f.type === "select" || f.type === "selectDynamic") {
      input = '<select class="select" name="' + f.k + '">' + optionsFor(f).map((o) =>
        '<option value="' + esc(o[0]) + '"' + (String(val) === String(o[0]) ? " selected" : "") + ">" + esc(o[1]) + "</option>").join("") + "</select>";
    } else if (f.type === "textarea") {
      input = '<textarea class="textarea" name="' + f.k + '">' + esc(val) + "</textarea>";
    } else if (f.type === "checkbox") {
      return '<label class="field" style="flex-direction:row;align-items:center;gap:9px"><input type="checkbox" name="' + f.k + '"' + (val ? " checked" : "") + "><span>" + esc(fieldLabel(f)) + "</span></label>";
    } else {
      input = '<input class="input" type="' + (f.type === "number" ? "number" : f.type === "date" ? "date" : "text") + '" name="' + f.k + '" value="' + esc(val) + '"' +
        (f.type === "number" ? ' step="any"' : "") + ">";
    }
    return '<div class="field">' + (f.type === "checkbox" ? "" : "<label>" + esc(fieldLabel(f)) + (f.req ? " *" : "") + "</label>") + input + "</div>";
  }).join("") + "</div>";
}
function openRecordForm(schemaKey, id) {
  const s = SCHEMAS[schemaKey];
  const store = s.personal ? DB.personal : DB.data;
  const rec = id ? store[s.coll].find((x) => x.id === id) : null;
  openModal({
    title: t(rec ? "common.edit" : s.titleKey) + (rec ? "" : ""),
    sub: rec ? pick(rec, "name") || rec.title || "" : "",
    body: formHTML(s, rec),
    onSubmit: (host) => {
      if (!s.personal && !DB.allow("write")) return;
      const patch = {}; let ok = true;
      s.fields.forEach((f) => {
        const el = host.querySelector('[name="' + f.k + '"]');
        if (!el) return;
        let v = f.type === "checkbox" ? el.checked : el.value;
        if (f.type === "number") v = v === "" ? 0 : Number(v);
        if (f.req && (v === "" || v === null)) { ok = false; el.style.borderColor = "var(--danger)"; }
        patch[f.k] = v;
      });
      if (!ok) { toast(t("common.required"), "err"); return; }
      /* a schema may veto its own save (the appointment form refuses an overlap) */
      const candidate = rec ? Object.assign({}, rec, patch) : Object.assign({}, s.defaults || {}, patch);
      if (s.onSave && s.onSave(candidate, patch) === false) return;
      if (rec) {
        Object.assign(rec, patch);
        s.personal ? DB.flushPersonal() : DB.flush();
      } else {
        const next = Object.assign({}, s.defaults || {}, { id: uid(s.prefix) }, patch);
        if (s.personal) { DB.personal[s.coll].unshift(next); DB.flushPersonal(); }
        else DB.add(s.coll, next);
      }
      closeModal(); toast(t("common.saved"));
    }
  });
  /* a read-only role is told before it fills the form, not after it presses save */
  if (!s.personal && typeof Tenancy !== "undefined" && !Tenancy.can("write")) {
    const b = document.querySelector("#overlay [data-submit='1']");
    if (b) { b.disabled = true; b.setAttribute("aria-disabled", "true"); }
    const mb = document.querySelector("#overlay .modal-b");
    if (mb) mb.insertAdjacentHTML("afterbegin", '<p class="small muted">' + esc(L("الدور الحالي للقراءة بس، فمينفعش تحفظ من هنا. غيّر الدور من شاشة الفريق والصلاحيات.", "The current role is read-only, so this cannot be saved here. Change the role on the Team and roles screen.")) + "</p>");
  }
}
function deleteRecord(schemaKey, id) {
  const s = SCHEMAS[schemaKey];
  if (!s.personal && !DB.allow("delete")) return;
  confirmDialog(t("common.confirm_delete"), t("common.confirm_delete_q"), () => {
    if (s.personal) {
      const i = DB.personal[s.coll].findIndex((x) => x.id === id);
      if (i > -1) DB.personal[s.coll].splice(i, 1);
      DB.flushPersonal();
    } else DB.remove(s.coll, id);
    toast(t("common.deleted"));
  });
}

/* computed helpers live in domain.js */

function demoChip() {
  return '<div class="note" style="margin-bottom:10px">' + icon("alert", 15) + "<span>" + esc(L("اللي بتشوفه ده مثال جاهز، مش بياناتك.", "What you see is a ready example, not your data.")) +
    '</span><button class="btn btn-ghost btn-sm" style="margin-inline-start:8px" data-act="demo-clear">' + esc(L("امسح المثال وابدأ ببياناتي", "Clear the sample and start with my data")) + "</button></div>";
}

/* ---------------- first run ---------------- */
function viewStart() {
  return '<div class="page-head"><div><div class="card-title">' + esc(L("أهلاً في نيكسورا", "Welcome to NEXORA")) + '</div>' +
    '<div class="card-sub">' + esc(L("المنصة شغالة على جهازك وبياناتك مش بتطلع منه. ابدأ ببياناتك الحقيقية، أو شوف مثال جاهز الأول وامسحه وقت ما تحب.", "The platform runs on your device and your data never leaves it. Start with your own data, or look at a ready example first and clear it whenever you like.")) + "</div></div></div>" +
    '<div class="row" style="gap:10px;flex-wrap:wrap"><button class="btn btn-primary" data-act="start-mine">' + esc(L("ابدأ ببياناتي", "Start with my data")) + "</button>" +
    '<button class="btn btn-ghost" data-act="start-demo">' + esc(L("شوف مثال جاهز", "See a ready example")) + "</button></div>";
}

/* ---------------- dashboard ---------------- */
function kpi(label, value, foot, trend, spark) {
  return '<div class="kpi"><div class="kpi-label">' + esc(label) + '</div><div class="kpi-val num">' + value + "</div>" +
    '<div class="kpi-foot">' + (trend ? trend : "") + (foot ? "<span>" + esc(foot) + "</span>" : "") + "</div>" +
    (spark ? sparkline(spark, "#7545E8") : "") + "</div>";
}

function viewDashboard() {
  const d = DB.data;
  const { months, rev, exp } = moneySeries();
  const totalRev = rev.reduce((a, b) => a + b, 0);
  const totalExp = exp.reduce((a, b) => a + b, 0);
  const profit = totalRev - totalExp;
  const openLeads = d.leads.filter((l) => l.stage !== "won" && l.stage !== "lost");
  const pipeline = openLeads.reduce((a, b) => a + Number(b.value || 0), 0);
  const st = taskStats();
  const lastMonthRev = rev[rev.length - 2] || 0, thisMonthRev = rev[rev.length - 1] || 0;
  const delta = lastMonthRev ? Math.round(((thisMonthRev - lastMonthRev) / lastMonthRev) * 100) : 0;

  const statusCounts = ["todo", "doing", "review", "done"].map((s) => ({ label: t("task.status." + s), value: d.tasks.filter((x) => x.status === s).length, color: { todo: "#8490A8", doing: "#4C8DF6", review: "#7545E8", done: "#25C08A" }[s] }));
  const stageRows = STAGES.filter((s) => s !== "lost").map((s) => {
    const items = d.leads.filter((l) => l.stage === s);
    return { label: t("crm.stage." + s), value: items.reduce((a, b) => a + Number(b.value || 0), 0), display: fmtMoney(items.reduce((a, b) => a + Number(b.value || 0), 0), true), color: { new: "#8490A8", contacted: "#4C8DF6", qualified: "#00C9E8", proposal: "#7545E8", won: "#25C08A" }[s] };
  });
  const activeProjects = d.projects.filter((p) => p.status !== "done");
  const projRows = activeProjects.map((p) => { const pr = projectProgress(p); return { label: pick(p, "name"), value: pr.pct, display: pr.pct + "%" }; });

  const alerts = computeAlerts();
  const upcoming = [].concat(
    d.tasks.filter((x) => x.status !== "done" && x.due).map((x) => ({ kind: "task", date: x.due, title: x.title, who: x.assignee, href: "#/tasks" })),
    d.invoices.filter((i) => i.status !== "paid" && i.due).map((i) => ({ kind: "invoice", date: i.due, title: i.number + " — " + i.customer, who: fmtMoney(i.amount), href: "#/finance/invoices" }))
  ).filter((x) => x.date >= todayISO()).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 6);

  return '<div class="page-head"><div><div class="crumbs">' + esc(d.company ? pick(d.company, "name") : "") + "</div>" +
      "<h1>" + esc(t("dash.title")) + '</h1><p class="sub">' + esc(t("dash.sub")) + "</p></div>" +
      '<div class="page-actions"><button class="btn btn-ghost" data-act="go" data-href="#/or">' + icon("sigma", 16) + esc(t("nav.or")) + "</button>" +
      '<button class="btn btn-primary" data-act="new" data-schema="tasks">' + icon("plus", 16) + esc(t("task.new")) + "</button></div></div>" +

    '<div class="kpis">' +
      kpi(t("dash.kpi.revenue"), fmtMoney(totalRev, true), L("آخر ٦ شهور", "last 6 months"), '<span class="' + (delta >= 0 ? "trend-up" : "trend-down") + '">' + (delta >= 0 ? "▲ " : "▼ ") + Math.abs(delta) + "%</span>", rev) +
      kpi(t("dash.kpi.expenses"), fmtMoney(totalExp, true), L("آخر ٦ شهور", "last 6 months"), "", exp) +
      kpi(t("dash.kpi.profit"), fmtMoney(profit, true), L("هامش " + (totalRev ? Math.round((profit / totalRev) * 100) : 0) + "%", Math.round(totalRev ? (profit / totalRev) * 100 : 0) + "% margin")) +
      kpi(t("dash.kpi.pipeline"), fmtMoney(pipeline, true), L(openLeads.length + " فرصة مفتوحة", openLeads.length + " open deals")) +
    "</div>" +

    '<div class="grid g2" style="margin-top:16px">' +
      card(t("dash.chart.money"), t("dash.chart.money_sub"),
        lineChart([
          { name: t("dash.kpi.revenue"), color: "#7545E8", points: rev },
          { name: t("dash.kpi.expenses"), color: "#00C9E8", points: exp }
        ], months.map((m) => m.label)) + legend([{ label: t("dash.kpi.revenue"), color: "#7545E8" }, { label: t("dash.kpi.expenses"), color: "#00C9E8" }])) +
      card(t("dash.chart.pipeline"), t("dash.chart.pipeline_sub"), hbarList(stageRows)) +
    "</div>" +

    '<div class="grid g3" style="margin-top:16px">' +
      card(t("dash.chart.tasks"), t("dash.chart.tasks_sub"),
        '<div class="row" style="gap:18px;flex-wrap:wrap"><div>' + donutChart(statusCounts, { size: 150, center: String(st.open), sub: t("task.count_open") }) + "</div>" +
        '<div class="stack" style="gap:8px;flex:1 1 120px">' + statusCounts.map((s) =>
          '<div class="row-between small"><span class="row" style="gap:8px"><i style="width:8px;height:8px;border-radius:3px;background:' + s.color + '"></i>' + esc(s.label) + '</span><b class="num">' + s.value + "</b></div>").join("") + "</div></div>") +
      card(t("dash.chart.projects"), t("dash.chart.projects_sub"), projRows.length ? hbarList(projRows) : emptyState(t("proj.empty"), "", "folder")) +
      card(t("dash.quick"), t("dash.quick_sub"),
        '<div class="stack" style="gap:9px">' +
        ['customers', 'leads', 'tasks', 'invoices'].map((k) =>
          '<button class="btn btn-ghost" style="justify-content:flex-start" data-act="new" data-schema="' + k + '">' + icon("plus", 15) + esc(t(SCHEMAS[k].titleKey)) + "</button>").join("") +
        "</div>") +
    "</div>" +

    '<div class="grid g2" style="margin-top:16px">' +
      card(t("dash.attention"), t("dash.attention_sub"),
        alerts.length ? '<div class="stack" style="gap:10px">' + alerts.map((a) =>
          '<a href="' + a.href + '" class="row" style="gap:11px;padding:11px 13px;border:1px solid var(--line);border-radius:12px;background:rgba(248,250,255,.03)">' +
          '<span style="color:var(--warn)">' + icon(a.icon, 18) + "</span><span class=\"grow\"><div style=\"font-size:13px;font-weight:600\">" + esc(a.title) + '</div><div class="small muted">' + esc(a.sub) + "</div></span>" +
          '<span class="muted">' + icon("chevronRight", 15) + "</span></a>").join("") + "</div>"
          : '<div class="empty"><div class="empty-ic">' + icon("checkCircle", 22) + "</div><h4>" + esc(t("dash.all_clear")) + '</h4><p class="small">' + esc(t("dash.all_clear_sub")) + "</p></div>") +
      card(t("dash.activity"), t("dash.activity_sub"),
        upcoming.length ? '<div class="stack" style="gap:2px">' + upcoming.map((u) =>
          '<a href="' + u.href + '" class="row-between" style="padding:10px 2px;border-bottom:1px solid var(--line)">' +
          '<span class="row" style="gap:9px;min-width:0"><span class="muted">' + icon(u.kind === "task" ? "check" : "wallet", 15) + "</span>" +
          '<span style="min-width:0"><div style="font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(u.title) + '</div>' +
          '<div class="small muted">' + esc(u.who || "") + "</div></span></span>" +
          '<span class="small muted nowrap">' + esc(fmtDate(u.date)) + "</span></a>").join("") + "</div>"
          : emptyState(t("common.no_data"), "", "calendar")) +
    "</div>";
}

/* ---------------- CRM ---------------- */
function viewCRM(sub) {
  const d = DB.data;
  const tab = sub === "leads" ? "leads" : "customers";
  const q = UI.crmQ.toLowerCase();
  const tabsHTML = '<div class="tabs"><a class="tab' + (tab === "customers" ? " is-active" : "") + '" href="#/crm/customers">' + esc(t("crm.tab.customers")) + " (" + d.customers.length + ')</a>' +
    '<a class="tab' + (tab === "leads" ? " is-active" : "") + '" href="#/crm/leads">' + esc(t("crm.tab.leads")) + " (" + d.leads.length + ")</a></div>";

  const head = '<div class="page-head"><div><h1>' + esc(t("crm.title")) + '</h1><p class="sub">' + esc(t("crm.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="' + tab + '">' + icon("plus", 16) + esc(t(SCHEMAS[tab].titleKey)) + "</button></div></div>";

  const toolbar = '<div class="toolbar"><input class="input search-input" id="crmQ" placeholder="' + esc(t("crm.search_ph")) + '" value="' + esc(UI.crmQ) + '"><div class="spacer"></div>' + tabsHTML + "</div>";

  if (tab === "customers") {
    const rows = d.customers.filter((c) => !q || (c.name + " " + (c.nameEn || "") + " " + (c.company || "")).toLowerCase().includes(q));
    const body = dataTable([
      { label: t("crm.f.name"), render: (r) => '<a class="cell-main" href="#/crm/customer/' + r.id + '">' + esc(pick(r, "name")) + '</a><div class="cell-sub">' + esc(r.company || "") + "</div>" },
      { label: t("crm.f.segment"), render: (r) => badge(t("crm.seg." + r.segment), r.segment === "enterprise" ? "b-violet" : r.segment === "individual" ? "b-muted" : "b-cyan") },
      { label: t("crm.f.owner"), render: (r) => esc(dn(r.owner) || "—") },
      { label: t("crm.f.phone"), render: (r) => '<span class="num small">' + esc(r.phone || "—") + "</span>" },
      { label: t("crm.f.value"), align: "end", render: (r) => '<span class="num">' + fmtMoney(r.value) + "</span>" },
      { label: t("crm.f.since"), render: (r) => '<span class="small muted">' + esc(fmtDate(r.since)) + "</span>" },
      { label: t("common.actions"), align: "end", render: (r) => rowActions("customers", r.id) }
    ], rows, { empty: t("crm.empty_customers"), icon: "users" });
    return head + toolbar + '<div class="card card-tight">' + body + "</div>";
  }

  const open = d.leads.filter((l) => l.stage !== "won" && l.stage !== "lost");
  const weighted = open.reduce((a, b) => a + Number(b.value || 0) * (Number(b.probability || 0) / 100), 0);
  const total = open.reduce((a, b) => a + Number(b.value || 0), 0);
  const cols = STAGES.map((s) => {
    const items = d.leads.filter((l) => l.stage === s && (!q || (l.name + " " + (l.company || "")).toLowerCase().includes(q)));
    const val = items.reduce((a, b) => a + Number(b.value || 0), 0);
    return '<div class="kcol" data-stage="' + s + '"><div class="kcol-h"><span>' + esc(t("crm.stage." + s)) + '<span class="count">' + items.length + "</span></span>" +
      '<span class="small muted num">' + fmtMoney(val, true) + "</span></div>" +
      (items.length ? items.map((l) => {
        const idx = STAGES.indexOf(l.stage);
        return '<div class="kcard"><div class="kc-title">' + esc(pick(l, "name")) + '</div><div class="small muted">' + esc(l.company || "") + "</div>" +
          '<div class="kc-meta"><span class="kc-val num">' + fmtMoney(l.value, true) + "</span>" + badge(l.probability + "%", "b-cyan") +
          '<span class="nowrap">' + esc(fmtDate(l.due)) + "</span></div>" +
          '<div class="kc-actions">' +
          (idx > 0 ? '<button class="btn-quiet" data-act="stage" data-id="' + l.id + '" data-dir="-1" title="' + esc(t("crm.regress")) + '">' + icon("chevronLeft", 14) + "</button>" : "") +
          (idx < STAGES.length - 1 ? '<button class="btn-quiet" data-act="stage" data-id="' + l.id + '" data-dir="1" title="' + esc(t("crm.advance")) + '">' + icon("chevronRight", 14) + "</button>" : "") +
          '<button class="btn-quiet" data-act="edit" data-schema="leads" data-id="' + l.id + '" aria-label="' + esc(t("common.edit")) + '" title="' + esc(t("common.edit")) + '">' + icon("edit", 14) + "</button>" +
          '<button class="btn-quiet" data-act="del" data-schema="leads" data-id="' + l.id + '" aria-label="' + esc(t("common.delete")) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 14) + "</button>" +
          "</div></div>";
      }).join("") : '<div class="small muted" style="padding:10px 4px">' + esc(t("common.no_data")) + "</div>") + "</div>";
  }).join("");

  return head + toolbar +
    '<div class="grid g2" style="margin-bottom:16px">' +
      card(t("dash.kpi.pipeline"), t("crm.weighted_sub"), '<div class="row-between" style="align-items:flex-end;gap:20px"><div><div class="small muted">' + esc(t("dash.kpi.pipeline")) + '</div><div class="big-num num">' + fmtMoney(total, true) + "</div></div>" +
        '<div style="text-align:end"><div class="small muted">' + esc(t("crm.weighted")) + '</div><div class="big-num num" style="color:#67E5F7">' + fmtMoney(weighted, true) + "</div></div></div>") +
      card(t("crm.leads"), "", '<div class="row" style="gap:16px;flex-wrap:wrap">' + STAGES.map((s) => {
        const n = d.leads.filter((l) => l.stage === s).length;
        return '<div style="min-width:74px"><div class="small muted">' + esc(t("crm.stage." + s)) + '</div><div class="num" style="font-size:20px;font-weight:700">' + n + "</div></div>";
      }).join("") + "</div>") +
    "</div>" +
    '<div class="kanban">' + cols + "</div>";
}

/* ---------------- Projects ---------------- */
function viewProjects(id, tab) {
  const d = DB.data;
  if (!id) {
    const rows = d.projects.map((p) => {
      const pr = projectProgress(p);
      const days = daysBetween(todayISO(), p.end);
      return '<a class="card" href="#/projects/' + p.id + '" style="display:block">' +
        '<div class="row-between" style="align-items:flex-start"><div><div class="card-title">' + esc(pick(p, "name")) + '</div><div class="card-sub">' + esc(dn(p.client) || "") + "</div></div>" +
        badge(t("proj.status." + p.status), PROJ_BADGE[p.status]) + "</div>" +
        '<div style="margin-top:16px">' + progressBar(pr.pct, p.status === "at_risk") + '<div class="row-between small muted" style="margin-top:7px"><span>' + pr.done + "/" + pr.total + " " + esc(t("proj.tasks_done")) + "</span><b>" + pr.pct + "%</b></div></div>" +
        '<div class="row-between small muted" style="margin-top:12px"><span>' + esc(t("proj.f.budget")) + ": <b class=\"num\">" + fmtMoney(p.budget, true) + "</b></span>" +
        '<span class="' + (days < 0 ? "trend-down" : "") + '">' + (days < 0 ? esc(t("common.overdue")) : days + " " + esc(t("proj.days_left"))) + "</span></div>" +
        "</a>";
    }).join("");
    return '<div class="page-head"><div><h1>' + esc(t("proj.title")) + '</h1><p class="sub">' + esc(t("proj.sub")) + "</p></div>" +
      '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="projects">' + icon("plus", 16) + esc(t("proj.new")) + "</button></div></div>" +
      (d.projects.length ? '<div class="grid g3">' + rows + "</div>" : emptyState(t("proj.empty"), "", "folder"));
  }

  const p = d.projects.find((x) => x.id === id);
  if (!p) return emptyState(t("common.no_data"), "", "folder");
  const pr = projectProgress(p);
  const ts = d.tasks.filter((x) => x.projectId === p.id);
  const t2 = tab === "gantt" ? "gantt" : tab === "tasks" ? "tasks" : tab === "schedule" ? "schedule" : "overview";
  const budgetPct = p.budget ? Math.round((Number(p.spent || 0) / Number(p.budget)) * 100) : 0;

  const head = '<div class="crumbs"><a href="#/projects">' + esc(t("proj.list")) + "</a>" + icon("chevronLeft", 12) + esc(pick(p, "name")) + "</div>" +
    '<div class="page-head"><div><h1>' + esc(pick(p, "name")) + '</h1><p class="sub">' + esc(dn(p.client) || "") + " · " + esc(dn(p.manager) || "") + "</p></div>" +
    '<div class="page-actions">' + badge(t("proj.status." + p.status), PROJ_BADGE[p.status]) +
    '<button class="btn btn-ghost" data-act="edit" data-schema="projects" data-id="' + p.id + '">' + icon("edit", 15) + esc(t("common.edit")) + "</button>" +
    '<button class="btn btn-primary" data-act="new" data-schema="tasks">' + icon("plus", 15) + esc(t("task.new")) + "</button></div></div>";

  const tabs = '<div class="tabs" style="margin-bottom:16px">' +
    [["overview", "proj.tab.overview"], ["gantt", "proj.tab.gantt"], ["schedule", "proj.tab.schedule"], ["tasks", "proj.tab.tasks"]].map((x) =>
      '<a class="tab' + (t2 === x[0] ? " is-active" : "") + '" href="#/projects/' + p.id + "/" + x[0] + '">' + esc(t(x[1])) + "</a>").join("") + "</div>";

  if (t2 === "overview") {
    const statusCounts = ["todo", "doing", "review", "done"].map((s) => ({ label: t("task.status." + s), value: ts.filter((x) => x.status === s).length, color: { todo: "#8490A8", doing: "#4C8DF6", review: "#7545E8", done: "#25C08A" }[s] }));
    return head + tabs + '<div class="grid g4">' +
      kpi(t("proj.budget_used"), fmtMoney(p.spent, true), fmtMoney(p.budget, true)) +
      kpi(t("proj.tasks_done"), pr.done + " / " + pr.total, pr.pct + "%") +
      kpi(t("proj.days_left"), String(Math.max(0, daysBetween(todayISO(), p.end)))) +
      kpi(t("common.progress"), pr.pct + "%", "") + "</div>" +
      '<div class="grid g2" style="margin-top:16px">' +
      card(t("proj.budget_used"), t("proj.f.start") + " " + fmtDate(p.start) + " → " + fmtDate(p.end),
        '<div class="row-between small" style="margin-bottom:8px"><span class="muted">' + fmtMoney(p.spent, true) + " / " + fmtMoney(p.budget, true) + '</span><b>' + budgetPct + "%</b></div>" +
        progressBar(budgetPct, budgetPct > 90) +
        '<div class="stack" style="gap:9px;margin-top:18px">' +
        '<div class="row-between small"><span class="muted">' + esc(t("proj.f.client")) + "</span><b>" + esc(dn(p.client) || "—") + "</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("proj.f.manager")) + "</span><b>" + esc(dn(p.manager) || "—") + "</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("common.due")) + "</span><b>" + esc(fmtDate(p.end)) + "</b></div></div>") +
      card(t("dash.chart.tasks"), "", '<div class="row" style="gap:18px;flex-wrap:wrap"><div>' + donutChart(statusCounts, { size: 140, center: String(ts.length), sub: L("مهمة", "tasks") }) + "</div>" +
        '<div class="stack" style="gap:7px;flex:1 1 110px">' + statusCounts.map((s) => '<div class="row-between small"><span>' + esc(s.label) + '</span><b class="num">' + s.value + "</b></div>").join("") + "</div></div>") +
      "</div>";
  }

  if (t2 === "gantt") {
    if (!ts.length) return head + tabs + emptyState(t("proj.no_tasks"), "", "calendar");
    const min = ts.reduce((m, x) => ((x.start || x.due) < m ? x.start || x.due : m), ts[0].start || ts[0].due);
    const max = ts.reduce((m, x) => (x.due > m ? x.due : m), ts[0].due);
    const span = Math.max(1, daysBetween(min, max));
    const rows = ts.slice().sort((a, b) => (a.start || a.due).localeCompare(b.start || b.due)).map((x) => {
      const s = daysBetween(min, x.start || x.due), e = daysBetween(min, x.due);
      const left = (s / span) * 100, width = Math.max(2, ((e - s) / span) * 100);
      const late = x.due < todayISO() && x.status !== "done";
      const cls = late ? " crit" : x.status === "done" ? " done" : "";
      return '<div class="gantt-row"><div class="gantt-label" title="' + esc(x.title) + '">' + esc(x.title) + '</div><div class="gantt-track">' +
        '<div class="gantt-bar' + cls + '" style="inset-inline-start:' + left.toFixed(2) + "%;width:" + width.toFixed(2) + '%" title="' + esc(fmtDate(x.start || x.due) + " → " + fmtDate(x.due)) + '"></div></div></div>';
    }).join("");
    return head + tabs + card(t("proj.tab.gantt"), t("proj.gantt_note"),
      '<div class="gantt-scale"><span>' + esc(fmtDate(min)) + "</span><span>" + esc(fmtDate(max)) + "</span></div>" + '<div class="gantt"><div class="gantt-inner">' + rows + "</div></div>");
  }

  if (t2 === "schedule") {
    const sc = scheduleProject(p.id);
    if (!sc.ok) {
      return head + tabs + card(t("proj.sched.title"), t("proj.sched.note"),
        '<div class="stack" style="gap:8px"><b class="small">' + esc(t("proj.sched.cycle")) + "</b>" +
        '<div class="small muted">' + sc.stuck.map(function (x) { return esc(x); }).join(" · ") + "</div></div>");
    }
    const linked = sc.rows.filter(function (r) { return r.deps > 0; }).length;
    if (!linked) return head + tabs + card(t("proj.sched.title"), t("proj.sched.note"), emptyState(t("proj.sched.empty"), "", "calendar"));
    const rowsHtml = sc.rows.map(function (r) {
      return '<div class="row-between" style="gap:10px;padding:9px 0;border-bottom:1px solid var(--line)">' +
        '<div style="min-width:0"><div class="small"><b>' + esc(r.title) + "</b>" +
        (r.critical ? ' <span class="badge b-warn">' + esc(t("proj.sched.critical")) + "</span>" : "") + "</div>" +
        '<div class="small muted">' + esc(fmtDate(r.esDate)) + " → " + esc(fmtDate(r.efDate)) + " · " + r.deps + " " + esc(t("proj.sched.deps")) + "</div></div>" +
        '<div class="small num" style="white-space:nowrap;text-align:end">' + r.days + " " + esc(t("proj.sched.days")) +
        "<br>" + esc(t("proj.sched.slack")) + " " + r.slack + "</div></div>";
    }).join("");
    const sum = '<div class="row-between small" style="margin-bottom:6px"><span class="muted">' + esc(t("proj.sched.duration")) +
      '</span><b class="num">' + sc.total + " " + esc(t("proj.sched.days")) + "</b></div>" +
      '<div class="row-between small"><span class="muted">' + esc(t("proj.sched.critical")) + "</span><b>" +
      sc.critical.length + " / " + sc.rows.length + "</b></div>";
    return head + tabs + card(t("proj.sched.title"), t("proj.sched.note"), sum + '<div style="margin-top:14px">' + rowsHtml + "</div>");
  }

  const rows = ts.map((x) => ({
    id: x.id, title: x.title, assignee: x.assignee, due: x.due, status: x.status, priority: x.priority
  }));
  return head + tabs + '<div class="card card-tight">' + dataTable([
    { label: t("task.f.title"), render: (r) => '<div class="cell-main">' + esc(r.title) + '</div><div class="cell-sub">' + esc(fmtDate(r.due)) + "</div>" },
    { label: t("task.f.assignee"), render: (r) => esc(dn(r.assignee) || "—") },
    { label: t("task.f.priority"), render: (r) => badge(t("task.pri." + r.priority), PRI_BADGE[r.priority]) },
    { label: t("task.f.status"), render: (r) => badge(t("task.status." + r.status), TASK_BADGE[r.status]) },
    { label: t("common.actions"), align: "end", render: (r) => rowActions("tasks", r.id) }
  ], rows, { empty: t("proj.no_tasks"), icon: "check" }) + "</div>";
}

/* ---------------- Tasks ---------------- */
function viewTasks() {
  const d = DB.data; const today = todayISO();
  let rows = d.tasks.slice();
  if (UI.taskQ) { const q = UI.taskQ.toLowerCase(); rows = rows.filter((x) => (x.title + " " + (x.assignee || "")).toLowerCase().includes(q)); }
  if (UI.taskStatus !== "all") rows = rows.filter((x) => x.status === UI.taskStatus);
  if (UI.taskPriority !== "all") rows = rows.filter((x) => x.priority === UI.taskPriority);
  if (UI.taskProject !== "all") rows = rows.filter((x) => x.projectId === UI.taskProject);
  if (UI.taskOverdue) rows = rows.filter((x) => x.due < today && x.status !== "done");
  rows.sort((a, b) => (a.due || "").localeCompare(b.due || ""));
  const st = taskStats();

  const projOptions = [["all", t("common.all")]].concat(d.projects.map((p) => [p.id, pick(p, "name")]));
  const toolbar = '<div class="toolbar">' +
    '<input class="input search-input" id="taskQ" placeholder="' + esc(t("common.search")) + '" value="' + esc(UI.taskQ) + '">' +
    '<select class="select" id="taskStatus" aria-label="' + esc(t("task.f.status")) + '"><option value="all">' + esc(t("common.all")) + "</option>" +
      ["todo", "doing", "review", "done"].map((s) => '<option value="' + s + '"' + (UI.taskStatus === s ? " selected" : "") + ">" + esc(t("task.status." + s)) + "</option>").join("") + "</select>" +
    '<select class="select" id="taskPriority" aria-label="' + esc(t("task.f.priority")) + '"><option value="all">' + esc(t("common.all")) + "</option>" +
      ["urgent", "high", "medium", "low"].map((s) => '<option value="' + s + '"' + (UI.taskPriority === s ? " selected" : "") + ">" + esc(t("task.pri." + s)) + "</option>").join("") + "</select>" +
    '<select class="select" id="taskProject" aria-label="' + esc(t("task.f.project")) + '">' + projOptions.map((o) => '<option value="' + esc(o[0]) + '"' + (UI.taskProject === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>").join("") + "</select>" +
    '<button class="chip' + (UI.taskOverdue ? " is-active" : "") + '" data-act="toggleOverdue">' + icon("clock", 14) + esc(t("task.overdue_only")) + "</button>" +
    '<div class="spacer"></div><span class="small muted">' + esc(t("common.showing")) + " " + rows.length + " / " + d.tasks.length + "</span></div>";

  const body = dataTable([
    { label: t("task.f.title"), render: (r) => {
        const proj = d.projects.find((p) => p.id === r.projectId);
        const late = r.due < today && r.status !== "done";
        return '<div class="cell-main">' + esc(r.title) + "</div><div class=\"cell-sub\">" + esc(proj ? pick(proj, "name") : L("بدون مشروع", "No project")) +
          (late ? ' <span class="badge b-danger" style="margin-inline-start:6px">' + esc(t("common.overdue")) + "</span>" : "") + "</div>";
      } },
    { label: t("task.f.assignee"), render: (r) => esc(dn(r.assignee) || "—") },
    { label: t("task.f.due"), render: (r) => '<span class="small' + (r.due < today && r.status !== "done" ? " trend-down" : " muted") + '">' + esc(fmtDate(r.due)) + "</span>" },
    { label: t("task.f.priority"), render: (r) => badge(t("task.pri." + r.priority), PRI_BADGE[r.priority]) },
    { label: t("task.f.status"), render: (r) => '<select class="select" style="height:32px;padding:4px 26px 4px 10px;font-size:12px;max-width:130px" aria-label="' + esc(t("task.f.status") + ": " + r.title) + '" data-act="taskStatus" data-id="' + r.id + '">' +
        ["todo", "doing", "review", "done"].map((s) => '<option value="' + s + '"' + (r.status === s ? " selected" : "") + ">" + esc(t("task.status." + s)) + "</option>").join("") + "</select>" },
    { label: t("common.actions"), align: "end", render: (r) => rowActions("tasks", r.id) }
  ], rows, { empty: t("task.empty"), icon: "check" });

  return '<div class="page-head"><div><h1>' + esc(t("task.title")) + '</h1><p class="sub">' + esc(t("task.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="tasks">' + icon("plus", 16) + esc(t("task.new")) + "</button></div></div>" +
    '<div class="grid g3" style="margin-bottom:16px">' +
      kpi(t("task.count_open"), String(st.open), L("من " + st.total, "of " + st.total)) +
      kpi(t("task.count_late"), '<span style="color:' + (st.overdue ? "#FF8A93" : "inherit") + '">' + st.overdue + "</span>", "") +
      kpi(t("task.count_done"), String(st.done), L("إنجاز " + (st.total ? Math.round((st.done / st.total) * 100) : 0) + "%", Math.round(st.total ? (st.done / st.total) * 100 : 0) + "% complete")) +
    "</div>" + toolbar + '<div class="card card-tight">' + body + "</div>";
}
