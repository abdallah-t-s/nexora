/* ---- stratx.js ---- */
const STRATX = {
  num(v) {
    const map = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9", "٫": ".", "٬": "" };
    const s = String(v == null ? "" : v).replace(/[٠-٩٫٬]/g, (c) => map[c]).replace(/,/g, ".").trim();
    const n = Number(s);
    return isFinite(n) ? n : 0;
  },
  clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; },

  kpiProgress(kpi, value) {
    if (!kpi) return null;
    const typed = value === undefined ? kpi.current : value;
    const base = this.num(kpi.baseline), target = this.num(kpi.target), cur = this.num(typed);
    if (typed === "" || typed == null) return null;
    const span = target - base;
    if (!span) return null;
    const raw = (cur - base) / span;
    return this.clamp01(raw);
  },

  timeProgress(start, end, today) {
    if (!start || !end || !today) return null;
    const s = Date.parse(start), e = Date.parse(end), t = Date.parse(today);
    if (!isFinite(s) || !isFinite(e) || !isFinite(t) || e <= s) return null;
    if (t <= s) return 0;
    if (t >= e) return 1;
    return (t - s) / (e - s);
  },

  kpiStatus(kpi, tp, value) {
    const p = this.kpiProgress(kpi, value);
    if (p === null) return "nodata";
    if (p >= 1) return "achieved";
    if (p <= 0) return "notstarted";
    if (tp === null) return "onway";
    return p + 0.1 >= tp ? "ontrack" : "behind";
  },

  objectiveProgress(objId, kpis) {
    const mine = (kpis || []).filter((k) => k && k.objectiveId === objId);
    const measured = mine.filter((k) => this.kpiProgress(k) !== null);
    if (!measured.length) return { progress: null, measured: 0, total: mine.length };
    let sum = 0, wsum = 0;
    measured.forEach((k) => { const w = this.num(k.weight) > 0 ? this.num(k.weight) : 1; sum += this.kpiProgress(k) * w; wsum += w; });
    return { progress: sum / wsum, measured: measured.length, total: mine.length };
  },

  planProgress(objectives, kpis) {
    let sum = 0, wsum = 0, measured = 0;
    (objectives || []).forEach((o) => {
      const p = this.objectiveProgress(o.id, kpis).progress;
      if (p === null) return;
      const w = this.num(o.weight) > 0 ? this.num(o.weight) : 1;
      sum += p * w; wsum += w; measured++;
    });
    return { progress: wsum ? sum / wsum : null, measured, objectives: (objectives || []).length };
  },

  gap(kpi, value) {
    const typed = value === undefined ? kpi.current : value;
    const target = this.num(kpi.target), cur = this.num(typed), base = this.num(kpi.baseline);
    const down = kpi.direction === "down";
    const remaining = down ? cur - target : target - cur;
    const span = down ? base - target : target - base;
    return { remaining, span, share: span > 0 ? Math.max(0, remaining) / span : null };
  },


  SOURCES: ["revenue", "invoiced", "expenses", "net", "receivable", "customers", "pipeline", "tasks_done", "stock_value"],
  SNAPSHOT: { receivable: true, customers: true, stock_value: true },
  inWindow(dateISO, start, end) {
    const d = String(dateISO || "").slice(0, 10);
    if (!d) return false;
    if (start && d < String(start).slice(0, 10)) return false;
    if (end && d > String(end).slice(0, 10)) return false;
    return true;
  },
  liveValue(key, ctx) {
    const c = ctx || {};
    const inv = c.invoices || [], exp = c.expenses || [], leads = c.leads || [], tasks = c.tasks || [], stock = c.inventory || [];
    const inW = (x) => this.inWindow(x, c.start, c.end);
    const sum = (arr, f) => arr.reduce((a, b) => a + this.num(f(b)), 0);
    switch (key) {
      case "revenue": return sum(inv.filter((i) => i.status === "paid" && inW(i.issue)), (i) => i.amount);
      case "invoiced": return sum(inv.filter((i) => inW(i.issue)), (i) => i.amount);
      case "expenses": return sum(exp.filter((e) => inW(e.date)), (e) => e.amount);
      case "net": return this.liveValue("revenue", c) - this.liveValue("expenses", c);
      case "receivable": return sum(inv.filter((i) => i.status === "sent" || i.status === "overdue"), (i) => i.amount);
      case "customers": return (c.customers || []).length;
      case "pipeline": return sum(leads.filter((l) => l.stage !== "won" && l.stage !== "lost"), (l) => this.num(l.value) * (this.num(l.probability) / 100));
      case "tasks_done": return tasks.filter((t) => t.status === "done" && inW(t.due)).length;
      case "stock_value": return sum(stock, (s) => this.num(s.qty) * this.num(s.cost));
      default: return null;
    }
  },
  kpiValue(kpi, ctx) {
    if (!kpi) return { value: null, live: false, source: null };
    const key = kpi.source && kpi.source !== "manual" ? kpi.source : null;
    if (key) return { value: this.liveValue(key, ctx), live: true, source: key };
    if (kpi.current === "" || kpi.current == null) return { value: null, live: false, source: null };
    return { value: this.num(kpi.current), live: false, source: null };
  },
  values(kpis, ctx) {
    const out = {};
    (kpis || []).forEach((k) => { const v = this.kpiValue(k, ctx); if (v.value !== null) out[k.id] = v.value; });
    return out;
  },
  annualRows(annuals, initiatives) {
    return (annuals || []).map((a) => {
      const year = String(a.year || "").slice(0, 4);
      const mine = (initiatives || []).filter((i) => String(i.end || "").slice(0, 4) === year);
      const planned = mine.reduce((s, i) => s + this.num(i.budget), 0);
      const spent = mine.reduce((s, i) => s + this.num(i.spent), 0);
      return { year, budget: this.num(a.budget), focus: a.focus || "", initiatives: mine.length, planned, spent,
        over: this.num(a.budget) > 0 && planned > this.num(a.budget), left: this.num(a.budget) - planned };
    }).sort((x, y) => String(x.year).localeCompare(String(y.year)));
  },
  annualGaps(kpis, year, ctx) {
    const y = String(year || "").slice(0, 4);
    return (kpis || []).map((k) => {
      const raw = k.annual && k.annual[y] !== undefined ? k.annual[y] : "";
      if (raw === "" || raw === null) return null;
      const target = this.num(raw), cur = this.kpiValue(k, ctx);
      const down = k.direction === "down";
      const gap = cur.value === null ? null : (down ? cur.value - target : target - cur.value);
      return { kpi: k, year: y, target, current: cur.value, gap, met: gap === null ? null : gap <= 0 };
    }).filter(Boolean);
  },

  budget(initiatives) {
    const list = initiatives || [];
    const planned = list.reduce((a, i) => a + this.num(i.budget), 0);
    const spent = list.reduce((a, i) => a + this.num(i.spent), 0);
    return { planned, spent, share: planned ? spent / planned : 0, over: list.filter((i) => this.num(i.spent) > this.num(i.budget) && this.num(i.budget) > 0).length };
  },

  initiativeProgress(init) {
    const p = this.num(init && init.progress);
    return p < 0 ? 0 : p > 100 ? 100 : p;
  },

  review(objectives, kpis, initiatives, start, end, today, values) {
    const tp = this.timeProgress(start, end, today);
    const val = (k) => (values && values[k.id] !== undefined ? values[k.id] : undefined);
    const counts = { achieved: 0, ontrack: 0, behind: 0, notstarted: 0, onway: 0, nodata: 0 };
    (kpis || []).forEach((k) => { counts[this.kpiStatus(k, tp, val(k))]++; });
    const budget = this.budget(initiatives);
    const findings = [];
    if (counts.behind) findings.push({ code: "behind", value: counts.behind });
    if (counts.nodata) findings.push({ code: "nodata", value: counts.nodata });
    if (counts.achieved) findings.push({ code: "achieved", value: counts.achieved });
    if (budget.over) findings.push({ code: "overBudget", value: budget.over });
    const late = (initiatives || []).filter((i) => i && i.end && today && Date.parse(i.end) < Date.parse(today) && this.initiativeProgress(i) < 100);
    if (late.length) findings.push({ code: "late", value: late.length });
    const orphan = (initiatives || []).filter((i) => i && !(objectives || []).some((o) => o.id === i.objectiveId));
    if (orphan.length) findings.push({ code: "orphan", value: orphan.length });
    const noKpi = (objectives || []).filter((o) => !(kpis || []).some((k) => k.objectiveId === o.id));
    if (noKpi.length) findings.push({ code: "noKpi", value: noKpi.length });
    if (tp !== null && tp >= 1) findings.push({ code: "windowEnded", value: Math.round(tp * 100) });
    return { counts, budget, findings, timeProgress: tp };
  }
};
if (typeof module !== "undefined" && module.exports) module.exports = STRATX;

