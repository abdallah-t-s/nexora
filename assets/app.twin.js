/* ---- twinx.js ---- */
/* ==========================================================================
   NEXORA digital twin extras: which lever matters most, and saved scenarios
   compared side by side. Pure functions over twinRun (twin.js): no DOM, no
   storage, so they run in a test and could run behind an API unchanged.
   ========================================================================== */
const TWIN_SHOCKS = [
  { k: "price", step: 0.1, id: "price" },
  { k: "growth", step: 0.05, id: "growth" },
  { k: "expense", step: 0.1, id: "expense" },
  { k: "collect", step: 0.2, id: "collect" }
];

function twinClean(p, base) {
  const b = base || twinBaseline();
  return {
    price: Number(p && p.price) || 0, growth: Number(p && p.growth) || 0, expense: Number(p && p.expense) || 0,
    collect: p && p.collect != null && !isNaN(Number(p.collect)) ? Number(p.collect) : b.collectionRate,
    months: Math.max(1, Math.min(24, Math.round(p && p.months != null ? Number(p.months) : 6) || 6))
  };
}

/* Effect on the scenario's net cash flow of nudging each lever on its own by a
   fixed step (price +10%, volume growth +5 points a month, expenses +10%,
   collection +20 points, capped at 100%). Sorted by size of effect. */
function twinSensitivity(p, base) {
  const b = base || twinBaseline(); const c = twinClean(p, b);
  const now = twinRun(c, b).scenario.total;
  return TWIN_SHOCKS.map(function (s) {
    const q = Object.assign({}, c);
    q[s.k] = s.k === "collect" ? Math.min(1, c.collect + s.step) : c[s.k] + s.step;
    const moved = s.k === "collect" ? q.collect - c.collect : s.step;
    return { lever: s.id, step: moved, delta: twinRun(q, b).scenario.total - now };
  }).sort(function (x, y) { return Math.abs(y.delta) - Math.abs(x.delta); });
}

function twinCompare(scenarios, base) {
  const b = base || twinBaseline();
  return (scenarios || []).map(function (sc) {
    const c = twinClean(sc.inputs, b); const r = twinRun(c, b);
    return { id: sc.id, name: sc.name, inputs: c, total: r.scenario.total, delta: r.delta, breakEven: r.breakEven, baselineBreakEven: r.baselineBreakEven };
  });
}

/* ---- app10.js ---- */
/* ==========================================================================
   NEXORA digital twin screen (own bundle, assets/app.twin.js): the lever model
   that used to live in the core, plus a lever-impact table and saved scenarios
   compared side by side. Maths: twin.js and twinx.js.
   ========================================================================== */
/* The collection field shows the historical rate rounded to one decimal. While the
   user has not changed it, the exact rate is used, so "no change" really is the baseline. */
