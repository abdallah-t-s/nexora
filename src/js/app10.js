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
  return { price: g("twin_price", 0) / 100, growth: g("twin_growth", 0) / 100, expense: g("twin_expense", 0) / 100, collect: twinCollect(rate) / 100, months: g("twin_months", 6),
    hires: g("twin_hires", 0), hireCost: g("twin_hirecost", 0), branchCost: g("twin_branch_cost", 0), branchRevenue: g("twin_branch_rev", 0),
    supplier: g("twin_supplier", 0) / 100, disMonth: g("twin_dis_month", 0), disLoss: g("twin_dis_loss", 0) / 100, disSpike: g("twin_dis_spike", 0) / 100 };
}
/* The structure levers, plus the two things the model learns from the user's own
   months instead of assuming: how much each cost moves with revenue, and how the
   calendar months differ. */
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