/* ---- app20.js ---- */
const ST_T = {
  title: ["التخطيط الاستراتيجي", "Strategic planning"],
  sub: ["الرؤية والأهداف والمؤشرات والمبادرات في مكان واحد. التقدم والفجوة والمراجعة كلهم محسوبين من الأرقام اللي بتسجلها، مش مكتوبين بإيدك.", "The vision, objectives, KPIs and initiatives in one place. Progress, the gap and the review are computed from the numbers you record, not typed by hand."],
  visionL: ["الرؤية", "Vision"],
  visionPh: ["اكتب الرؤية في سطرين: المنصة فين بعد سنتين؟", "Two lines: where is the business in two years?"],
  windowL: ["نافذة الخطة", "Plan window"],
  startL: ["من", "From"],
  endL: ["إلى", "To"],
  saveL: ["حفظ الخطة", "Save plan"],
  savedL: ["الخطة اتحفظت", "Plan saved"],
  objL: ["الأهداف الاستراتيجية", "Strategic objectives"],
  kpiL: ["مؤشرات الأداء", "KPIs"],
  initL: ["المبادرات", "Initiatives"],
  newObj: ["هدف جديد", "New objective"],
  newKpi: ["مؤشر جديد", "New KPI"],
  newInit: ["مبادرة جديدة", "New initiative"],
  planProgressL: ["تقدم الخطة", "Plan progress"],
  behindL: ["مؤشرات متأخرة", "KPIs behind"],
  achievedL: ["مؤشرات تحققت", "KPIs achieved"],
  budgetL: ["الميزانية المستهلكة", "Budget used"],
  objCountL: ["أهداف", "Objectives"],
  noPlan: ["مفيش خطة متسجلة. اكتب الرؤية وحدد نافذة الخطة، وبعدها ضيف أهدافك ومؤشراتك.", "No plan yet. Write the vision and set the plan window, then add your objectives and KPIs."],
  noObj: ["مفيش أهداف متسجلة.", "No objectives recorded."],
  noKpi: ["مفيش مؤشرات متسجلة.", "No KPIs recorded."],
  noInit: ["مفيش مبادرات متسجلة.", "No initiatives recorded."],
  baselineL: ["الأساس", "Baseline"],
  currentL: ["الحالي", "Current"],
  targetL: ["المستهدف", "Target"],
  progressL: ["التقدم", "Progress"],
  statusL: ["الحالة", "Status"],
  gapL: ["تحليل الفجوات", "Gap analysis"],
  gapToL: ["الباقي للمستهدف", "Left to target"],
  expectedL: ["المتوقع الآن", "Expected by now"],
  ownerL: ["المسؤول", "Owner"],
  spentL: ["المصروف", "Spent"],
  reviewL: ["مراجعة الأداء", "Performance review"],
  noFind: ["مفيش ملاحظات محسوبة على الخطة دلوقتي.", "No computed findings on the plan right now."],
  weightL: ["الوزن", "Weight"],
  unitL: ["الوحدة", "Unit"],
  dirL: ["الاتجاه", "Direction"],
  up: ["يزيد", "Up"],
  down: ["يقل", "Down"],
  st_achieved: ["تحقق", "Achieved"],
  st_ontrack: ["في المسار", "On track"],
  st_behind: ["متأخر", "Behind"],
  st_notstarted: ["ما بدأش", "Not started"],
  st_onway: ["في الطريق", "On the way"],
  st_nodata: ["من غير رقم حالي", "No current value"],
  f_behind: ["مؤشرات تحت المسار المتوقع. راجع المؤشرات دي الأول.", "KPIs are below where they should be by now. Look at those first."],
  f_nodata: ["مؤشرات من غير رقم حالي، فمفيش تقدم محسوب ليها.", "KPIs have no current value, so no progress is computed for them."],
  f_achieved: ["مؤشرات وصلت المستهدف.", "KPIs reached their target."],
  f_overBudget: ["مبادرات مصروفها فوق ميزانيتها.", "Initiatives have spent more than their budget."],
  f_late: ["مبادرات فات تاريخ نهايتها ولسه مكملتش.", "Initiatives are past their end date and not finished."],
  f_orphan: ["مبادرات مش مربوطة بهدف موجود.", "Initiatives are not linked to an existing objective."],
  f_noKpi: ["أهداف من غير أي مؤشر، فمفيش قياس عليها.", "Objectives have no KPI, so nothing measures them."],
  f_windowEnded: ["نافذة الخطة خلصت، فالمراجعة بقت على النتيجة النهائية.", "The plan window has ended, so the review is on the final result."],
  ceiling: ["اللي محتاج سيرفر: سحب قيم المؤشرات من أنظمة برّه المنصة (محاسبة أو متجر أو CRM)، وتخطيط بأكثر من مستخدم في نفس الوقت، ودورات مراجعة مجدولة بتبعت تنبيهات لوحدها. اللي هنا حقيقي: الخطة والأهداف والمؤشرات اللي بتاخد قيمتها من سجلات المنصة نفسها، والخطط السنوية بميزانية لكل سنة، والمبادرات، وكل حساب فوقهم على الجهاز.", "Needs a server: pulling KPI values from systems outside the platform (accounting, a store, a CRM), several people planning at once, and scheduled review cycles that send their own reminders. What is real here: the plan, objectives and KPIs that take their value from the platform's own records, annual plans with a budget per year, and initiatives, with every calculation over them on the device."],
  needObjFirst: ["ضيف هدف الأول عشان تربط بيه المؤشر.", "Add an objective first so the KPI can be linked to it."],
  sourceL: ["مصدر الرقم", "Value source"],
  src_manual: ["رقم بإيدك", "Typed by hand"],
  src_revenue: ["الإيراد المحصّل", "Collected revenue"],
  src_invoiced: ["المفوتر", "Invoiced"],
  src_expenses: ["المصروف", "Expenses"],
  src_net: ["الصافي (إيراد − مصروف)", "Net (revenue − expenses)"],
  src_receivable: ["المستحق على العملاء", "Owed by customers"],
  src_customers: ["عدد العملاء", "Customers"],
  src_pipeline: ["خط المبيعات المرجّح", "Weighted pipeline"],
  src_tasks_done: ["مهام مكتملة (بتاريخ الاستحقاق)", "Tasks done (by due date)"],
  src_stock_value: ["قيمة المخزون بالتكلفة", "Stock value at cost"],
  liveL: ["من السجلات", "from the records"],
  snapshotL: ["قراءة النهارده", "a reading of today"],
  annualL: ["الخطط السنوية", "Annual plans"],
  yearL: ["السنة", "Year"],
  focusL: ["محور السنة", "Focus for the year"],
  annualBudgetL: ["ميزانية السنة", "Year budget"],
  addYearL: ["سنة جديدة", "Add a year"],
  plannedL: ["مبادرات السنة", "Initiatives in the year"],
  leftL: ["الباقي من الميزانية", "Left in the budget"],
  annualTargetsL: ["مستهدفات المؤشرات بالسنة", "Annual KPI targets"],
  noAnnual: ["مفيش خطط سنوية مسجلة. ضيف سنة بميزانية ومحور، والمبادرات اللي بتخلص في السنة دي هتتحسب عليها.", "No annual plans yet. Add a year with a budget and a focus; the initiatives that end in that year are counted against it."],
  annualSavedL: ["الخطط السنوية اتحفظت", "Annual plans saved"],
  targetsSavedL: ["المستهدفات السنوية اتحفظت", "Annual targets saved"],
  f_annualBehind: ["مؤشرات السنة الحالية لسه ما وصلتش لمستهدفها السنوي.", "KPIs are still short of this year's target."],
  f_annualOver: ["سنين ميزانيتها أقل من مبادراتها.", "Years whose initiatives cost more than the year's budget."],
  delKpi: ["اتمسح المؤشر", "KPI deleted"],
  delInit: ["اتمسحت المبادرة", "Initiative deleted"]
};
function st(k) { const v = ST_T[k]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : k; }
function stNum(n, d) {
  if (n === null || n === undefined || !isFinite(n)) return "—";
  const s = (Number(n) || 0).toFixed(d || 0).split(".");
  s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return s.join(".");
}
function stPct(v) { return v === null || v === undefined ? "—" : stNum(v * 100, 0) + "%"; }
function stStatusColor(s) {
  return s === "achieved" ? "var(--ok)" : s === "ontrack" ? "var(--cyan)" : s === "behind" ? "var(--warn)" : "var(--muted)";
}
function stBar(v, color) {
  return '<span style="display:block;height:6px;border-radius:3px;background:' + (color || "var(--cyan)") + ";width:" + Math.max(2, Math.min(100, Math.round((v || 0) * 100))) + '%"></span>';
}
function stPlan() { return (DB.data && DB.data.stratPlan) || {}; }
function stObjective(id) { return (DB.data.objectives || []).find((o) => o.id === id); }
function stCtx() {
  const p = stPlan(), d = DB.data;
  return { invoices: d.invoices || [], expenses: d.expenses || [], leads: d.leads || [], tasks: d.tasks || [],
    customers: d.customers || [], inventory: d.inventory || [], start: p.start || "", end: p.end || "" };
}
function stValues(kpis) { return STRATX.values(kpis, stCtx()); }
function stKpiCell(k) {
  const v = STRATX.kpiValue(k, stCtx());
  if (v.value === null) return { text: "—", chip: v.live ? st("liveL") : "" };
  const n = v.value;
  const text = Math.abs(n) >= 1000 ? stNum(n, 0) : stNum(n, Math.abs(n) < 10 && n !== Math.round(n) ? 2 : 1);
  return { text: text, chip: v.live ? (STRATX.SNAPSHOT[v.source] ? st("snapshotL") : st("liveL")) : "" };
}
function stYears() {
  const p = stPlan(), out = [];
  const s = parseInt(String(p.start || "").slice(0, 4), 10), e = parseInt(String(p.end || "").slice(0, 4), 10);
  const nowY = new Date().getFullYear();
  if (isFinite(s) && isFinite(e) && e >= s) { for (let y = s; y <= Math.min(e, s + 6); y++) out.push(String(y)); }
  if (!out.length) { out.push(String(nowY), String(nowY + 1), String(nowY + 2)); }
  return out;
}

