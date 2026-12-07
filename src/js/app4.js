/* ============ NEXORA app part 4: personal space, settings, search, wiring ============ */
function habitStreak(h) {
  let n = 0; const d = new Date();
  for (;;) {
    const p = (x) => String(x).padStart(2, "0");
    const key = d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
    if ((h.logs || []).indexOf(key) > -1) { n++; d.setDate(d.getDate() - 1); } else break;
    if (n > 400) break;
  }
  return n;
}
function lastDays(count) {
  const out = []; const d = new Date();
  for (let i = count - 1; i >= 0; i--) { const x = new Date(d); x.setDate(x.getDate() - i); const p = (n) => String(n).padStart(2, "0"); out.push(x.getFullYear() + "-" + p(x.getMonth() + 1) + "-" + p(x.getDate())); }
  return out;
}

/* ---------------- settings ---------------- */
function viewSettings() {
  const d = DB.data;
  const counts = [["customers", "crm.customers"], ["leads", "crm.leads"], ["projects", "proj.list"], ["tasks", "nav.tasks"], ["invoices", "fin.tab.invoices"], ["expenses", "fin.tab.expenses"], ["employees", "nav.hr"], ["inventory", "nav.inventory"]];
  return '<div class="page-head"><div><h1>' + esc(t("set.title")) + '</h1><p class="sub">' + esc(t("set.sub")) + "</p></div></div>" +
    '<div class="grid g2">' +
      card(t("set.appearance"), "", '<div class="stack" style="gap:14px">' +
        '<div><div class="label" style="margin-bottom:7px">' + esc(t("common.language")) + '</div><div class="row">' +
          '<button class="chip' + (APP.lang === "ar" ? " is-active" : "") + '" data-act="setlang" data-v="ar">العربية</button>' +
          '<button class="chip' + (APP.lang === "en" ? " is-active" : "") + '" data-act="setlang" data-v="en">English</button></div></div>' +
        '<div><div class="label" style="margin-bottom:7px">' + esc(t("common.theme")) + '</div><div class="row">' +
          '<button class="chip' + (APP.theme === "dark" ? " is-active" : "") + '" data-act="settheme" data-v="dark">' + icon("moon", 14) + esc(t("common.dark")) + "</button>" +
          '<button class="chip' + (APP.theme === "light" ? " is-active" : "") + '" data-act="settheme" data-v="light">' + icon("sun", 14) + esc(t("common.light")) + "</button></div></div>" +
      "</div>") +
      card(t("set.data"), t("set.data_sub"), '<div class="stack" style="gap:10px">' +
        '<div class="row-between small"><span class="muted">' + esc(t("set.storage")) + '</span><b dir="ltr">' + NF1.format(DB.bytes() / 1024) + " KB</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("set.engine")) + '</span><b dir="ltr">' + esc(DB.storageLabel()) + "</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("set.tenant")) + '</span><b dir="ltr">' + esc(Tenancy.company.id) + " · " + esc(Tenancy.roles[Tenancy.role()][APP.lang]) + "</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("set.counts")) + '</span><b>' + (d.customers.length + d.leads.length + d.projects.length + d.tasks.length + d.invoices.length + d.expenses.length + d.employees.length + d.inventory.length) + "</b></div>" +
        '<div class="row" style="gap:9px;margin-top:6px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" data-act="export">' + icon("download", 15) + esc(t("common.export")) + "</button>" +
        '<label class="btn btn-ghost btn-sm" for="importFile" style="cursor:pointer">' + icon("download", 15) + esc(t("set.import")) + "</label>" +
        '<input id="importFile" type="file" accept="application/json,.json" style="display:none">' +
        '<button class="btn btn-danger btn-sm" data-act="resetdemo">' + esc(t("common.reset_demo")) + "</button></div>" +
        '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(t("set.share_note")) + "</span></div>" +
        '<div class="note" style="margin-top:8px">' + icon("shield", 15) + "<span>" + esc(t("set.recover_note")) + "</span></div>" +
      "</div>") +
    "</div>" +
    '<div class="grid g2" style="margin-top:16px">' +
      card(t("set.counts"), "", '<div class="stack" style="gap:8px">' + counts.map((c) =>
        '<div class="row-between small"><span class="muted">' + esc(t(c[1])) + '</span><b class="num">' + d[c[0]].length + "</b></div>").join("") + "</div>") +
      card(t("set.about"), "", '<p class="small muted" style="line-height:1.75">' + esc(t("set.about_txt")) + "</p>" +
        '<div class="note" style="margin-top:12px">' + icon("shield", 15) + "<span>" + esc(t("app.demo_notice")) + "</span></div>") +
    "</div>" +
    '<div style="margin-top:16px">' + card(t("set.arch"), "", '<p class="small muted" style="line-height:1.75">' + esc(t("set.arch_txt")) + "</p>" +
      '<div class="stack" style="gap:8px;margin-top:12px">' + ["set.arch_l1", "set.arch_l2", "set.arch_l3", "set.arch_l4"].map((k) =>
        '<div class="row" style="gap:9px;align-items:flex-start;font-size:12.5px;color:var(--text-soft)"><span style="color:var(--cyan)">' + icon("chevronLeft", 14) + "</span><span>" + esc(t(k)) + "</span></div>").join("") + "</div>") + "</div>" + lockCard();
}

/* The lock, where the user turns it on: what it protects, what it costs if the
   passphrase is forgotten, and the state it is in right now. */