function twinCollect(rate) {
  const exact = twinBaseline().collectionRate * 100;
  const el = document.getElementById("twin_collect"); if (!el) return exact;
  const v = Number(el.value); if (isNaN(v)) return exact;
  return v === rate ? exact : v;
}
function twinInputs() {
  const g = (id, def) => { const el = document.getElementById(id); const v = el ? Number(el.value) : def; return isNaN(v) ? def : v; };
  const rate = Number((twinBaseline().collectionRate * 100).toFixed(1));
  return { price: g("twin_price", 0) / 100, growth: g("twin_growth", 0) / 100, expense: g("twin_expense", 0) / 100, collect: twinCollect(rate) / 100, months: g("twin_months", 6) };
}
function twinOutHTML(p) {
  const r = twinRun(p); const lab = []; for (let i = 1; i <= r.months; i++) lab.push(L("ش" + i, "M" + i));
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
    '<div style="margin-top:16px">' + twinSens(twinClean(p)) + "</div>";
}
function viewTwin() {
  const b = twinBaseline(); const money = (v) => fmtMoney(v, true);
  const field = (id, label, val, step) => '<label class="stack" style="gap:6px"><span class="label">' + esc(label) + '</span><input id="' + id + '" class="input" type="number" step="' + (step || 1) + '" value="' + val + '"></label>';
  return '<div class="page-head"><div><h1>' + esc(L("التوأم الرقمي للأعمال", "Business digital twin")) + '</h1><p class="sub">' + esc(L("نموذج شهري بسيط لتدفقك النقدي. غيّر العوامل وشوف الأثر محسوبًا.", "A simple monthly model of your cash flow. Change the levers and read the computed effect.")) + "</p></div></div>" +
    card(L("العوامل", "Levers"), L("القيم بالنسبة المئوية. صفر معناها من غير تغيير.", "Values in percent. Zero means no change."),
      '<div class="grid g4" style="gap:14px">' +
        field("twin_price", L("تغيير السعر %", "Price change %"), 0) + field("twin_growth", L("نمو الحجم شهريًا %", "Volume growth per month %"), 0) +
        field("twin_expense", L("تغيير المصروفات %", "Expense change %"), 0) + field("twin_collect", L("نسبة تحصيل المستحقات خلال 3 شهور %", "Share of open receivables collected in 3 months %"), Number((b.collectionRate * 100).toFixed(1)), 0.1) +
      "</div>" + '<div style="margin-top:12px;max-width:220px">' + field("twin_months", L("عدد الشهور", "Months"), 6) + "</div>") +
    '<div id="twinOut" style="margin-top:16px">' + twinOutHTML(twinInputs()) + "</div>" +
    '<div style="margin-top:16px">' + twinScenariosHTML() + "</div>" +
    '<div style="margin-top:16px">' + card(L("الافتراضات", "Assumptions"), "", '<div class="stack" style="gap:8px;font-size:12.5px;color:var(--text-soft)">' +
      [L("الأساس: متوسط آخر 3 شهور. إيراد محصّل " + money(b.revenue) + " ومصروفات " + money(b.expenses) + " شهريًا.", "Baseline: average of the last 3 months. Collected revenue " + money(b.revenue) + " and expenses " + money(b.expenses) + " per month."),
       L("المصروفات المتغيرة (أجهزة وخدمات وسفر) = " + Math.round(b.variableShare * 100) + "% من المصروفات وتتحرك مع الحجم، والباقي ثابت. ده افتراض مني مش من بياناتك.", "Variable costs (hardware, services, travel) are " + Math.round(b.variableShare * 100) + "% of expenses and move with volume, the rest is fixed. That grouping is an assumption, not in your data."),
       L("المستحقات المفتوحة " + money(b.outstanding) + " بتتحصّل بالتساوي على 3 شهور بالنسبة اللي تحددها. الأساس بيستخدم نسبة تحصيلك التاريخية (" + Math.round(b.collectionRate * 100) + "%).", "Open receivables of " + money(b.outstanding) + " are collected evenly over 3 months at the share you set. The baseline uses your historical collection rate (" + Math.round(b.collectionRate * 100) + "%)."),
       L("مفيش موسمية ولا سوق ولا ضرائب. ده نموذج لقرار مبدئي مش توقع.", "No seasonality, market or tax. It supports a first decision and is not a forecast.")
      ].map((x) => '<div class="row" style="gap:9px;align-items:flex-start"><span style="color:var(--cyan)">' + icon("chevronLeft", 14) + "</span><span>" + esc(x) + "</span></div>").join("") + "</div>") + "</div>";
}


function twinSens(p) {
  const rows = twinSensitivity(p);
  const money = (v) => fmtMoney(v, true);
  const name = { price: L("السعر +10%", "Price +10%"), growth: L("نمو الحجم +5 نقط شهريًا", "Volume growth +5 points a month"), expense: L("المصروفات +10%", "Expenses +10%"), collect: L("التحصيل +20 نقطة", "Collection +20 points") };
  const max = Math.max.apply(null, rows.map((r) => Math.abs(r.delta)).concat([1]));
  return card(L("أي عامل أهم؟", "Which lever matters most?"), L("أثر تحريك كل عامل لوحده على صافي التدفق، من الإعدادات الحالية.", "The effect of nudging each lever on its own on net cash flow, from the current settings."),
    hbarList(rows.map((r) => ({ label: name[r.lever], value: Math.abs(r.delta) || 0.0001, display: (r.delta >= 0 ? "+" : "-") + money(Math.abs(r.delta)), color: r.delta >= 0 ? "linear-gradient(90deg,var(--violet),var(--cyan))" : "var(--danger)" }))));
}
function twinScenariosHTML() {
  const list = twinCompare(DB.data.scenarios || []);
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
    const o = document.getElementById("twinOut"); if (o) o.innerHTML = twinOutHTML(twinInputs());
  }
});