if (typeof SCHEMAS !== "undefined" && !SCHEMAS.objectives) {
  SCHEMAS.objectives = { coll: "objectives", prefix: "obj", titleKey: "st.newObj", fields: [
    { k: "title", labelAr: "الهدف", label: "Objective", type: "text", req: true },
    { k: "pillar", labelAr: "المحور", label: "Pillar", type: "text" },
    { k: "owner", labelAr: "المسؤول", label: "Owner", type: "text" },
    { k: "weight", labelAr: "الوزن في الخطة", label: "Weight in the plan", type: "number" }
  ] };
  SCHEMAS.kpis = { coll: "kpis", prefix: "kpi", titleKey: "st.newKpi", fields: [
    { k: "name", labelAr: "المؤشر", label: "KPI", type: "text", req: true },
    { k: "objectiveId", labelAr: "الهدف", label: "Objective", type: "selectDynamic", source: "objectives" },
    { k: "baseline", labelAr: "الأساس", label: "Baseline", type: "number" },
    { k: "target", labelAr: "المستهدف", label: "Target", type: "number" },
    { k: "source", labelAr: "مصدر الرقم الحالي", label: "Current value source", type: "select", opts: ["manual", "revenue", "invoiced", "expenses", "net", "receivable", "customers", "pipeline", "tasks_done", "stock_value"], optPrefix: "st.src_" },
    { k: "current", labelAr: "الرقم الحالي (لو المصدر بإيدك)", label: "Current value (when typed)", type: "number" },
    { k: "unit", labelAr: "الوحدة", label: "Unit", type: "text" },
    { k: "direction", labelAr: "الاتجاه", label: "Direction", type: "select", opts: ["up", "down"], optPrefix: "st." },
    { k: "weight", labelAr: "وزن المؤشر", label: "KPI weight", type: "number" }
  ] };
  SCHEMAS.initiatives = { coll: "initiatives", prefix: "ini", titleKey: "st.newInit", fields: [
    { k: "title", labelAr: "المبادرة", label: "Initiative", type: "text", req: true },
    { k: "objectiveId", labelAr: "الهدف", label: "Objective", type: "selectDynamic", source: "objectives" },
    { k: "owner", labelAr: "المسؤول", label: "Owner", type: "text" },
    { k: "budget", labelAr: "الميزانية", label: "Budget", type: "number" },
    { k: "spent", labelAr: "المصروف", label: "Spent", type: "number" },
    { k: "progress", labelAr: "نسبة الإنجاز", label: "Progress %", type: "number" },
    { k: "start", labelAr: "البداية", label: "Start", type: "date" },
    { k: "end", labelAr: "النهاية", label: "End", type: "date" }
  ] };
}

