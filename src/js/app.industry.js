/* ==========================================================================
   Module 9.16 on screen - industry intelligence.
   The thirteen packs, their indicators, their procedures and their checklist
   live in indx.js, which the node tests run too. This file only draws them and
   writes what the person asks for: the pack, its procedures, its tasks.
   ========================================================================== */
if (typeof I18N !== "undefined") {
  const IND_NOTE = {
    ar: "تلاتاشر قطاع، كل واحد ليه مؤشراته وإجراءاته وقائمة بدء، والهيكل الأساسي للمنصة واحد للكل (عملاء، مشروعات، مهام، مالية، موارد بشرية، مخزون). كل مؤشر محسوب من سجلاتك على الجهاز، واللي محتاج سجل مش موجود بيتقال بالنص «بيحتاج سجلات …» بدل ما يتحسب صفر. تثبيت قطاع بيكتب إجراءاته الحقيقية في إدارة العمليات وقائمته بتتحول مهام — والقطاع مش بيغيّر ولا بيمسح أي سجل عندك.",
    en: "Thirteen industries, each with its own indicators, procedures and start-up checklist, while the platform core (customers, projects, tasks, finance, HR, inventory) stays one for all of them. Every indicator is computed from your records on this device, and one that needs a record you do not have says so by name instead of printing a zero. Installing a pack writes its real procedures into the operations module and its checklist becomes tasks - and a pack never changes or deletes any record you already have."
  };
  Object.keys(IND_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.industry"] = IND_NOTE[lang]; });
}

const IND_T = {
  inTitle: ["ذكاء القطاعات", "Industry intelligence"],
  inSub: ["اختر قطاعك: مؤشرات بتتحسب من سجلاتك، وإجراءات جاهزة بتتكتب في إدارة العمليات، وقائمة بدء بتتحول مهام. الهيكل الأساسي للمنصة واحد لكل القطاعات.", "Pick your industry: indicators computed from your records, ready procedures written into the operations module, and a start-up checklist that becomes tasks. The platform core is the same for every industry."],
  inPacks: ["قطاع", "industries"],
  inInstalled: ["القطاع المثبّت", "Installed industry"],
  inNone: ["مفيش قطاع مثبّت — المنصة شغالة بهيكلها الأساسي، واختيار قطاع بضيف مؤشراته وإجراءاته بس.", "No industry installed - the platform runs on its core structure, and choosing one only adds its indicators and procedures."],
  inPreview: ["اعرض مؤشراته", "Show its indicators"],
  inSelected: ["معروض دلوقتي", "Showing now"],
  inInstall: ["ثبّت القطاع وإجراءاته", "Install the pack and its procedures"],
  inReinstall: ["حدّث إجراءات القطاع", "Add any missing procedures"],
  inInstalledOk: ["اتثبّت القطاع، واتضافت {n} إجراءات.", "Pack installed; {n} procedures added."],
  inNothingNew: ["كل إجراءات القطاع موجودة بالفعل.", "Every procedure in this pack is already here."],
  inRefused: ["الدور الحالي مش مسموحله بالكتابة.", "The current role is not allowed to write."],
  inKpis: ["مؤشرات القطاع", "The industry's indicators"],
  inKpisHint: ["كل رقم محسوب من سجلاتك الآن؛ المؤشر اللي سجله مش موجود بيقول إيه الناقص.", "Every figure is computed from your records right now; an indicator whose records are missing says what is missing."],
  inNeed: ["بيحتاج سجلات", "needs records"],
  inNoData: ["مفيش سجلات كفاية للمؤشر ده بعد.", "Not enough records for this indicator yet."],
  inProcs: ["إجراءات القطاع", "The industry's procedures"],
  inProcsHint: ["بنفس صيغة إدارة العمليات: خطوة في كل سطر مع الزمن المعياري بالدقايق. التثبيت بيكتبها إجراءات حقيقية.", "In the operations module's own format: one step per line with its standard time in minutes. Installing writes them as real procedures."],
  inMin: ["دقيقة", "min"],
  inTotal: ["الإجمالي المعياري", "Standard total"],
  inCheck: ["قائمة البدء", "The start-up checklist"],
  inCheckHint: ["علّم اللي خلص، والباقي بيتحول مهام حقيقية بضغطة.", "Tick what is done; the rest becomes real tasks with one press."],
  inMakeTasks: ["حوّل الناقص مهام", "Turn the rest into tasks"],
  inTasksMade: ["اتعملت {n} مهام.", "{n} tasks created."],
  inTasksNone: ["كل بنود القائمة خلصت.", "Every item on the checklist is done."],
  inCeiling: ["الحد الحقيقي: المؤشرات اللي محتاجة سجلات مش عندك (اشتراكات، ساعات، شحنات، غرف، محافظ، مرضى، أوامر تغيير) مابتتحسبش هنا — السجل نفسه لازم يتسجل الأول، أو ييجي من نظام خارجي على سيرفر. القوالب والمؤشرات المحسوبة والعمليات كلها حقيقية على الجهاز.", "The real ceiling: indicators that need records you do not have (subscriptions, timesheets, shipments, rooms, portfolios, patient visits, change orders) are not computed here - the record has to exist first, or arrive from an outside system through a server. The templates, the computed indicators and the processes are all real on this device."],
  inGapTitle: ["سجل مطلوب", "Record needed"],
  inDay: ["يوم", "days"]
};
function inL(k, vars) {
  const v = IND_T[k];
  let s = v ? (APP.lang === "ar" ? v[0] : v[1]) : k;
  if (vars) Object.keys(vars).forEach(function (x) { s = s.split("{" + x + "}").join(String(vars[x])); });
  return s;
}
function inNum(n) { return (Math.round(Number(n || 0) * 100) / 100).toLocaleString("en-US"); }
/* a number inside an Arabic sentence keeps its own direction: without this the
   pair "paid / total" reads back to front and a minus sign lands at the wrong end */
function inIsoStr(t) { return String.fromCharCode(0x2066) + t + String.fromCharCode(0x2069); }
function inIso(v) { return inIsoStr(inNum(v)); }
function inToday() { return new Date().toISOString().slice(0, 10); }
function inCtx() { return { data: (DB.data || {}), personal: (DB.personal || {}), today: inToday() }; }
function inPick(ar, en) { return APP.lang === "ar" ? ar : (en || ar); }

function inValue(k) {
  if (k.value == null) return null;
  if (k.unit === "pct") return inIsoStr(inNum(k.value) + "%");
  if (k.unit === "money") return (typeof fmtMoney === "function" ? fmtMoney(k.value) : inNum(k.value));
  if (k.unit === "days") return inIso(k.value) + " " + inL("inDay");
  return inNum(k.value);
}
function inSub(k) {
  const p = k.params || {};
  if (k.gap) return inPick(k.why ? k.why.ar : "", k.why ? k.why.en : "");
  if (k.value == null) return inL("inNoData");
  if (k.unit === "pct" && p.paid != null && p.total != null) return inIso(p.paid) + " / " + inIso(p.total);
  if (k.unit === "money" && p.count != null) return inIso(p.count) + " " + L("سجل", "records");
  if (k.key === "defectRate") return inIso(p.defects) + " / " + inIso(p.units);
  if (k.key === "throughput") return inIso(p.units) + " " + L("وحدة في", "units in") + " " + inIso(p.minutes) + " " + inL("inMin");
  if (k.key === "stockCover") return inIso(p.items) + " " + L("صنف", "items");
  if (k.key === "belowReorder") return L("من", "of") + " " + inIso(p.total);
  if (k.key === "loadPerPerson") return inIso(p.open) + " / " + inIso(p.people);
  if (k.key === "bestSource" && p.source) return p.source;
  if (k.key === "topCustomerShare" && p.customer) return p.customer;
  if (k.key === "winRate") return inIso(p.won) + " / " + inIso(p.decided);
  if (k.key === "attendance" || k.key === "lateShare") return inIso(p.days) + " " + L("يوم", "days");
  if (k.key === "cashCover") return L("مستحق", "receivable") + " " + (typeof fmtMoney === "function" ? fmtMoney(p.receivable) : inNum(p.receivable));
  return "";
}

function inKpiTile(k) {
  const v = inValue(k);
  const val = v == null ? '<span class="small muted">' + esc(inL("inNeed")) + "</span>" : esc(v);
  return '<div class="kpi"><div class="kpi-label">' + esc(inPick(k.ar, k.en)) + "</div>" +
    '<div class="kpi-value"' + (k.gap ? ' style="font-size:15px"' : "") + ">" + val + "</div>" +
    '<div class="kpi-sub small muted">' + esc(inSub(k)) + "</div></div>";
}

function inPackCard(p, sel, installed) {
  const on = p.id === sel;
  return '<button class="card" data-act="in-pick" data-id="' + esc(p.id) + '" aria-pressed="' + (on ? "true" : "false") + '" style="text-align:start;cursor:pointer;margin:0;' + (on ? "border-color:var(--violet)" : "") + '">' +
    '<div class="row-between" style="gap:8px;align-items:center"><div class="card-title" style="margin:0">' + esc(inPick(p.ar, p.en)) + "</div>" +
    (installed ? badge(L("مثبّت", "installed"), "b-cyan") : "") + "</div>" +
    '<div class="small muted" style="margin-top:8px">' + esc(inNum(p.kpis.length + 1)) + " " + esc(L("مؤشر", "indicators")) + " · " + esc(inNum(p.processes.length)) + " " + esc(L("إجراء", "procedures")) + " · " + esc(inNum(p.checklist.length)) + " " + esc(L("بند", "checks")) + "</div></button>";
}

function inProcCard(p, idx) {
  const steps = INDX.parseSteps(APP.lang === "ar" ? p.steps : (p.stepsEn || p.steps));
  const total = steps.reduce(function (a, s) { return a + s.targetMin; }, 0);
  const rowsHtml = steps.map(function (s) {
    return '<div class="row-between small" style="gap:10px"><span>' + esc(s.name) + '</span><span class="muted">' + esc(inIso(s.targetMin)) + " " + esc(inL("inMin")) + "</span></div>";
  }).join("");
  return '<div class="card" style="margin-top:10px"><div class="row-between" style="gap:8px;align-items:center;flex-wrap:wrap">' +
    '<div class="card-title" style="margin:0">' + esc(inPick(p.ar, p.en)) + "</div>" +
    '<div class="small muted">' + esc(inL("inTotal")) + ": " + esc(inIso(total)) + " " + esc(inL("inMin")) + "</div></div>" +
    '<div style="margin-top:8px">' + rowsHtml + "</div></div>";
}

function viewIndustry() {
  const data = DB.data || {};
  const cur = INDX.current(data);
  const sel = INDX.byId[UI.indSel] ? UI.indSel : (cur ? cur.id : "software");
  const pack = INDX.byId[sel];
  const head = '<div class="page-head"><div><h1>' + esc(inL("inTitle")) + '</h1><p class="sub">' + esc(inL("inSub")) + "</p></div>" +
    '<div class="page-actions">' + badge(inNum(INDX.INDUSTRIES.length) + " " + inL("inPacks"), "b-cyan") + "</div></div>";
  const state = '<div class="note' + (cur ? "" : " warn") + '" style="margin-top:14px">' + icon("info", 16) + "<span>" +
    (cur ? esc(inL("inInstalled") + ": " + inPick(cur.pack.ar, cur.pack.en) + " · " + cur.at) : esc(inL("inNone"))) + "</span></div>";
  const grid = '<div class="grid g3" style="margin-top:14px;gap:10px">' + INDX.INDUSTRIES.map(function (p) { return inPackCard(p, sel, !!(cur && cur.id === p.id)); }).join("") + "</div>";
  const kpis = INDX.kpis(sel, inCtx());
  const kpiBlock = '<section class="card" style="margin-top:14px"><div class="row-between" style="gap:8px;align-items:center;flex-wrap:wrap">' +
    '<div class="card-title" style="margin:0">' + esc(inL("inKpis") + " — " + inPick(pack.ar, pack.en)) + '</div>' +
    '<button class="btn btn-primary btn-sm" data-act="in-install" data-id="' + esc(sel) + '">' + esc(cur && cur.id === sel ? inL("inReinstall") : inL("inInstall")) + "</button></div>" +
    '<div class="small muted" style="margin-top:6px">' + esc(inL("inKpisHint")) + "</div>" +
    '<div class="kpis" style="margin-top:12px">' + kpis.map(inKpiTile).join("") + "</div></section>";
  const procs = '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(inL("inProcs")) + '</div>' +
    '<div class="small muted" style="margin-top:6px">' + esc(inL("inProcsHint")) + "</div>" +
    pack.processes.map(inProcCard).join("") + "</section>";
  const list = INDX.checklist(sel, data);
  const checkRows = list.map(function (c) {
    return '<label class="row" style="gap:10px;align-items:flex-start;margin-top:8px;cursor:pointer"><input type="checkbox" data-act="in-check" data-key="' + esc(c.key) + '" data-id="' + esc(sel) + '"' + (c.done ? " checked" : "") + ' aria-label="' + esc(inPick(c.ar, c.en)) + '"><span' + (c.done ? ' class="muted" style="text-decoration:line-through"' : "") + ">" + esc(inPick(c.ar, c.en)) + "</span></label>";
  }).join("");
  const check = '<section class="card" style="margin-top:14px"><div class="row-between" style="gap:8px;align-items:center;flex-wrap:wrap">' +
    '<div class="card-title" style="margin:0">' + esc(inL("inCheck")) + '</div>' +
    '<button class="btn btn-ghost btn-sm" data-act="in-tasks" data-id="' + esc(sel) + '">' + esc(inL("inMakeTasks")) + "</button></div>" +
    '<div class="small muted" style="margin-top:6px">' + esc(inL("inCheckHint")) + "</div>" + checkRows + "</section>";
  const ceiling = '<div class="note warn" style="margin-top:14px">' + icon("info", 16) + "<span>" + esc(inL("inCeiling")) + "</span></div>";
  return head + state + grid + kpiBlock + procs + check + ceiling;
}

/* ---------------------------------- writes ------------------------------- */
function inInstall(id) {
  if (typeof DB.allow === "function" && !DB.allow("write")) { toast(inL("inRefused"), "err"); return; }
  const plan = INDX.plan(id, DB.data);
  if (!plan.ok) return;
  plan.procedures.forEach(function (p) {
    Store.add("procedures", { id: uid("prc"), name: p.name, nameEn: p.nameEn, area: p.area, areaEn: p.areaEn, stepsText: p.stepsText, stepsTextEn: p.stepsTextEn });
  });
  const done = (DB.data.industry && DB.data.industry.id === id && DB.data.industry.done) ? DB.data.industry.done : {};
  DB.data.industry = { id: id, at: inToday(), done: done };
  if (typeof DB.audit === "function") DB.audit("industry.install", "procedures", id, plan.procedures.length + " procedures");
  if (typeof DB.flush === "function") DB.flush();
  UI.indSel = id;
  toast(plan.procedures.length ? inL("inInstalledOk", { n: plan.procedures.length }) : inL("inNothingNew"), "ok");
  renderPage();
}

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  const act = String(el.dataset.act || "");
  if (act === "in-pick") {
    e.preventDefault();
    UI.indSel = String(el.dataset.id || "software");
    renderPage();
    return;
  }
  if (act === "in-install") {
    e.preventDefault();
    inInstall(String(el.dataset.id || "software"));
    return;
  }
  if (act !== "in-tasks") return;
  e.preventDefault();
  if (typeof DB.allow === "function" && !DB.allow("write")) { toast(inL("inRefused"), "err"); return; }
  const id = String(el.dataset.id || "software");
  const list = INDX.checklist(id, DB.data);
  const pack = INDX.byId[id];
  const left = list.filter(function (c) { return !c.done; });
  if (!left.length) { toast(inL("inTasksNone"), "ok"); return; }
  left.forEach(function (c) {
    Store.add("tasks", { id: uid("tsk"), title: inPick(c.ar, c.en), status: "todo", due: "", priority: "medium", desc: "9.16 · " + inPick(pack.ar, pack.en) });
  });
  if (typeof DB.audit === "function") DB.audit("industry.tasks", "tasks", id, left.length + " tasks");
  if (typeof DB.flush === "function") DB.flush();
  toast(inL("inTasksMade", { n: left.length }), "ok");
  renderPage();
});

document.addEventListener("change", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act='in-check']") : null;
  if (!el) return;
  const id = String(el.dataset.id || "");
  const key = String(el.dataset.key || "");
  if (!INDX.byId[id]) return;
  if (typeof DB.allow === "function" && !DB.allow("write")) { toast(inL("inRefused"), "err"); renderPage(); return; }
  if (!DB.data.industry || DB.data.industry.id !== id) DB.data.industry = { id: id, at: inToday(), done: {} };
  if (!DB.data.industry.done || typeof DB.data.industry.done !== "object") DB.data.industry.done = {};
  if (el.checked) DB.data.industry.done[key] = 1; else delete DB.data.industry.done[key];
  if (typeof DB.audit === "function") DB.audit("industry.check", "industry", id + ":" + key, el.checked ? "done" : "open");
  if (typeof DB.flush === "function") DB.flush();
  renderPage();
});
