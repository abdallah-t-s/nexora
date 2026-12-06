/* ---- twin.js ---- */
var AGING_BUCKETS = [
  { key: "current", ar: "لسه مستحقش", en: "Not due yet", min: -Infinity, max: 0 },
  { key: "d30", ar: "1-30 يوم", en: "1-30 days", min: 1, max: 30 },
  { key: "d60", ar: "31-60 يوم", en: "31-60 days", min: 31, max: 60 },
  { key: "d90", ar: "61-90 يوم", en: "61-90 days", min: 61, max: 90 },
  { key: "d90p", ar: "أكتر من 90", en: "Over 90", min: 91, max: Infinity }
];
var VARIABLE_COST_CATS = ["hardware", "services", "travel"];

function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }

function biData() {
  const d = DB.data; const today = todayISO(); const ms = moneySeries(6);
  const seg = {}; const segOf = {}; d.customers.forEach((c) => { segOf[c.name] = c.segment || "other"; });
  d.invoices.filter((i) => i.status === "paid").forEach((i) => { const s = segOf[i.customer] || "other"; seg[s] = (seg[s] || 0) + Number(i.amount || 0); });
  const aging = AGING_BUCKETS.map((b) => ({ key: b.key, ar: b.ar, en: b.en, count: 0, amount: 0 }));
  d.invoices.filter((i) => i.status !== "paid").forEach((i) => {
    const late = i.due ? daysBetween(i.due, today) : 0;
    const k = AGING_BUCKETS.findIndex((b) => late >= b.min && late <= b.max);
    if (k > -1) { aging[k].count++; aging[k].amount += Number(i.amount || 0); }
  });
  const stages = STAGES.map((s) => { const ls = d.leads.filter((l) => l.stage === s); return { stage: s, count: ls.length, value: ls.reduce((a, l) => a + Number(l.value || 0), 0) }; });
  const items = d.inventory.map((i) => ({ id: i.id, name: pick(i, "name"), value: Number(i.qty || 0) * Number(i.cost || 0) })).sort((a, b) => b.value - a.value);
  const totalV = items.reduce((a, b) => a + b.value, 0); let run = 0;
  items.forEach((i) => { const before = totalV ? run / totalV : 0; run += i.value; i.cum = totalV ? run / totalV : 0; i.cls = before < 0.8 ? "A" : before < 0.95 ? "B" : "C"; });
  const billed = d.invoices.reduce((a, i) => a + Number(i.amount || 0), 0);
  const paid = d.invoices.filter((i) => i.status === "paid").reduce((a, i) => a + Number(i.amount || 0), 0);
  const cat = {}; d.expenses.forEach((e) => { cat[e.category] = (cat[e.category] || 0) + Number(e.amount || 0); });
  return { segments: seg, aging, stages, abc: items, collectionRate: billed ? paid / billed : 0, expenseByCategory: cat, months: ms.months, rev: ms.rev, exp: ms.exp };
}

function twinBaseline() {
  const d = DB.data; const ms = moneySeries(3);
  const R = ms.rev.reduce((a, b) => a + b, 0) / (ms.rev.length || 1);
  const E = ms.exp.reduce((a, b) => a + b, 0) / (ms.exp.length || 1);
  let varE = 0, totE = 0;
  const from = ms.months[0].key;
  d.expenses.filter((e) => (e.date || "").slice(0, 7) >= from).forEach((e) => { totE += Number(e.amount || 0); if (VARIABLE_COST_CATS.indexOf(e.category) > -1) varE += Number(e.amount || 0); });
  const outstanding = d.invoices.filter((i) => i.status !== "paid").reduce((a, i) => a + Number(i.amount || 0), 0);
  return { revenue: R, expenses: E, variableShare: totE ? varE / totE : 0, outstanding, collectionRate: biData().collectionRate };
}