function lockCard() {
  const on = typeof DB !== "undefined" && DB.lockOn;
  const sup = typeof CRYPTOX !== "undefined" && CRYPTOX.available();
  const body = !sup
    ? '<div class="note warn">' + icon("alert", 15) + "<span>" + esc(L("المتصفح ده مش بيدعم تشفير البيانات.", "This browser does not offer encryption.")) + "</span></div>"
    : on
      ? '<div class="note">' + icon("lock", 15) + "<span>" + esc(L("القفل شغال: كل اللي بيتكتب على الجهاز مشفّر بكلمة سرك.", "The lock is on: everything written to this device is encrypted with your passphrase.")) + "</span></div>" +
        '<div class="field" style="margin-top:10px;max-width:280px"><label for="lockOffPass">' + esc(L("كلمة السر الحالية", "Current passphrase")) + '</label><input class="input" id="lockOffPass" type="password" autocomplete="current-password"></div>' +
        '<button class="btn btn-ghost" style="margin-top:10px" data-act="lock-off">' + esc(L("شيل القفل", "Remove the lock")) + "</button>"
      : '<div class="note warn">' + icon("alert", 15) + "<span>" + esc(L("لو نسيت كلمة السر مفيش طريقة تفتح البيانات. صدّر نسخة احتياطية الأول. وتشغيل القفل بيمسح النسخ المحلية اللي في المتصفح.", "A forgotten passphrase cannot be recovered. Export a backup first. Turning the lock on clears the plaintext recovery snapshots kept in this browser.")) + "</span></div>" +
        '<div class="field" style="margin-top:10px;max-width:280px"><label for="lockOnPass">' + esc(L("كلمة سر جديدة (٦ حروف على الأقل)", "New passphrase (6 characters or more)")) + '</label><input class="input" id="lockOnPass" type="password" autocomplete="new-password"></div>' +
        '<div class="field" style="margin-top:8px;max-width:280px"><label for="lockOnPass2">' + esc(L("تأكيدها", "Confirm it")) + '</label><input class="input" id="lockOnPass2" type="password" autocomplete="new-password"></div>' +
        '<button class="btn btn-primary" style="margin-top:10px" data-act="lock-on">' + esc(L("شغّل القفل", "Turn the lock on")) + "</button>";
  return '<div style="margin-top:16px">' + card(L("قفل البيانات", "Data lock"),
    L("بياناتك بتتخزن على جهازك. القفل بيشفّرها بكلمة سر انت اللي تختارها، ومفيش نسخة منها على أي سيرفر.", "Your data is stored on this device. The lock encrypts it with a passphrase you choose, and no copy of it exists on any server."),
    body) + "</div>";
}

/* ---------------- global search ---------------- */
function searchAll(q) {
  const s = q.toLowerCase(); const d = DB.data; const out = [];
  const push = (group, items, hrefBase) => { if (items.length) out.push({ group, items: items.slice(0, 5), hrefBase }); };
  push(t("crm.tab.customers"), d.customers.filter((c) => (c.name + " " + (c.nameEn || "") + " " + (c.company || "")).toLowerCase().includes(s)).map((c) => ({ label: pick(c, "name"), sub: c.company || "", href: "#/crm/customers" })));
  push(t("crm.tab.leads"), d.leads.filter((c) => (c.name + " " + (c.company || "")).toLowerCase().includes(s)).map((c) => ({ label: pick(c, "name"), sub: fmtMoney(c.value, true), href: "#/crm/leads" })));
  push(t("proj.list"), d.projects.filter((p) => (p.name + " " + (p.nameEn || "") + " " + (p.client || "")).toLowerCase().includes(s)).map((p) => ({ label: pick(p, "name"), sub: p.client || "", href: "#/projects/" + p.id })));
  push(t("nav.tasks"), d.tasks.filter((x) => (x.title + " " + (x.assignee || "")).toLowerCase().includes(s)).map((x) => ({ label: x.title, sub: fmtDate(x.due), href: "#/tasks" })));
  push(t("fin.tab.invoices"), d.invoices.filter((i) => (i.number + " " + i.customer).toLowerCase().includes(s)).map((i) => ({ label: i.number, sub: i.customer + " · " + fmtMoney(i.amount, true), href: "#/finance/invoices" })));
  push(t("nav.hr"), d.employees.filter((e) => (e.name + " " + (e.nameEn || "") + " " + (e.role || "")).toLowerCase().includes(s)).map((e) => ({ label: pick(e, "name"), sub: e.role || "", href: "#/hr" })));
  push(t("nav.knowledge"), (d.notes || []).filter((n) => ((n.title || "") + " " + (n.body || "") + " " + (n.tags || "")).toLowerCase().includes(s)).map((n) => ({ label: n.title, sub: (n.tags || ""), href: "#/knowledge" })));
  push(t("nav.docs"), (d.docfiles || []).filter((f) => ((f.name || "") + " " + (f.text || "")).toLowerCase().includes(s)).map((f) => ({ label: f.name, sub: (f.kind || "") + " · " + Math.round((f.chars || 0) / 1024 * 10) / 10 + " KB", href: "#/docs" })), "#/docs");
  push(t("nav.inventory"), d.inventory.filter((i) => (i.name + " " + (i.nameEn || "") + " " + (i.sku || "")).toLowerCase().includes(s)).map((i) => ({ label: pick(i, "name"), sub: i.sku || "", href: "#/inventory" })));
  return out;
}
function renderSearch(q) {
  const box = document.getElementById("gresults");
  if (!box) return;
  if (q.length < 2) { box.classList.add("hide"); box.innerHTML = ""; return; }
  const groups = searchAll(q);
  box.classList.remove("hide");
  if (!groups.length) { box.innerHTML = '<div class="gr-group">' + esc(t("search.no_results")) + "</div>"; return; }
  box.innerHTML = groups.map((g) => '<div class="gr-group">' + esc(g.group) + "</div>" +
    g.items.map((it) => '<a href="' + it.href + '"><span class="muted">' + icon("chevronLeft", 13) + "</span><span class=\"grow\">" + esc(it.label) + '</span><span class="small muted">' + esc(it.sub || "") + "</span></a>").join("")).join("");
}
function renderBell() {
  const pop = document.getElementById("bellPop");
  const count = document.getElementById("bellCount");
  const items = notificationList();
  const unread = unreadNotifications();
  if (count) { count.textContent = String(unread); count.style.display = unread ? "grid" : "none"; }
  if (!pop) return;
  pop.innerHTML = '<div class="popover-h"><span>' + esc(t("top.notifications")) + '</span><span class="small muted">' + unread + "</span></div>" +
    '<div class="popover-list">' + (items.length ? items.map((n) =>
      '<a class="notif' + (n.read ? "" : " is-unread") + '" href="' + n.href + '" data-nid="' + n.id + '"><span class="ic" style="color:var(--warn)">' + icon(n.icon, 16) + '</span><span><div class="nt">' + esc(n.title) + '</div><div class="ns">' + esc(n.sub) + "</div></span></a>").join("")
      : '<div class="notif"><span class="ic" style="color:var(--muted)">' + icon("checkCircle", 16) + '</span><span><div class="nt">' + esc(t("top.no_notifications")) + '</div><div class="ns">' + esc(t("top.notifications_hint")) + "</div></span></div>") +
    "</div>";
}