function stPlanCard() {
  const p = stPlan();
  return '<section class="card" style="padding:14px">' +
    '<div class="row-between" style="gap:10px;align-items:center;flex-wrap:wrap"><b style="font-size:13px">' + esc(st("visionL")) + "</b>" +
    '<span class="small muted">' + esc(st("windowL")) + "</span></div>" +
    '<textarea class="textarea" id="stVision" rows="2" aria-label="' + esc(st("visionL")) + '" placeholder="' + esc(st("visionPh")) + '" style="margin-top:8px">' + esc(p.vision || "") + "</textarea>" +
    '<div class="row" style="gap:10px;flex-wrap:wrap;margin-top:8px">' +
    '<div class="field" style="min-width:150px"><label>' + esc(st("startL")) + '</label><input class="input" id="stStart" type="date" aria-label="' + esc(st("startL")) + '" value="' + esc(p.start || "") + '"></div>' +
    '<div class="field" style="min-width:150px"><label>' + esc(st("endL")) + '</label><input class="input" id="stEnd" type="date" aria-label="' + esc(st("endL")) + '" value="' + esc(p.end || "") + '"></div>' +
    '<div style="align-self:flex-end"><button class="btn btn-primary btn-sm" data-act="st-save">' + esc(st("saveL")) + "</button></div></div></section>";
}