function twinRun(p, base) {
  const b = base || twinBaseline(); const n = Math.max(1, Math.min(24, Math.round(p.months == null ? 6 : p.months)));
  const run = (price, growth, expense, collect) => {
    const net = []; let cum = 0; const cumulative = []; const rev = []; const exp = [];
    for (let t = 1; t <= n; t++) {
      const vol = Math.pow(1 + growth, t);
      const r = b.revenue * (1 + price) * vol;
      const fixed = b.expenses * (1 - b.variableShare); const variable = b.expenses * b.variableShare * vol;
      const e = (fixed + variable) * (1 + expense);
      const rec = t <= 3 ? (b.outstanding * collect) / 3 : 0;
      rev.push(r + rec); exp.push(e); net.push(r + rec - e); cum += r + rec - e; cumulative.push(cum);
    }
    return { rev, exp, net, cumulative, total: cum };
  };
  const base0 = run(0, 0, 0, b.collectionRate);
  const sc = run(p.price || 0, p.growth || 0, p.expense || 0, p.collect == null ? b.collectionRate : p.collect);
  const beMonth = (arr) => { const k = arr.findIndex((v) => v >= 0); return k > -1 ? k + 1 : null; };
  return { months: n, baseline: base0, scenario: sc, delta: sc.total - base0.total, breakEven: beMonth(sc.cumulative), baselineBreakEven: beMonth(base0.cumulative), base: b };
}

/* ---- twinx.js ---- */
const TWIN_SHOCKS = [
  { k: "price", step: 0.1, id: "price" },
  { k: "growth", step: 0.05, id: "growth" },
  { k: "expense", step: 0.1, id: "expense" },
  { k: "collect", step: 0.2, id: "collect" }
];


function twinSeason(monthCount) {
  const d = DB.data; const months = lastMonths(monthCount || 18); const keys = months.map(function (m) { return m.key; });
  const byKey = {}; keys.forEach(function (k) { byKey[k] = 0; });
  d.invoices.filter(function (i) { return i.status === "paid"; }).forEach(function (i) {
    const k = (i.issue || "").slice(0, 7); if (byKey[k] !== undefined) byKey[k] += Number(i.amount || 0);
  });
  const vals = keys.map(function (k) { return byKey[k]; });
  const active = vals.filter(function (v) { return v > 0; }).length;
  const sum = Array(12).fill(0), cnt = Array(12).fill(0);
  keys.forEach(function (k, i) { const mo = Number(k.slice(5, 7)) - 1; sum[mo] += vals[i]; cnt[mo]++; });
  const avg = sum.map(function (s, i) { return cnt[i] ? s / cnt[i] : 0; });
  const overall = avg.reduce(function (a, b) { return a + b; }, 0) / 12;
  const enough = active >= 12 && overall > 0;
  return {
    indices: avg.map(function (v) { return enough && overall ? Math.max(0.4, Math.min(1.8, v / overall)) : 1; }),
    enough: enough, months: active
  };
}

function twinSplit(monthCount) {
  const d = DB.data; const months = lastMonths(monthCount || 12); const keys = months.map(function (m) { return m.key; });
  const rev = {}; keys.forEach(function (k) { rev[k] = 0; });
  d.invoices.filter(function (i) { return i.status === "paid"; }).forEach(function (i) {
    const k = (i.issue || "").slice(0, 7); if (rev[k] !== undefined) rev[k] += Number(i.amount || 0);
  });
  const cats = {};
  d.expenses.forEach(function (e) {
    const k = (e.date || "").slice(0, 7); if (rev[k] === undefined) return;
    const c = e.category || "other"; cats[c] = cats[c] || {}; cats[c][k] = (cats[c][k] || 0) + Number(e.amount || 0);
  });
  const rv = keys.map(function (k) { return rev[k]; });
  const meanR = rv.reduce(function (a, b) { return a + b; }, 0) / (rv.length || 1);
  const varR = rv.reduce(function (a, b) { return a + (b - meanR) * (b - meanR); }, 0) / (rv.length || 1);
  const rows = Object.keys(cats).map(function (c) {
    const xs = keys.map(function (k) { return cats[c][k] || 0; });
    const total = xs.reduce(function (a, b) { return a + b; }, 0);
    const meanX = total / (xs.length || 1);
    let cov = 0;
    if (varR > 0) xs.forEach(function (x, i) { cov += (x - meanX) * (rv[i] - meanR); });
    const beta = varR > 0 ? cov / (xs.length || 1) / varR : 0;
    return { category: c, total: total, beta: Math.max(0, Math.min(1, beta)), estimated: varR > 0 && total > 0 };
  }).sort(function (a, b) { return b.total - a.total; });
  const tot = rows.reduce(function (a, r) { return a + r.total; }, 0);
  const variableShare = tot ? rows.reduce(function (a, r) { return a + r.total * r.beta; }, 0) / tot : 0;
  return { rows: rows, variableShare: variableShare, months: keys.length, enough: keys.length >= 6 && varR > 0 };
}