/* ---------------- render + wiring ---------------- */
/* Code-split bundles: the OR screens and their maths are fetched the first time
   the OR route is opened, so the first paint never pays for them. */
const LAZY_BUNDLES = { or: "assets/app.or.js", ledger: "assets/app.ledger.js", hr: "assets/app.hr.js", calendar: "assets/app.cal.js", automation: "assets/app.auto.js", risk: "assets/app.risk.js", intel: "assets/app.intel.js", twin: "assets/app.twin.js", continuity: "assets/app.continuity.js", bi: "assets/app.bi.js", personal: "assets/app.personal.js", ai: "assets/app.ai.js", story: "assets/app.story.js", team: "assets/app.team.js", pcal: "assets/app.pcal.js", docs: "assets/app.docs.js", companies: "assets/app.team.js", search: "assets/app.search.js", notifications: "assets/app.notifications.js", plans: "assets/app.plans.js", operations: "assets/app.operations.js", strategy: "assets/app.strategy.js", learning: "assets/app.learning.js", holding: "assets/app.holding.js", workflow: "assets/app.workflow.js", mining: "assets/app.mining.js", nlp: "assets/app.nlp.js", security: "assets/app.security.js", finance: "assets/app.finance.js", inventory: "assets/app.finance.js", events: "assets/app.events.js", collab: "assets/app.collab.js", api: "assets/app.api.js", planner: "assets/app.planner.js", contracts: "assets/app.contracts.js", quality: "assets/app.quality.js", innovation: "assets/app.innovation.js", procurement: "assets/app.procurement.js", aior: "assets/app.aior.js", salesagent: "assets/app.sales.js", knowledgeagent: "assets/app.knowledgeagent.js", opsagent: "assets/app.opsagent.js", portal: "assets/app.portal.js", integrations: "assets/app.integrations.js", workforce: "assets/app.workforce.js", industry: "assets/app.industry.js", esg: "assets/app.esg.js", globalbi: "assets/app.globalbi.js", competitive: "assets/app.competitive.js", eco: "assets/app.eco.js" };
const LAZY_LOADED = {};
function bundleReady(name) {
  if (!LAZY_BUNDLES[name] || LAZY_LOADED[name]) return true;
  // one rule for every bundle: view + the capitalised bundle name, with the two that
  // were named before that rule as the exceptions
  const fn = name === "or" ? "viewOR" : name === "story" ? "viewStoryMode" : name === "bi" ? "viewBI" : name === "ai" ? "viewAI" : "view" + name.charAt(0).toUpperCase() + name.slice(1);
  return typeof window[fn] === "function";
}
const LAZY_WAITING = {};
function loadBundle(name, cb) {
  const src = LAZY_BUNDLES[name];
  /* two renders can ask for the same bundle before it lands; the second ask waits for
     the first script instead of injecting it again (a second copy throws on its own consts) */
  if (LAZY_WAITING[src]) { LAZY_WAITING[src].push(cb); return; }
  LAZY_WAITING[src] = [cb];
  const done = () => { const q = LAZY_WAITING[src] || []; delete LAZY_WAITING[src]; q.forEach((f) => f()); };
  const el = document.createElement("script");
  el.src = src;
  el.onload = () => { Object.keys(LAZY_BUNDLES).forEach((k) => { if (LAZY_BUNDLES[k] === src) LAZY_LOADED[k] = true; }); done(); };
  el.onerror = () => { delete LAZY_WAITING[src]; toast(t("common.load_error"), "err"); };
  document.head.appendChild(el);
}
/* ============ Knowledge: local text notes ============ */
function viewKnowledge() {
  const q = (UI.knQ || "").toLowerCase();
  let notes = (DB.data.notes || []).slice();
  if (q) notes = notes.filter(function (n) { return ((n.title || "") + " " + (n.body || "") + " " + (n.tags || "") + " " + (n.link || "")).toLowerCase().indexOf(q) > -1; });
  notes.sort(function (a, b) { return String(b.updated || "").localeCompare(String(a.updated || "")); });
  const head = '<div class="page-head"><div><h1>' + esc(t("kn.title")) + '</h1><p class="sub">' + esc(t("kn.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="notes">' + icon("plus", 16) + esc(t("kn.new")) + "</button></div></div>";
  const toolbar = '<div class="toolbar"><input class="input search-input" id="knQ" placeholder="' + esc(t("kn.search")) + '" value="' + esc(UI.knQ || "") + '">' +
    '<div class="spacer"></div><span class="small muted">' + esc(notes.length + " " + t("kn.count")) + "</span></div>";
  const list = notes.length ? '<div class="grid g2">' + notes.map(function (n) {
    const tags = String(n.tags || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    return '<div class="card"><div class="row-between" style="gap:10px;align-items:flex-start"><div><div class="card-title">' + esc(n.title || "") + "</div>" +
      '<div class="card-sub">' + esc((n.link ? n.link + " · " : "") + fmtDate(n.updated)) + "</div></div>" +
      '<div class="t-actions">' + rowActions("notes", n.id) + "</div></div>" +
      '<p class="small" style="margin:10px 0 8px;color:var(--text-soft)">' + esc(String(n.body || "").slice(0, 220)) + "</p>" +
      (tags.length ? '<div class="row" style="gap:6px;flex-wrap:wrap">' + tags.map(function (x) { return '<span class="badge b-muted">' + esc(x) + "</span>"; }).join("") + "</div>" : "") +
      "</div>";
  }).join("") + "</div>" : emptyState(t("kn.empty"), t("kn.sub"), "book");
  return head + toolbar + list;
}
/* The company record is seeded with the sample brand so the example looks like a real business.
   Once the sample is gone the name must not stay: an empty platform showing someone else's
   company name is placeholder data presented as real. Reset it to the neutral default. */
function resetCompanyIdentity() {
  if (!DB.data) return;
  const c = DB.data.company || {};
  DB.data.company = { id: c.id || (typeof Tenancy !== "undefined" ? Tenancy.company.id : "cmp_nexora_001"), name: "NEXORA", nameEn: "NEXORA" };
  if (c.owner_id) DB.data.company.owner_id = c.owner_id;
  /* the companies registry keeps its own copy of the name, so it has to follow */
  if (typeof DB.registerActive === "function") DB.registerActive();
}

function renderPage(focusId) {
  const r = route();
  if (!bundleReady(r.name)) {
    const host = document.getElementById("page");
    if (host) host.innerHTML = '<div class="modnote modnote-server">' + icon("info", 14) + "<b>" + esc(t("common.loading")) + "</b></div>";
    loadBundle(r.name, () => renderPage(focusId));
    return;
  }
  const views = {
    dashboard: viewDashboard, crm: () => (r.p1 === "customer" ? viewCustomer(r.p2) : viewCRM(r.p1)), projects: () => viewProjects(r.p1, r.p2),
    tasks: viewTasks, finance: () => (typeof viewFinance === "function" ? viewFinance(r.p1) : ""), hr: () => (typeof viewHR === "function" ? viewHR(r.p1) : ""), inventory: () => (typeof viewInventory === "function" ? viewInventory() : ""),
    or: () => viewOR(r.p1), personal: () => (typeof viewPersonal === "function" ? viewPersonal(r.p1) : ""),
    ai: () => (typeof viewAI === "function" ? viewAI() : ""), bi: () => (typeof viewBI === "function" ? viewBI() : ""), twin: () => (typeof viewTwin === "function" ? viewTwin() : ""), automation: () => (typeof viewAutomation === "function" ? viewAutomation() : ""), risk: () => (typeof viewRisk === "function" ? viewRisk() : ""), intel: () => (typeof viewIntel === "function" ? viewIntel() : ""), settings: viewSettings, calendar: () => (typeof viewCalendar === "function" ? viewCalendar() : ""), knowledge: viewKnowledge,
    story: () => (typeof viewStoryMode === "function" ? viewStoryMode() : ""),
    continuity: () => (typeof viewContinuity === "function" ? viewContinuity() : ""),
    team: () => (typeof viewTeam === "function" ? viewTeam() : ""),
    pcal: () => (typeof viewPcal === "function" ? viewPcal() : ""),
    docs: () => (typeof viewDocs === "function" ? viewDocs() : ""),
    companies: () => (typeof viewCompanies === "function" ? viewCompanies() : ""),
    search: () => (typeof viewSearch === "function" ? viewSearch() : ""),
    notifications: () => (typeof viewNotifications === "function" ? viewNotifications() : ""),
    plans: () => (typeof viewPlans === "function" ? viewPlans() : ""),
    operations: () => (typeof viewOperations === "function" ? viewOperations() : ""),
    strategy: () => (typeof viewStrategy === "function" ? viewStrategy() : ""),
    learning: () => (typeof viewLearning === "function" ? viewLearning() : ""),
    holding: () => (typeof viewHolding === "function" ? viewHolding() : ""),
    workflow: () => (typeof viewWorkflow === "function" ? viewWorkflow() : ""),
    events: () => (typeof viewEvents === "function" ? viewEvents() : ""),
    collab: () => (typeof viewCollab === "function" ? viewCollab() : ""),
    mining: () => (typeof viewMining === "function" ? viewMining() : ""),
    nlp: () => (typeof viewNlp === "function" ? viewNlp() : ""),
    security: () => (typeof viewSecurity === "function" ? viewSecurity() : ""),
    api: () => (typeof viewApi === "function" ? viewApi() : ""),
    planner: () => (typeof viewPlanner === "function" ? viewPlanner() : ""),
    contracts: () => (typeof viewContracts === "function" ? viewContracts() : ""),
    quality: () => (typeof viewQuality === "function" ? viewQuality() : ""),
    innovation: () => (typeof viewInnovation === "function" ? viewInnovation() : ""),
    procurement: () => (typeof viewProcurement === "function" ? viewProcurement() : ""),
    aior: () => (typeof viewAIOR === "function" ? viewAIOR() : ""),
    salesagent: () => (typeof viewSalesAgent === "function" ? viewSalesAgent() : ""),
    knowledgeagent: () => (typeof viewKnowledgeAgent === "function" ? viewKnowledgeAgent() : ""),
    opsagent: () => (typeof viewOpsAgent === "function" ? viewOpsAgent() : ""),
    portal: () => (typeof viewPortal === "function" ? viewPortal() : ""),
    integrations: () => (typeof viewIntegrations === "function" ? viewIntegrations() : ""),
    workforce: () => (typeof viewWorkforce === "function" ? viewWorkforce() : ""),
    industry: () => (typeof viewIndustry === "function" ? viewIndustry() : ""),
    esg: () => (typeof viewESG === "function" ? viewESG() : ""),
    globalbi: () => (typeof viewGlobalBI === "function" ? viewGlobalBI() : ""),
    competitive: () => (typeof viewCompetitive === "function" ? viewCompetitive() : ""),
    eco: () => (typeof viewEco === "function" ? viewEco() : ""),
    ledger: () => (typeof viewLedger === "function" ? viewLedger(r.p1) : "")
  };
  const page = document.getElementById("page");
  if (!page) return;
  /* a module the current plan does not include refuses to open and points at the plans */
  const planMods = (DB.data && DB.data.plan && DB.data.plan.modules) || null;
  if (planMods && planMods.indexOf(r.name) === -1) {
    page.innerHTML = '<div class="card" style="padding:18px;max-width:560px"><b>' + esc(L("الوحدة دي مش في خطتك", "This module is not in your plan")) +
      '</b><div class="small muted" style="margin-top:8px">' + esc(t("nav." + r.name)) +
      '</div><a class="btn btn-primary btn-sm" style="margin-top:12px;display:inline-block" href="#/plans">' + esc(L("شوف الخطط", "See plans")) + "</a></div>";
    document.querySelectorAll(".nav-item").forEach((a) => { const on = a.dataset.nav === r.name; a.classList.toggle("is-active", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    return;
  }
  page.innerHTML = nxStarted() ? (nxStarted() === "demo" ? demoChip() : "") + (views[r.name] || viewDashboard)() : viewStart();
  const note = moduleNote(r.name);
  if (note) {
    const head = page.querySelector(".page-head");
    if (head) head.insertAdjacentHTML("afterend", note); else page.insertAdjacentHTML("afterbegin", note);
  }
  a11yNames(document.body);
  document.querySelectorAll(".nav-item").forEach((a) => { const on = a.dataset.nav === r.name; a.classList.toggle("is-active", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  renderBell();
  const side = document.getElementById("sidebar");
  if (side) side.classList.remove("open");
  const scrim = document.getElementById("scrim");
  if (scrim) scrim.classList.remove("open");
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el && el.focus) { el.focus(); if (el.setSelectionRange && el.value != null) { const v = el.value; try { el.setSelectionRange(v.length, v.length); } catch (e) {} } }
  }
}

function setLang(v) {
  APP.lang = v; localStorage.setItem("nexora.lang", v); applyTheme();
  document.getElementById("root").innerHTML = shellHTML();
  renderPage();
}
function setTheme(v) {
  APP.theme = v; localStorage.setItem("nexora.theme", v); applyTheme();
  document.getElementById("root").innerHTML = shellHTML();
  renderPage();
}

document.addEventListener("click", (e) => {
  const tgt = e.target.closest("[data-act]");
  if (!tgt) { const pop = document.getElementById("bellPop"); if (pop && !e.target.closest(".bell")) pop.classList.add("hide"); return; }
  const act = tgt.dataset.act;
  if (act === "menu") { document.getElementById("sidebar").classList.add("open"); document.getElementById("scrim").classList.add("open"); }
  else if (act === "closemenu") { document.getElementById("sidebar").classList.remove("open"); document.getElementById("scrim").classList.remove("open"); }
  else if (act === "lang") setLang(APP.lang === "ar" ? "en" : "ar");
  else if (act === "theme") setTheme(APP.theme === "dark" ? "light" : "dark");
  else if (act === "setlang") setLang(tgt.dataset.v);
  else if (act === "settheme") setTheme(tgt.dataset.v);
  else if (act === "bell") { const pop = document.getElementById("bellPop"); pop.classList.toggle("hide"); renderBell(); }
  else if (act === "start-mine" || act === "start-demo") {
    if (act === "start-mine") { Tenancy.collections.forEach((c) => { if (Array.isArray(DB.data[c])) DB.data[c] = []; }); resetCompanyIdentity(); }
    nxStart(act === "start-demo" ? "demo" : "mine"); DB.flush(); renderPage();
  }
  else if (act === "demo-clear") confirmDialog(L("تمسح المثال؟", "Clear the sample?"), L("هيشيل بيانات المثال كلها ويرجّع اسم الشركة للاسم الافتراضي، ويسيب الإعدادات واللغة زي ما هي، وتقدر ترجّعه من الإعدادات في أي وقت.", "This removes the sample rows and puts the company name back to the default. Your settings and language stay as they are, and you can restore the sample from Settings at any time."), () => { Tenancy.collections.forEach((c) => { if (Array.isArray(DB.data[c])) DB.data[c] = []; }); resetCompanyIdentity(); nxStart("mine"); DB.flush(); toast(L("المنصة فاضية، ابدأ", "The platform is empty, go ahead")); renderPage(); });
  else if (act === "new") openRecordForm(tgt.dataset.schema);
  else if (act === "lock-unlock") {
    const box = document.getElementById("lockPass");
    const err = document.getElementById("lockErr");
    tgt.disabled = true;
    DB.unlock(box ? box.value : "").then(function (ok) {
      if (ok) { init(); return; }
      tgt.disabled = false;
      if (err) { err.textContent = L("كلمة السر غلط. مفيش حاجة اتغيرت.", "That passphrase is wrong. Nothing was changed."); err.style.display = "block"; }
      if (box) { box.value = ""; box.focus(); }
    });
  }
  else if (act === "lock-on") {
    const a = document.getElementById("lockOnPass"), b = document.getElementById("lockOnPass2");
    const v = a ? a.value : "", w = b ? b.value : "";
    if (v !== w) { toast(L("الكلمتين مش زي بعض.", "The two passphrases do not match."), "err"); return; }
    const chk = typeof CRYPTOX !== "undefined" ? CRYPTOX.checkPassphrase(v) : { ok: false, reason: "unsupported" };
    if (!chk.ok) { toast(chk.reason === "short" ? L("كلمة السر قصيرة: ٦ حروف على الأقل.", "Too short: 6 characters or more.") : L("اكتب كلمة سر.", "Type a passphrase."), "err"); return; }
    DB.setLock(v).then(function (r) {
      toast(r.ok ? L("القفل اتشغّل. البيانات على الجهاز بقت مشفّرة.", "The lock is on. What is stored on this device is encrypted now.") : L("القفل ما اتشغّلش. البيانات زي ما هي.", "The lock did not turn on. Your data is unchanged."), r.ok ? "ok" : "err");
      renderPage();
    });
  }
  else if (act === "lock-off") {
    const i2 = document.getElementById("lockOffPass");
    DB.removeLock(i2 ? i2.value : "").then(function (r) {
      toast(r.ok ? L("القفل اتشال. البيانات بقت في نص عادي على الجهاز.", "The lock is off. Data is stored in clear text again.") : L("كلمة السر غلط، القفل زي ما هو.", "Wrong passphrase; the lock stays on."), r.ok ? "ok" : "err");
      renderPage();
    });
  }
  else if (act === "edit") openRecordForm(tgt.dataset.schema, tgt.dataset.id);
  else if (act === "del") deleteRecord(tgt.dataset.schema, tgt.dataset.id);
  else if (act === "go") location.hash = tgt.dataset.href.replace(/^#/, "");
  else if (act === "pay") { if (!DB.allow("write")) return; DB.update("invoices", tgt.dataset.id, { status: "paid" }); toast(t("common.saved")); }
  else if (act === "po-draft") {
    const po = createPurchaseFromReorder();
    toast(po ? t("inv.po.title") + ": " + po.lines.length : t("inv.po.nothing"));
    renderPage();
  }
  else if (act === "po-receive") {
    const r = receivePurchase(tgt.dataset.id);
    toast(r.ok ? t("inv.po.received") : t("common.no_data"));
    renderPage();
  }
  else if (act === "hr-in") {
    const r = checkIn(tgt.dataset.id);
    toast(r.ok ? t("hr.att.checked_in") : t("hr.att." + (r.reason === "already" ? "already" : r.reason === "weekend" ? "weekend" : "fail")));
    renderPage();
  }
  else if (act === "hr-out") {
    const r = checkOut(tgt.dataset.id);
    toast(r.ok ? t("hr.att.checked_out") : t("hr.att.fail"));
    renderPage();
  }
  else if (act === "hr-leave") openRecordForm("leaves");
  else if (act === "hr-leave-ok" || act === "hr-leave-no") {
    const r = decideLeave(tgt.dataset.id, act === "hr-leave-ok" ? "approved" : "rejected");
    toast(r.ok ? (r.warn === "over" ? t("hr.lv.over") : t("common.saved")) : t("common.no_data"));
    renderPage();
  }
  else if (act === "stage") {
    if (!DB.allow("write")) return;
    const l = DB.data.leads.find((x) => x.id === tgt.dataset.id);
    const i = STAGES.indexOf(l.stage) + Number(tgt.dataset.dir);
    if (i >= 0 && i < STAGES.length) { DB.update("leads", l.id, { stage: STAGES[i], probability: STAGES[i] === "won" ? 100 : STAGES[i] === "lost" ? 0 : l.probability }); }
  }
  else if (act === "toggleOverdue") { UI.taskOverdue = !UI.taskOverdue; renderPage(); }
  else if (act === "calprev") { calShift(-1); renderPage(); }
  else if (act === "calnext") { calShift(1); renderPage(); }
  else if (act === "caltoday") { UI.calMonth = todayISO().slice(0, 7); UI.calDay = todayISO(); renderPage(); }
  else if (act === "calday") { UI.calDay = tgt.dataset.date; renderPage(); }
  else if (act === "cal-new") openRecordForm("appointments");
  else if (act === "cal-del") { removeAppointment(tgt.dataset.id); renderPage(); }
  else if (act === "orsolve") orSolve(tgt.dataset.tab);
  else if (act === "ptoggle") {
    const x = DB.personal.tasks.find((y) => y.id === tgt.dataset.id);
    x.done = !x.done; DB.flushPersonal();
  }
  else if (act === "habit") {
    const h = DB.personal.habits.find((y) => y.id === tgt.dataset.id);
    const d = tgt.dataset.date; h.logs = h.logs || [];
    const i = h.logs.indexOf(d);
    if (i > -1) h.logs.splice(i, 1); else h.logs.push(d);
    DB.flushPersonal();
  }
  else if (act === "goalinc") {
    const g = DB.personal.goals.find((y) => y.id === tgt.dataset.id);
    g.current = Number(g.current || 0) + 1; DB.flushPersonal();
  }
  else if (act === "savebudget") {
    const v = Number((document.getElementById("pbudget") || {}).value || 0);
    DB.personal.settings.budget = v; DB.flushPersonal(); toast(t("common.saved"));
  }
  else if (act === "aiask" || act === "aichip") {
    const inp = document.getElementById("aiq"); if (act === "aichip") inp.value = tgt.dataset.q;
    const box = document.getElementById("aiAnswer"); if (box) box.innerHTML = (typeof renderAnswer === "function" ? renderAnswer(answerQuery(inp.value)) : "") || '<p class="small muted">' + esc(L("اكتب سؤال.", "Type a question.")) + "</p>";
  }
  else if (act === "autotoggle") {
    const a = automationList().filter((x) => x.id === tgt.dataset.key)[0];
    setAutomation(tgt.dataset.key, !(a && a.enabled)); renderPage();
  }
  else if (act === "autorun") {
    const r = runAutomations();
    toast(r.rules ? L(r.created + " اتفتح، " + r.changed + " اتعدّل، " + r.skipped + " متكرر اتخطى", r.created + " created, " + r.changed + " changed, " + r.skipped + " already done") : L("مفيش قاعدة مفعّلة", "No rule is turned on"));
    renderPage();
  }
  else if (act === "export") {
    const blob = new Blob([DB.exportJSON()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "nexora-data-" + todayISO() + ".json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(t("common.export_done"));
  }
  else if (typeof window.nxAct === "function" && window.nxAct(act, tgt)) { /* a bundle owns this action */ }
  else if (act === "resetdemo") {
    confirmDialog(t("common.reset_demo"), t("common.reset_demo_q"), () => { if (!DB.reset()) return; toast(t("common.reset_done")); });
  }
});

document.addEventListener("click", (e) => {
  const sk = e.target.closest && e.target.closest("[data-act=skip]");
  if (sk) { e.preventDefault(); const m = document.getElementById("page"); if (m) m.focus(); }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target && e.target.id === "aiq") { e.preventDefault(); const b = document.querySelector("[data-act=aiask]"); if (b) b.click(); }
});

document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.id === "importFile") {
    const f = el.files && el.files[0];
    if (!f) return;
    trackRead(readFileText(f).then((txt) => {
      const res = DB.importJSON(txt);
      if (res.reason !== "denied") toast(res.ok ? t("set.import_ok") : t("set.import_err"), res.ok ? "ok" : "err");
      if (res.ok) renderPage();
    }).catch(() => toast(t("set.import_err"), "err")));
    return;
  }
  if (el.dataset && el.dataset.act === "taskStatus") { if (!DB.allow("write")) { renderPage(); return; } DB.update("tasks", el.dataset.id, { status: el.value }); toast(t("common.saved")); return; }
  if (el.id === "taskStatus") { UI.taskStatus = el.value; renderPage(); return; }
  if (el.id === "taskPriority") { UI.taskPriority = el.value; renderPage(); return; }
  if (el.id === "taskProject") { UI.taskProject = el.value; renderPage(); return; }
});

document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "taskQ") { UI.taskQ = el.value; renderPage("taskQ"); }
  else if (el.id === "crmQ") { UI.crmQ = el.value; renderPage("crmQ"); }
  else if (el.id === "gsearch") { renderSearch(el.value); }
  else if (el.id === "knQ") { UI.knQ = el.value; renderPage("knQ"); }
  else if (el.id === "secQ") { UI.secQ = el.value; renderPage("secQ"); }
  else if (el.id && el.id.indexOf("twin_") === 0) { const o = document.getElementById("twinOut"); if (o && typeof twinOutHTML === "function") o.innerHTML = twinOutHTML(twinInputs()); }
});

/* The one screen between a sealed store and the app. It shows nothing but the box:
   a locked store has no company name, no counts and no records to show. */
function showLockScreen() {
  const root = document.getElementById("root");
  if (!root) return;
  root.innerHTML = '<div style="max-width:420px;margin:12vh auto;padding:0 16px">' +
    '<div class="card" style="padding:22px">' +
      '<div class="row" style="gap:9px;align-items:center;color:var(--cyan)">' + icon("lock", 18) +
        '<b style="color:var(--text)">' + esc(L("البيانات مقفولة", "Your data is locked")) + "</b></div>" +
      '<p class="small muted" style="margin-top:9px;line-height:1.7">' + esc(L("البيانات على الجهاز ده مشفّرة. اكتب كلمة السر عشان تفتحها.", "The data on this device is encrypted. Enter your passphrase to open it.")) + "</p>" +
      '<input class="input" id="lockPass" type="password" autocomplete="current-password" style="margin-top:12px" placeholder="' + esc(L("كلمة السر", "Passphrase")) + '" aria-label="' + esc(L("كلمة السر", "Passphrase")) + '">' +
      '<div id="lockErr" class="small" style="color:var(--danger);margin-top:9px;display:none"></div>' +
      '<button class="btn btn-primary" style="margin-top:12px;width:100%" data-act="lock-unlock">' + esc(L("افتح", "Unlock")) + "</button>" +
    "</div></div>";
  const i = document.getElementById("lockPass");
  if (i) i.focus();
}

async function init() {
  /* open the data layer first: IndexedDB, migrating any v0.1 localStorage data.
     After an unlock the store is already open, so it is not opened a second time. */
  if (typeof DB.init === 'function' && !DB.pass) {
    try { await Promise.race([DB.init(), new Promise((r) => setTimeout(r, 2500))]); } catch (e) {}
  }
  /* a sealed store cannot render the app: the passphrase comes first */
  if (DB.locked) { showLockScreen(); return; }
  if (!DB.data || !DB.data.customers) DB.load();
  if (typeof Tenancy !== "undefined" && Tenancy.applyRole) Tenancy.applyRole();
  DB.onDeny = () => toast(t("team.denied") + " (" + Tenancy.roles[Tenancy.role()][APP.lang] + ")", "err");
  applyTheme();
  document.getElementById("root").innerHTML = shellHTML();
  DB.on(() => renderPage());
  renderPage();
  /* if the data layer was still opening when the shell was drawn, draw again once it
     settles: the screen must not keep showing the starter data over the real store */
  if (typeof DB.onReady === "function") DB.onReady(function () { if (DB.data) renderPage(); });
  window.addEventListener("hashchange", () => renderPage());
  const gs = document.getElementById("gsearch");
  if (gs) gs.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { gs.blur(); renderSearch(""); } });
}
document.addEventListener("click", (e) => {
  const n = e.target.closest("[data-nid]");
  if (!n) return;
  if (markNotificationRead(n.dataset.nid)) renderBell();
});

document.addEventListener("DOMContentLoaded", init);

/* ---------------- customer 360 ---------------- */
function viewCustomer(id) {
  const s = customer360(id);
  if (!s) return '<div class="page-head"><div><h1>' + esc(L("العميل مش موجود", "Customer not found")) + '</h1></div></div><a class="btn btn-ghost" href="#/crm/customers">' + esc(L("رجوع للعملاء", "Back to customers")) + "</a>";
  const c = s.customer; const today = todayISO();
  const list = (items, f) => items.length ? '<div class="stack" style="gap:9px">' + items.map(f).join("") + "</div>" : '<p class="small muted">' + esc(L("مفيش سجلات.", "No records.")) + "</p>";
  return '<div class="page-head"><div><h1>' + esc(pick(c, "name")) + '</h1><p class="sub">' + esc((c.company || "") + (c.email ? " · " + c.email : "") + (c.phone ? " · " + c.phone : "")) + "</p></div>" +
    '<a class="btn btn-ghost" href="#/crm/customers">' + esc(L("رجوع للعملاء", "Back to customers")) + "</a></div>" +
    '<div class="grid g4">' +
      kpi(L("إجمالي الفواتير", "Billed"), fmtMoney(s.billed, true), s.invoices.length + L(" فاتورة", " invoices")) +
      kpi(L("محصّل", "Paid"), fmtMoney(s.paid, true), "") +
      kpi(L("مستحق", "Outstanding"), fmtMoney(s.outstanding, true), L("منه متأخر: ", "overdue: ") + fmtMoney(s.overdue, true)) +
      kpi(L("مهام مفتوحة", "Open tasks"), String(s.openTasks), s.projects.length + L(" مشروع", " projects")) +
    "</div>" +
    '<div class="grid g2" style="margin-top:16px">' +
      card(t("fin.tab.invoices"), "", list(s.invoices, (i) => '<div class="row-between small"><span class="num">' + esc(i.number) + '</span><span class="muted">' + esc(fmtDate(i.due)) + '</span><b class="num">' + fmtMoney(i.amount) + "</b>" + badge(t("fin.inv." + (i.status !== "paid" && i.due < today ? "overdue" : i.status)), i.status === "paid" ? "b-ok" : (i.due < today ? "b-danger" : "b-warn")) + "</div>")) +
      card(t("proj.list"), "", list(s.projects, (p) => '<a class="row-between small" href="#/projects/' + p.id + '"><span>' + esc(pick(p, "name")) + '</span><span class="muted">' + fmtMoney(p.budget, true) + "</span></a>")) +
    "</div>" +
    '<div style="margin-top:16px">' + card(t("crm.tab.leads"), "", list(s.leads, (l) => '<div class="row-between small"><span>' + esc(pick(l, "name")) + '</span><b class="num">' + fmtMoney(l.value, true) + "</b></div>")) + "</div>";
}