function stKpisTable(objId, kpis, tp, values) {
  const mine = kpis.filter((k) => k.objectiveId === objId);
  if (!mine.length) return '<div class="small muted" style="margin-top:6px">' + esc(st("noKpi")) + "</div>";
  return '<div class="table-wrap" style="margin-top:8px"><table class="tbl"><thead><tr><th>' + esc(st("kpiL")) + "</th><th>" + esc(st("baselineL")) +
    '</th><th style="text-align:end">' + esc(st("currentL")) + '</th><th style="text-align:end">' + esc(st("targetL")) + '</th><th style="text-align:end">' + esc(st("progressL")) +
    '</th><th style="text-align:end">' + esc(st("statusL")) + "</th><th></th></tr></thead><tbody>" + mine.map((k) => {
      const cur = (values || {})[k.id];
      const s = STRATX.kpiStatus(k, tp, cur), pr = STRATX.kpiProgress(k, cur), cell = stKpiCell(k);
      return "<tr><td>" + esc(k.name || "") + (k.unit ? ' <span class="muted small">(' + esc(k.unit) + ")</span>" : "") + "</td>" +
        '<td style="text-align:end">' + esc(stNum(STRATX.num(k.baseline), 0)) + '</td><td style="text-align:end">' + esc(cell.text) +
        (cell.chip ? ' <span class="chip small">' + esc(cell.chip) + "</span>" : "") + "</td>" +
        '<td style="text-align:end">' + esc(stNum(STRATX.num(k.target), 0)) + '</td>' +
        '<td style="text-align:end;width:120px"><span class="small">' + esc(stPct(pr)) + "</span>" + stBar(pr, stStatusColor(s)) + "</td>" +
        '<td style="text-align:end;color:' + stStatusColor(s) + '">' + esc(st("st_" + s)) + "</td>" +
        '<td><button class="btn-quiet" data-act="st-kdel" data-id="' + esc(k.id) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 14) + "</button></td></tr>";
    }).join("") + "</tbody></table></div>";
}


