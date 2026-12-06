/* ==========================================================================
   NEXORA plans screen (module 15, own bundle assets/app.plans.js).
   The catalogue and the checks live in plansx.js. This file shows the current
   plan, the five plans with their limits, and what the plan does not include.
   Charging and subscription invoices need a server and are not faked here.
   ========================================================================== */
const PL_T = {
  title: ["الاشتراك والخطط", "Subscription & plans"],
  sub: ["الخطة بتحدد عدد الأعضاء والشركات والوحدات المتاحة. الحدود دي مفعّلة فعلاً: إضافة عضو أو شركة فوق الحد بترفض، والوحدة اللي مش في خطتك مش بتفتح.", "The plan sets how many members and companies you get and which modules are included. Those limits are enforced: adding a member or a company past the limit is refused, and a module outside your plan does not open."],
  usageL: ["الاستهلاك الحالي", "Current usage"],
  usedL: ["مستخدم", "used"],
  overL: ["فوق حد الخطة", "over the plan limit"],
  usageNote: ["الأرقام دي مقروءة من بياناتك على الجهاز دلوقتي: عدد الأعضاء، عدد الشركات، الوحدات المتاحة في خطتك، وحجم البيانات المخزنة.", "These numbers are read from your data on this device now: members, companies, the modules your plan includes, and the size of the stored data."],
  ceiling: ["الدفع والفواتير والاشتراك بفواتير شهرية محتاجين سيرفر. اللي هنا حقيقي: كتالوج الخطط، الخطة المخزنة مع بياناتك، والحدود اللي بتتنفذ على الجهاز.", "Charging, invoices and monthly billing need a server. What is real here: the plan catalogue, the plan stored with your data, and the limits enforced on the device."],
  currentL: ["خطتك الحالية", "Your current plan"],
  choose: ["اختار الخطة", "Choose this plan"],
  active: ["مفعّلة", "Active"],
  membersL: ["الأعضاء", "Members"],
  companiesL: ["الشركات", "Companies"],
  modulesL: ["الوحدات", "Modules"],
  storageL: ["التخزين", "Storage"],
  agentsL: ["وكلاء الذكاء", "AI agents"],
  orL: ["عمق بحوث العمليات", "Optimisation depth"],
  integL: ["التكاملات", "Integrations"],
  reportsL: ["التقارير", "Reports"],
  supportL: ["الدعم", "Support"],
  secL: ["الأمان", "Security"],
  lockedL: ["وحدات مش في خطتك", "Modules outside your plan"],
  noneLocked: ["كل الوحدات المتاحة داخلة في خطتك.", "Every available module is in your plan."],
  priceL: ["شهريًا", "per month"],
  custom: ["تواصل", "Talk to us"],
  setOk: ["تم تحويل الخطة", "Plan changed"],
  serverNote: ["الدفع محتاج سيرفر", "Payment needs a server"]
};

function pl(key) { const v = PL_T[key]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : key; }
function plCurrent() {
  return DB.data.plan && DB.data.plan.key ? DB.data.plan : null;
}
function plModules() { return typeof NAV !== "undefined" ? NAV.reduce(function (a, g) { return a.concat(g.items.map(function (i) { return i.id; })); }, []) : []; }

function plRow(label, value) {
  return '<div class="row-between small" style="padding:4px 0"><span class="muted">' + esc(label) + "</span><b>" + esc(value) + "</b></div>";
}

/* The usage card: each meter is a limit the catalogue sets, filled with what the
   device actually holds. */
function plUsageCard(cur) {
  const u = PLANSX.usage(cur, DB.data, plModules());
  const rows = u.rows.map(function (r) {
    const color = r.over ? "var(--danger)" : r.pct >= 0.9 ? "var(--warn)" : "var(--cyan)";
    const label = r.key === "members" ? pl("membersL") : r.key === "companies" ? pl("companiesL") : r.key === "modules" ? pl("modulesL") : pl("storageL");
    return '<div style="padding:6px 0"><div class="row-between small"><span>' + esc(label) + '</span><span>' +
      esc(String(r.used) + " / " + String(r.limit) + (r.unit ? " " + r.unit : "")) + (r.over ? ' <b style="color:var(--danger)">' + esc(pl("overL")) + "</b>" : "") + "</span></div>" +
      '<span style="display:block;height:6px;border-radius:3px;background:var(--line);margin-top:4px"><span style="display:block;height:6px;border-radius:3px;width:' +
      Math.max(2, Math.round(r.pct * 100)) + "%;background:" + color + '"></span></span></div>';
  }).join("");
  return '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(pl("usageL")) + "</b>" + rows +
    '<div class="small muted" style="margin-top:8px">' + esc(pl("usageNote")) + "</div></section>";
}