function twinRun2(p, base, ext) {
  const b = base || twinBaseline(); const e = ext || {};
  const n = Math.max(1, Math.min(24, Math.round(p.months == null ? 6 : Number(p.months))));
  const split = e.split != null ? e.split : b.variableShare;
  const season = e.season && e.season.enough ? e.season.indices : null;
  const fixedBase = b.expenses * (1 - split), varBase = b.expenses * split;
  const hires = Number(e.hires) || 0, hireCost = Number(e.hireCost) || 0;
  const branchCost = Number(e.branchCost) || 0, branchRevenue = Number(e.branchRevenue) || 0;
  const supplier = Number(e.supplier) || 0;
  const dis = e.disruption && Number(e.disruption.month) > 0 ? e.disruption : null;
  const startMonth = new Date().getMonth();
  const run = function (price, growth, expense, collect) {
    const rev = [], exp = [], net = [], cumulative = []; let cum = 0;
    for (let t = 1; t <= n; t++) {
      const cal = (startMonth + t - 1) % 12;
      const sIdx = season ? season[cal] : 1;
      const vol = Math.pow(1 + growth, t) * sIdx;
      let r = b.revenue * (1 + price) * vol + branchRevenue;
      let variable = varBase * vol * (1 + supplier);
      const fixed = fixedBase + hires * hireCost + branchCost;
      if (dis && Math.round(Number(dis.month)) === t) {
        r *= 1 - (Number(dis.revLoss) || 0);
        variable *= 1 + (Number(dis.costSpike) || 0);
      }
      const cost = (fixed + variable) * (1 + expense);
      const rec = t <= 3 ? (b.outstanding * collect) / 3 : 0;
      rev.push(r + rec); exp.push(cost); net.push(r + rec - cost); cum += r + rec - cost; cumulative.push(cum);
    }
    return { rev: rev, exp: exp, net: net, cumulative: cumulative, total: cum };
  };
  const base0 = run(0, 0, 0, b.collectionRate);
  const sc = run(p.price || 0, p.growth || 0, p.expense || 0, p.collect == null ? b.collectionRate : p.collect);
  const beMonth = function (arr) { const k = arr.findIndex(function (v) { return v >= 0; }); return k > -1 ? k + 1 : null; };
  return { months: n, baseline: base0, scenario: sc, delta: sc.total - base0.total, breakEven: beMonth(sc.cumulative),
    baselineBreakEven: beMonth(base0.cumulative), base: b, split: split, seasonal: !!season };
}

function twinClean(p, base) {
  const b = base || twinBaseline();
  return {
    price: Number(p && p.price) || 0, growth: Number(p && p.growth) || 0, expense: Number(p && p.expense) || 0,
    collect: p && p.collect != null && !isNaN(Number(p.collect)) ? Number(p.collect) : b.collectionRate,
    months: Math.max(1, Math.min(24, Math.round(p && p.months != null ? Number(p.months) : 6) || 6))
  };
}

function twinSensitivity(p, base, ext) {
  const b = base || twinBaseline(); const c = twinClean(p, b);
  const now = twinRun2(c, b, ext).scenario.total;
  return TWIN_SHOCKS.map(function (s) {
    const q = Object.assign({}, c);
    q[s.k] = s.k === "collect" ? Math.min(1, c.collect + s.step) : c[s.k] + s.step;
    const moved = s.k === "collect" ? q.collect - c.collect : s.step;
    return { lever: s.id, step: moved, delta: twinRun2(q, b, ext).scenario.total - now };
  }).sort(function (x, y) { return Math.abs(y.delta) - Math.abs(x.delta); });
}