function stInp(id, val, label, type, w) {
  return '<input class="input" id="' + id + '" type="' + (type || "text") + '" style="max-width:' + (w || 120) + 'px" value="' +
    esc(val == null ? "" : val) + '" aria-label="' + esc(label) + '">';
}
function stAnnualCard() {
  const p = stPlan(), raw = p.annuals || [];
  const rows = STRATX.annualRows(raw, DB.data.initiatives || []);
  const head = '<section class="card" style="padding:14px;margin-top:14px"><div class="row-between" style="gap:10px;align-items:center;flex-wrap:wrap"><b style="font-size:13px">' +
    esc(st("annualL")) + '</b><button class="btn btn-ghost btn-sm" data-act="st-ann-add">' + icon("plus", 14) + esc(st("addYearL")) + "</button></div>";
  if (!raw.length) return head + '<div class="small muted" style="margin-top:8px">' + esc(st("noAnnual")) + "</div></section>";
  const body = raw.map((a, i) => {
    const c = rows.find((r) => r.year === String(a.year || "").slice(0, 4)) || { initiatives: 0, planned: 0, spent: 0, left: 0, over: false };
    return "<tr><td>" + stInp("stYear" + i, a.year, st("yearL"), "number", 96) + "</td>" +
      "<td>" + stInp("stBudg" + i, a.budget, st("annualBudgetL"), "number", 140) + "</td>" +
      "<td>" + stInp("stFocus" + i, a.focus, st("focusL"), "text", 260) + "</td>" +
      '<td style="text-align:end">' + esc(stNum(c.initiatives, 0)) + '</td><td style="text-align:end">' + esc(stNum(c.planned, 0)) + "</td>" +
      '<td style="text-align:end">' + esc(stNum(c.spent, 0)) + '</td><td style="text-align:end' + (c.over ? ";color:var(--warn)" : "") + '">' + esc(stNum(c.left, 0)) + "</td>" +
      '<td><button class="btn-quiet" data-act="st-ann-del" data-idx="' + i + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 14) + "</button></td></tr>";
  }).join("");
  return head + '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(st("yearL")) + "</th><th>" + esc(st("annualBudgetL")) + "</th><th>" + esc(st("focusL")) +
    '</th><th style="text-align:end">' + esc(st("plannedL")) + '</th><th style="text-align:end">' + esc(st("budgetL")) + '</th><th style="text-align:end">' + esc(st("spentL")) +
    '</th><th style="text-align:end">' + esc(st("leftL")) + "</th><th></th></tr></thead><tbody>" + body + "</tbody></table></div>" +
    '<div style="margin-top:10px"><button class="btn btn-primary btn-sm" data-act="st-ann-save">' + esc(st("saveL")) + "</button></div></section>";
}

function stAnnualTargetsCard(kpis) {
  if (!kpis.length) return "";
  const years = stYears();
  const head = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(st("annualTargetsL")) + "</b>";
  const body = kpis.map((k) => "<tr><td>" + esc(k.name || "") + "</td>" + years.map((y) => {
    const v = k.annual && k.annual[y] !== undefined ? k.annual[y] : "";
    return '<td style="text-align:end">' + stInp("stAnn_" + k.id + "_" + y, v, (k.name || "") + " " + y, "number", 110) + "</td>";
  }).join("") + "</tr>").join("");
  return head + '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(st("kpiL")) + "</th>" +
    years.map((y) => '<th style="text-align:end">' + esc(y) + "</th>").join("") + "</tr></thead><tbody>" + body + "</tbody></table></div>" +
    '<div style="margin-top:10px"><button class="btn btn-primary btn-sm" data-act="st-ann-targets-save">' + esc(st("saveL")) + "</button></div></section>";
}