function viewPlans() {
  const cur = plCurrent();
  const curName = cur ? ((PLANSX.plan(cur.key) || {})[APP.lang] || cur.key) : (APP.lang === "ar" ? "مفيش خطة متسجلة" : "No plan set");
  const members = (DB.data.members || []).length;
  const companies = (typeof DB.companies !== "undefined" && DB.companies ? DB.companies.length : 1);
  const head = '<div class="page-head"><div><h1>' + esc(pl("title")) + '</h1><p class="muted small">' + esc(pl("sub")) + "</p></div></div>";

  const current = '<section class="card" style="padding:14px">' +
    '<div class="row-between" style="gap:10px;align-items:center;flex-wrap:wrap"><b style="font-size:13px">' + esc(pl("currentL")) + "</b>" +
    '<span class="badge ' + (cur ? "b-ok" : "b-muted") + '">' + esc(curName) + "</span></div>" +
    plRow(pl("membersL"), members + (cur ? " / " + cur.limits.members : "")) +
    plRow(pl("companiesL"), companies + (cur ? " / " + cur.limits.companies : "")) +
    plRow(pl("modulesL"), cur ? String(cur.modules.length) : "—") +
    (cur ? "" : '<div class="small muted" style="margin-top:8px">' + esc(APP.lang === "ar" ? "مفيش حدود مفعّلة لحد ما تختار خطة." : "No limits are enforced until you choose a plan.") + "</div>") +
    "</section>";

  const cards = PLANSX.PLANS.map(function (p) {
    const on = !!cur && p.key === cur.key;
    const price = p.price == null ? pl("custom") : (APP.lang === "ar" ? p.price + " ج.م " : p.price + " EGP ") + pl("priceL");
    return '<section class="card" style="padding:14px' + (on ? ";border-color:var(--cyan)" : "") + '">' +
      '<div class="row-between" style="gap:8px;align-items:center"><b>' + esc(APP.lang === "ar" ? p.ar : p.en) + "</b>" +
      (on ? '<span class="badge b-ok">' + esc(pl("active")) + "</span>" : '<span class="small muted">' + esc(price) + "</span>") + "</div>" +
      plRow(pl("membersL"), String(p.limits.members)) +
      plRow(pl("companiesL"), String(p.limits.companies)) +
      plRow(pl("modulesL"), String(p.modules.length)) +
      plRow(pl("storageL"), p.storageMb >= 1000 ? (p.storageMb / 1000) + " GB" : p.storageMb + " MB") +
      plRow(pl("agentsL"), String(p.aiAgents)) +
      plRow(pl("orL"), p.orDepth) +
      plRow(pl("integL"), String(p.integrations)) +
      plRow(pl("reportsL"), String(p.reports)) +
      plRow(pl("supportL"), APP.lang === "ar" ? p.support.ar : p.support.en) +
      plRow(pl("secL"), APP.lang === "ar" ? p.security.ar : p.security.en) +
      (on ? "" : '<div style="margin-top:10px"><button class="btn btn-primary btn-sm" data-act="pl-set" data-v="' + esc(p.key) + '">' + esc(pl("choose")) + "</button></div>") +
      "</section>";
  }).join("");

  const missing = cur ? PLANSX.missing(cur, plModules()) : [];
  const locked = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(pl("lockedL")) + "</b>" +
    '<div class="small muted" style="margin-top:6px">' + (missing.length
      ? esc(missing.map(function (m) { return t("nav." + m) === "nav." + m ? m : t("nav." + m); }).join(" · "))
      : esc(pl("noneLocked"))) + "</div></section>";

  const ceiling = '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(pl("ceiling")) + "</span></div>";
  return head + current + plUsageCard(cur) + '<div class="grid g2" style="margin-top:14px;gap:12px">' + cards + "</div>" + locked + ceiling;
}

document.addEventListener("click", function (e) {
  const el = e.target.closest ? e.target.closest("[data-act='pl-set']") : null;
  if (!el) return;
  const key = el.dataset.v;
  if (!PLANSX.plan(key)) return;
  DB.data.plan = PLANSX.resolve(key);
  DB.save();
  if (typeof toast === "function") toast(pl("setOk"), "ok");
  /* the nav marks the modules this plan leaves out, so the shell is rebuilt too */
  const root = document.getElementById("root");
  if (root && typeof shellHTML === "function") root.innerHTML = shellHTML();
  renderPage();
});