function twinCompare(scenarios, base, ext) {
  const b = base || twinBaseline();
  return (scenarios || []).map(function (sc) {
    const c = twinClean(sc.inputs, b); const r = twinRun2(c, b, ext);
    return { id: sc.id, name: sc.name, inputs: c, total: r.scenario.total, delta: r.delta, breakEven: r.breakEven, baselineBreakEven: r.baselineBreakEven };
  });
}

/* ---- app10.js ---- */
function twinCollect(rate) {
  const exact = twinBaseline().collectionRate * 100;
  const el = document.getElementById("twin_collect"); if (!el) return exact;
  const v = Number(el.value); if (isNaN(v)) return exact;
  return v === rate ? exact : v;
}
function twinInputs() {
  const g = (id, def) => { const el = document.getElementById(id); const v = el ? Number(el.value) : def; return isNaN(v) ? def : v; };
  const rate = Number((twinBaseline().collectionRate * 100).toFixed(1));
  return { price: g("twin_price", 0) / 100, growth: g("twin_growth", 0) / 100, expense: g("twin_expense", 0) / 100, collect: twinCollect(rate) / 100, months: g("twin_months", 6),
    hires: g("twin_hires", 0), hireCost: g("twin_hirecost", 0), branchCost: g("twin_branch_cost", 0), branchRevenue: g("twin_branch_rev", 0),
    supplier: g("twin_supplier", 0) / 100, disMonth: g("twin_dis_month", 0), disLoss: g("twin_dis_loss", 0) / 100, disSpike: g("twin_dis_spike", 0) / 100 };
}
function twinExt(inp) {
  const i = inp || twinInputs();
  return { season: twinSeason(), split: twinSplit().variableShare, hires: i.hires, hireCost: i.hireCost,
    branchCost: i.branchCost, branchRevenue: i.branchRevenue, supplier: i.supplier,
    disruption: i.disMonth > 0 ? { month: i.disMonth, revLoss: i.disLoss, costSpike: i.disSpike } : null };
}
function twinOutHTML(p) {
  const r = twinRun2(p, null, twinExt(p)); const lab = []; for (let i = 1; i <= r.months; i++) lab.push(L("ش" + i, "M" + i));
  const money = (v) => fmtMoney(v, true);
  const be = (m) => m ? L("الشهر " + m, "Month " + m) : L("مش في المدى ده", "not within range");
  return '<div class="grid g4">' +
      kpi(L("صافي التدفق (الأساس)", "Net cash flow (baseline)"), money(r.baseline.total), L("خلال " + r.months + " شهر", "over " + r.months + " months")) +
      kpi(L("صافي التدفق (السيناريو)", "Net cash flow (scenario)"), money(r.scenario.total), L("خلال " + r.months + " شهر", "over " + r.months + " months")) +
      kpi(L("الفرق", "Difference"), (r.delta >= 0 ? "+" : "") + money(r.delta), L("السيناريو ناقص الأساس", "scenario minus baseline")) +
      kpi(L("نقطة التعادل التراكمي", "Cumulative break-even"), be(r.breakEven), L("الأساس: ", "Baseline: ") + be(r.baselineBreakEven)) +
    "</div>" +
    '<div style="margin-top:16px">' + card(L("صافي التدفق التراكمي", "Cumulative net cash flow"), "",
      lineChart([{ name: L("الأساس", "Baseline"), color: "#00C9E8", points: r.baseline.cumulative }, { name: L("السيناريو", "Scenario"), color: "#7545E8", points: r.scenario.cumulative }], lab) +
      legend([{ label: L("الأساس", "Baseline"), color: "#00C9E8" }, { label: L("السيناريو", "Scenario"), color: "#7545E8" }])) + "</div>" +
    '<div style="margin-top:16px">' + twinSens(twinClean(p), twinExt(p)) + "</div>";
}
function viewTwin() {
  const b = twinBaseline(); const money = (v) => fmtMoney(v, true);
  const emps = (DB.data.employees || []).filter((e) => Number(e.salary) > 0);
  const avgSalary = emps.length ? Math.round(emps.reduce((a, e) => a + Number(e.salary), 0) / emps.length) : 0;
  const season = twinSeason(), split = twinSplit();
  const field = (id, label, val, step) => '<label class="stack" style="gap:6px"><span class="label">' + esc(label) + '</span><input id="' + id + '" class="input" type="number" step="' + (step || 1) + '" value="' + val + '"></label>';
  return '<div class="page-head"><div><h1>' + esc(L("التوأم الرقمي للأعمال", "Business digital twin")) + '</h1><p class="sub">' + esc(L("نموذج شهري بسيط لتدفقك النقدي. غيّر العوامل وشوف الأثر محسوبًا.", "A simple monthly model of your cash flow. Change the levers and read the computed effect.")) + "</p></div></div>" +
    card(L("العوامل", "Levers"), L("القيم بالنسبة المئوية. صفر معناها من غير تغيير.", "Values in percent. Zero means no change."),
      '<div class="grid g4" style="gap:14px">' +
        field("twin_price", L("تغيير السعر %", "Price change %"), 0) + field("twin_growth", L("نمو الحجم شهريًا %", "Volume growth per month %"), 0) +
        field("twin_expense", L("تغيير المصروفات %", "Expense change %"), 0) + field("twin_collect", L("نسبة تحصيل المستحقات خلال 3 شهور %", "Share of open receivables collected in 3 months %"), Number((b.collectionRate * 100).toFixed(1)), 0.1) +
      "</div>" + '<div style="margin-top:12px;max-width:220px">' + field("twin_months", L("عدد الشهور", "Months"), 6) + "</div>") +
    card(L("عوامل الهيكل", "Structure levers"), L("توظيف وفرع ومورد وتعطل: كل واحد له أثر محسوب على النموذج، مش تخمين مكتوب.", "Hiring, a branch, a supplier and a disruption: each has a computed effect on the model."),
      '<div class="grid g4" style="gap:14px">' +
        field("twin_hires", L("عدد الموظفين الجدد", "New hires"), 0) + field("twin_hirecost", L("تكلفة الموظف شهريًا", "Cost per hire a month"), avgSalary, 100) +
        field("twin_branch_cost", L("تكلفة فرع جديد شهريًا", "New branch cost a month"), 0, 100) + field("twin_branch_rev", L("إيراد الفرع شهريًا", "Branch revenue a month"), 0, 100) +
        field("twin_supplier", L("تغيير تكلفة المورد %", "Supplier cost change %"), 0, 0.1) +
      "</div>" +
      '<div class="grid g3" style="gap:14px;margin-top:12px">' +
        field("twin_dis_month", L("شهر التعطل (0 = مفيش)", "Disruption month (0 = none)"), 0) +
        field("twin_dis_loss", L("إيراد فايت في الشهر ده %", "Revenue lost that month %"), 0) +
        field("twin_dis_spike", L("زيادة تكلفة في الشهر ده %", "Cost spike that month %"), 0) +
      "</div>" + (avgSalary ? '<p class="small muted" style="margin-top:8px">' + esc(L("تكلفة الموظف الافتراضية = متوسط رواتب الموظفين عندك (" + money(avgSalary) + ").", "The default cost per hire is the average of your employees' salaries (" + money(avgSalary) + ").")) + "</p>" : "")) +
    '<div id="twinOut" style="margin-top:16px">' + twinOutHTML(twinInputs()) + "</div>" +
    '<div style="margin-top:16px">' + twinScenariosHTML() + "</div>" +
    '<div style="margin-top:16px">' + card(L("الافتراضات", "Assumptions"), "", '<div class="stack" style="gap:8px;font-size:12.5px;color:var(--text-soft)">' +
      [L("الأساس: متوسط آخر 3 شهور. إيراد محصّل " + money(b.revenue) + " ومصروفات " + money(b.expenses) + " شهريًا.", "Baseline: average of the last 3 months. Collected revenue " + money(b.revenue) + " and expenses " + money(b.expenses) + " per month."),
       L("نسبة المصروف اللي بيتحرك مع الإيراد محسوبة من شهورك: " + Math.round(split.variableShare * 100) + "% متغير. لكل بند معامل من 0 (ثابت) لـ 1 (متغير) طالع من ميل مصروفه الشهري على إيرادك المحصّل" + (split.enough ? "" : " — والبيانات لسه مش كفاية، فالمعاملات كلها صفر وده مكتوب") + ".", "The share of cost that moves with revenue is estimated from your own months: " + Math.round(split.variableShare * 100) + "% is variable. Each category has a factor from 0 (fixed) to 1 (variable) taken from the slope of its monthly spend against your collected revenue" + (split.enough ? "" : ", and there is not enough history yet, so every factor is zero and the screen says so") + "."),
       L("الموسمية: " + (season.enough ? "مؤشر لكل شهر محسوب من " + season.months + " شهر إيراد عندك، وبيتطبق على إيراد الشهور الجاية." : "مفيش 12 شهر إيراد كفاية لقياس موسمية، فالمؤشرات كلها 1 والموسمية متطبقةش."), "Seasonality: " + (season.enough ? "one index per calendar month computed from " + season.months + " months of your revenue, applied to the coming months." : "there are not twelve months of revenue yet, so every index is 1 and seasonality is not applied.")),
       L("المستحقات المفتوحة " + money(b.outstanding) + " بتتحصّل بالتساوي على 3 شهور بالنسبة اللي تحددها. الأساس بيستخدم نسبة تحصيلك التاريخية (" + Math.round(b.collectionRate * 100) + "%).", "Open receivables of " + money(b.outstanding) + " are collected evenly over 3 months at the share you set. The baseline uses your historical collection rate (" + Math.round(b.collectionRate * 100) + "%)."),
       L("مفيش سوق ولا ضرائب ولا منافسة. ده نموذج لقرار مبدئي مبني على بياناتك وافتراضات مكتوبة، مش توقع للمستقبل.", "No market, tax or competition. It supports a first decision built on your data and the assumptions above, and is not a forecast.")
      ].map((x) => '<div class="row" style="gap:9px;align-items:flex-start"><span style="color:var(--cyan)">' + icon("chevronLeft", 14) + "</span><span>" + esc(x) + "</span></div>").join("") + "</div>") + "</div>";
}