function viewStrategy() {
  const p = stPlan();
  const objs = DB.data.objectives || [], kpis = DB.data.kpis || [], inits = DB.data.initiatives || [];
  const today = todayISO();
  const ctx = stCtx();
  const vals = STRATX.values(kpis, ctx);
  const tp = STRATX.timeProgress(p.start, p.end, today);
  const plan = STRATX.planProgress(objs, kpis.map((k) => Object.assign({}, k, { current: vals[k.id] === undefined ? "" : vals[k.id] })));
  const rev = STRATX.review(objs, kpis, inits, p.start, p.end, today, vals);
  const annuals = STRATX.annualRows((p.annuals || []), inits);
  const thisYear = String(today).slice(0, 4);
  const aGaps = STRATX.annualGaps(kpis, thisYear, ctx);
  const behindY = aGaps.filter((g) => g.met === false).length;
  if (behindY) rev.findings.push({ code: "annualBehind", value: behindY });
  const overY = annuals.filter((a) => a.over).length;
  if (overY) rev.findings.push({ code: "annualOver", value: overY });

  const head = '<div class="page-head"><div><h1>' + esc(st("title")) + '</h1><p class="sub">' + esc(st("sub")) + "</p></div>" +
    '<div class="page-actions">' +
    '<button class="btn btn-ghost" data-act="new" data-schema="objectives">' + icon("plus", 15) + esc(st("newObj")) + "</button>" +
    '<button class="btn btn-ghost" data-act="new" data-schema="kpis">' + icon("plus", 15) + esc(st("newKpi")) + "</button>" +
    '<button class="btn btn-primary" data-act="new" data-schema="initiatives">' + icon("plus", 15) + esc(st("newInit")) + "</button></div></div>";

  const kpisTiles = '<div class="grid g3" style="gap:12px">' +
    '<div class="kpi"><div class="kpi-label">' + esc(st("planProgressL")) + '</div><div class="kpi-val num">' + esc(stPct(plan.progress)) + "</div>" +
    '<div class="kpi-foot"><span>' + esc(plan.measured + " / " + plan.objectives + " " + st("objCountL")) + "</span></div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(st("behindL")) + '</div><div class="kpi-val num" style="color:' + (rev.counts.behind ? "var(--warn)" : "var(--ok)") + '">' + esc(stNum(rev.counts.behind, 0)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(st("achievedL")) + '</div><div class="kpi-val num" style="color:var(--ok)">' + esc(stNum(rev.counts.achieved, 0)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(st("budgetL")) + '</div><div class="kpi-val num">' + esc(stPct(rev.budget.share)) + "</div>" +
    '<div class="kpi-foot"><span>' + esc(stNum(rev.budget.spent, 0) + " / " + stNum(rev.budget.planned, 0)) + "</span></div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(st("initL")) + '</div><div class="kpi-val num">' + esc(stNum(inits.length, 0)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(st("expectedL")) + '</div><div class="kpi-val num">' + esc(stPct(tp)) + "</div></div></div>";

  const objCards = objs.length ? '<div class="grid g2" style="gap:12px;margin-top:14px">' + objs.map((o) => {
    const op = STRATX.objectiveProgress(o.id, kpis);
    return '<section class="card" style="padding:14px"><div class="row-between" style="gap:8px;align-items:flex-start"><div>' +
      '<div class="card-title">' + esc(o.title || "") + "</div>" +
      '<div class="card-sub">' + esc((o.pillar || "—") + " · " + st("weightL") + " " + stNum(STRATX.num(o.weight), 0)) + "</div></div>" +
      '<div class="t-actions">' + rowActions("objectives", o.id) + "</div></div>" +
      '<div class="row-between" style="margin-top:8px"><span class="small muted">' + esc(st("progressL")) + '</span><span class="small">' + esc(stPct(op.progress)) + "</span></div>" +
      stBar(op.progress, op.progress === null ? "var(--muted)" : "var(--cyan)") +
      stKpisTable(o.id, kpis, tp, vals) + "</section>";
  }).join("") + "</div>" : '<div class="note" style="margin-top:14px">' + icon("info", 15) + "<span>" + esc(objs.length ? st("noObj") : st("noPlan")) + "</span></div>";

  const gapRows = kpis.length ? kpis.map((k) => {
    const g = STRATX.gap(k, vals[k.id]), s = STRATX.kpiStatus(k, tp, vals[k.id]), pr = STRATX.kpiProgress(k, vals[k.id]);
    return "<tr><td>" + esc(k.name || "") + "</td><td>" + esc((stObjective(k.objectiveId) || {}).title || "—") + "</td>" +
      '<td style="text-align:end">' + esc(stNum(g.remaining, 1)) + '</td><td style="text-align:end">' + esc(stPct(g.share)) + "</td>" +
      '<td style="text-align:end">' + esc(stPct(pr)) + '</td><td style="text-align:end;color:' + stStatusColor(s) + '">' + esc(st("st_" + s)) + "</td></tr>";
  }).join("") : '<tr><td colspan="6" class="muted small">' + esc(st("noKpi")) + "</td></tr>";
  const gapCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(st("gapL")) + "</b>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(st("kpiL")) + "</th><th>" + esc(st("objL")) + '</th><th style="text-align:end">' + esc(st("gapToL")) +
    '</th><th style="text-align:end">' + esc(st("gapToL")) + '</th><th style="text-align:end">' + esc(st("progressL")) + '</th><th style="text-align:end">' + esc(st("statusL")) + "</th></tr></thead><tbody>" + gapRows + "</tbody></table></div></section>";

  const initRows = inits.length ? inits.map((i) => {
    const b = STRATX.budget([i]), prog = STRATX.initiativeProgress(i);
    const over = b.over > 0;
    return "<tr><td>" + esc(i.title || "") + "</td><td>" + esc((stObjective(i.objectiveId) || {}).title || "—") + "</td><td>" + esc(i.owner || "—") + "</td>" +
      '<td style="text-align:end">' + esc(stNum(STRATX.num(i.budget), 0)) + '</td><td style="text-align:end' + (over ? ";color:var(--warn)" : "") + '">' + esc(stNum(STRATX.num(i.spent), 0)) + "</td>" +
      '<td style="text-align:end">' + esc(stNum(prog, 0)) + '%</td><td class="small">' + esc((i.start || "—") + " → " + (i.end || "—")) + "</td>" +
      '<td><button class="btn-quiet" data-act="st-idel" data-id="' + esc(i.id) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 14) + "</button></td></tr>";
  }).join("") : '<tr><td colspan="8" class="muted small">' + esc(st("noInit")) + "</td></tr>";
  const initCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(st("initL")) + "</b>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(st("initL")) + "</th><th>" + esc(st("objL")) + "</th><th>" + esc(st("ownerL")) +
    '</th><th style="text-align:end">' + esc(st("budgetL")) + '</th><th style="text-align:end">' + esc(st("spentL")) + '</th><th style="text-align:end">' + esc(st("progressL")) +
    "</th><th>" + esc(st("startL")) + "</th><th></th></tr></thead><tbody>" + initRows + "</tbody></table></div></section>";

  const findings = rev.findings.length ? rev.findings.map((f) => {
    const detail = f.value ? " — <bdi>" + esc(stNum(f.value, 0)) + (f.code === "windowEnded" ? "%" : "") + "</bdi>" : "";
    return '<div class="row" style="gap:8px;align-items:flex-start;padding:6px 0"><span style="color:var(--warn);margin-top:2px">' + icon("zap", 14) +
      '</span><span class="small">' + esc(st("f_" + f.code)) + "<b>" + detail + "</b></span></div>";
  }).join("") : '<div class="small muted">' + esc(st("noFind")) + "</div>";
  const reviewCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(st("reviewL")) + "</b>" +
    '<div class="row" style="gap:14px;flex-wrap:wrap;margin-top:8px">' +
    ["achieved", "ontrack", "behind", "notstarted", "onway", "nodata"].map((s) =>
      '<span class="small"><span class="muted">' + esc(st("st_" + s)) + ':</span> <b class="num" style="color:' + stStatusColor(s) + '">' + esc(stNum(rev.counts[s], 0)) + "</b></span>").join("") +
    "</div>" + findings + "</section>";

  const ceiling = '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(st("ceiling")) + "</span></div>";
  return head + stPlanCard() + '<div style="margin-top:14px">' + kpisTiles + "</div>" + objCards + gapCard + initCard + stAnnualCard() + stAnnualTargetsCard(kpis) + reviewCard + ceiling;
}