function twinSens(p, ext) {
  const rows = twinSensitivity(p, null, ext);
  const money = (v) => fmtMoney(v, true);
  const name = { price: L("السعر +10%", "Price +10%"), growth: L("نمو الحجم +5 نقط شهريًا", "Volume growth +5 points a month"), expense: L("المصروفات +10%", "Expenses +10%"), collect: L("التحصيل +20 نقطة", "Collection +20 points") };
  const max = Math.max.apply(null, rows.map((r) => Math.abs(r.delta)).concat([1]));
  return card(L("أي عامل أهم؟", "Which lever matters most?"), L("أثر تحريك كل عامل لوحده على صافي التدفق، من الإعدادات الحالية.", "The effect of nudging each lever on its own on net cash flow, from the current settings."),
    hbarList(rows.map((r) => ({ label: name[r.lever], value: Math.abs(r.delta) || 0.0001, display: (r.delta >= 0 ? "+" : "-") + money(Math.abs(r.delta)), color: r.delta >= 0 ? "linear-gradient(90deg,var(--violet),var(--cyan))" : "var(--danger)" }))));
}
function twinScenariosHTML() {
  const list = twinCompare(DB.data.scenarios || [], null, twinExt());
  const money = (v) => fmtMoney(v, true);
  const be = (m) => m ? L("شهر " + m, "Month " + m) : "—";
  const pct = (x) => (Math.round(x * 1000) / 10) + "%";
  const rows = list.map((r) => "<tr><td><b>" + esc(r.name) + "</b></td>" +
    '<td class="small muted">' + esc(L("سعر ", "Price ") + pct(r.inputs.price) + " · " + L("حجم ", "Volume ") + pct(r.inputs.growth) + " · " + L("مصروفات ", "Expenses ") + pct(r.inputs.expense) + " · " + L("تحصيل ", "Collect ") + pct(r.inputs.collect) + " · " + r.inputs.months + L(" شهر", " mo")) + "</td>" +
    '<td class="num">' + esc(money(r.total)) + "</td>" +
    '<td class="num">' + esc((r.delta >= 0 ? "+" : "") + money(r.delta)) + "</td>" +
    "<td>" + esc(be(r.breakEven)) + "</td>" +
    '<td><button class="btn btn-ghost btn-sm" data-act="twin-load" data-id="' + esc(r.id) + '">' + esc(L("حمّل", "Load")) + '</button> <button class="btn btn-ghost btn-sm" data-act="twin-del" data-id="' + esc(r.id) + '">' + icon("trash", 14) + "</button></td></tr>").join("");
  return card(L("السيناريوهات المحفوظة", "Saved scenarios"), L("احفظ إعدادات العوامل بإسم وقارنها جنب بعض. بتتحسب من بياناتك الحالية كل مرة.", "Save a set of levers under a name and compare them side by side. Each is recomputed from your current data."),
    '<div class="row" style="gap:10px;margin-bottom:14px;flex-wrap:wrap"><input id="scn_name" class="input" style="max-width:260px" placeholder="' + esc(L("اسم السيناريو", "Scenario name")) + '"><button class="btn btn-primary btn-sm" data-act="twin-save">' + esc(L("احفظ السيناريو الحالي", "Save current scenario")) + "</button></div>" +
    (list.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(L("الاسم", "Name")) + "</th><th>" + esc(L("العوامل", "Levers")) + "</th><th>" + esc(L("صافي التدفق", "Net cash flow")) + "</th><th>" + esc(L("الفرق عن الأساس", "Vs baseline")) + "</th><th>" + esc(L("التعادل", "Break-even")) + "</th><th></th></tr></thead><tbody>" + rows + "</tbody></table></div>"
      : '<p class="small muted">' + esc(L("مفيش سيناريوهات محفوظة لسه", "No saved scenarios yet")) + "</p>"));
}
document.addEventListener("click", (e) => {
  const el = e.target.closest ? e.target.closest("[data-act^='twin-']") : null; if (!el) return;
  const act = el.dataset.act; DB.data.scenarios = DB.data.scenarios || [];
  if (act === "twin-save") {
    const nm = ((document.getElementById("scn_name") || {}).value || "").trim() || (L("سيناريو ", "Scenario ") + (DB.data.scenarios.length + 1));
    DB.data.scenarios.push({ id: uid("scn"), name: nm, inputs: twinInputs(), company_id: DB.data.company && DB.data.company.id, createdAt: new Date().toISOString() });
    DB.save(); renderPage();
  } else if (act === "twin-del") {
    DB.data.scenarios = DB.data.scenarios.filter((s) => s.id !== el.dataset.id); DB.save(); renderPage();
  } else if (act === "twin-load") {
    const sc = DB.data.scenarios.filter((s) => s.id === el.dataset.id)[0]; if (!sc) return;
    const set = (id, v) => { const f = document.getElementById(id); if (f) f.value = v; };
    set("twin_price", +(sc.inputs.price * 100).toFixed(2)); set("twin_growth", +(sc.inputs.growth * 100).toFixed(2));
    set("twin_expense", +(sc.inputs.expense * 100).toFixed(2)); set("twin_collect", +(sc.inputs.collect * 100).toFixed(2)); set("twin_months", sc.inputs.months);
    const ni = sc.inputs;
    set("twin_hires", ni.hires || 0); set("twin_hirecost", ni.hireCost || 0); set("twin_branch_cost", ni.branchCost || 0); set("twin_branch_rev", ni.branchRevenue || 0);
    set("twin_supplier", +((ni.supplier || 0) * 100).toFixed(2)); set("twin_dis_month", ni.disMonth || 0); set("twin_dis_loss", +((ni.disLoss || 0) * 100).toFixed(2)); set("twin_dis_spike", +((ni.disSpike || 0) * 100).toFixed(2));
    const o = document.getElementById("twinOut"); if (o) o.innerHTML = twinOutHTML(twinInputs());
  }
});