document.addEventListener("click", function (e) {
  if (!e.target.closest) return;
  const save = e.target.closest("[data-act='st-save']");
  if (save) {
    if (!DB.allow("write")) return;
    const v = document.getElementById("stVision"), s = document.getElementById("stStart"), en = document.getElementById("stEnd");
    const prev = DB.data.stratPlan || {};
    DB.data.stratPlan = Object.assign({}, prev, { vision: v ? v.value : "", start: s ? s.value : "", end: en ? en.value : "" });
    DB.save();
    toast(st("savedL"), "ok");
    renderPage();
    return;
  }
  const kd = e.target.closest("[data-act='st-kdel']");
  if (kd) {
    if (!DB.allow("delete")) return;
    const id = kd.dataset.id;
    confirmDialog(t("common.confirm_delete"), t("common.confirm_delete_q"), function () { DB.remove("kpis", id); toast(st("delKpi")); renderPage(); });
    return;
  }
  const idl = e.target.closest("[data-act='st-idel']");
  if (idl) {
    if (!DB.allow("delete")) return;
    const iid = idl.dataset.id;
    confirmDialog(t("common.confirm_delete"), t("common.confirm_delete_q"), function () { DB.remove("initiatives", iid); toast(st("delInit")); renderPage(); });
    return;
  }
  const addY = e.target.closest("[data-act='st-ann-add']");
  if (addY) {
    if (!DB.allow("write")) return;
    const p = DB.data.stratPlan || {};
    const list = (p.annuals || []).slice();
    const years = stYears();
    const next = years.find((y) => !list.some((a) => String(a.year) === y)) || String(new Date().getFullYear() + list.length);
    list.push({ year: next, budget: "", focus: "" });
    DB.data.stratPlan = Object.assign({}, p, { annuals: list });
    DB.save();
    renderPage();
    return;
  }
  const delY = e.target.closest("[data-act='st-ann-del']");
  if (delY) {
    if (!DB.allow("delete")) return;
    const p = DB.data.stratPlan || {};
    const list = (p.annuals || []).slice();
    list.splice(Number(delY.dataset.idx), 1);
    DB.data.stratPlan = Object.assign({}, p, { annuals: list });
    DB.save();
    toast(st("annualSavedL"));
    renderPage();
    return;
  }
  const saveY = e.target.closest("[data-act='st-ann-save']");
  if (saveY) {
    if (!DB.allow("write")) return;
    const p = DB.data.stratPlan || {};
    const list = (p.annuals || []).map((a, i) => {
      const y = document.getElementById("stYear" + i), b = document.getElementById("stBudg" + i), f = document.getElementById("stFocus" + i);
      return { year: y ? String(y.value).slice(0, 4) : a.year, budget: b ? b.value : a.budget, focus: f ? f.value : a.focus };
    });
    DB.data.stratPlan = Object.assign({}, p, { annuals: list });
    DB.save();
    toast(st("annualSavedL"), "ok");
    renderPage();
    return;
  }
  const saveT = e.target.closest("[data-act='st-ann-targets-save']");
  if (saveT) {
    if (!DB.allow("write")) return;
    const years = stYears();
    (DB.data.kpis || []).forEach((k) => {
      const annual = Object.assign({}, k.annual || {});
      years.forEach((y) => {
        const el = document.getElementById("stAnn_" + k.id + "_" + y);
        if (!el) return;
        if (String(el.value).trim() === "") delete annual[y]; else annual[y] = el.value;
      });
      k.annual = annual;
    });
    DB.save();
    toast(st("targetsSavedL"), "ok");
    renderPage();
    return;
  }
});
