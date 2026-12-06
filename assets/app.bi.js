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

/* ---- app26.js ---- */
function viewBI() {
  const b = biData(); const money = (v) => fmtMoney(v, true);
  const segRows = Object.keys(b.segments).sort((x, y) => b.segments[y] - b.segments[x]).map((k) => ({ label: t("crm.seg." + k) !== "crm.seg." + k ? t("crm.seg." + k) : k, value: b.segments[k], display: money(b.segments[k]) }));
  const catRows = Object.keys(b.expenseByCategory).sort((x, y) => b.expenseByCategory[y] - b.expenseByCategory[x]).map((k) => ({ label: EXP_CATS[k] ? L(EXP_CATS[k].ar, EXP_CATS[k].en) : k, value: b.expenseByCategory[k], display: money(b.expenseByCategory[k]) }));
  const ageRows = b.aging.map((a, i) => ({ label: L(a.ar, a.en) + " (" + a.count + ")", value: a.amount, display: money(a.amount), color: i === 0 ? "var(--cyan)" : i < 3 ? "#F5B445" : "#F0616D" }));
  const stageRows = b.stages.map((s) => ({ label: t("crm.stage." + s.stage) + " (" + s.count + ")", value: s.value, display: money(s.value) }));
  const abcCount = { A: 0, B: 0, C: 0 }; b.abc.forEach((i) => abcCount[i.cls]++);
  return '<div class="page-head"><div><h1>' + esc(L("لوحات التحليل (BI)", "BI dashboards")) + '</h1><p class="sub">' + esc(L("كل رسم محسوب من سجلاتك وقت فتح الصفحة.", "Every chart is computed from your records when the page opens.")) + "</p></div></div>" +
    '<div class="grid g4">' +
      kpi(L("نسبة التحصيل", "Collection rate"), Math.round(b.collectionRate * 100) + "%", L("المسدّد من إجمالي الفواتير", "paid share of all invoices")) +
      kpi(L("أصناف A", "Class A items"), String(abcCount.A), L("80% من قيمة المخزون", "80% of stock value")) +
      kpi(L("فرص مفتوحة", "Open leads"), String(b.stages.filter((s) => s.stage !== "won" && s.stage !== "lost").reduce((a, s) => a + s.count, 0)), "") +
      kpi(L("متأخرات +60 يوم", "Over 60 days late"), money(b.aging[3].amount + b.aging[4].amount), "") +
    "</div>" +
    '<div class="grid g2" style="margin-top:16px">' +
      card(L("الإيراد المحصّل حسب شريحة العميل", "Collected revenue by customer segment"), "", hbarList(segRows)) +
      card(L("المصروفات حسب البند", "Expenses by category"), "", hbarList(catRows)) +
      card(L("أعمار الفواتير غير المسدّدة", "Aging of unpaid invoices"), L("المبلغ حسب أيام التأخر", "Amount by days late"), hbarList(ageRows)) +
      card(L("قمع المبيعات بالقيمة", "Sales funnel by value"), "", hbarList(stageRows)) +
    "</div>" +
    '<div style="margin-top:16px">' + card(L("تصنيف المخزون ABC", "Inventory ABC classification"), L("مرتّب بقيمة المخزون (الكمية × التكلفة)", "Ranked by stock value (quantity × cost)"),
      dataTable([
        { label: t("inv.f.name") !== "inv.f.name" ? t("inv.f.name") : L("الصنف", "Item"), render: (r) => esc(r.name) },
        { label: L("القيمة", "Value"), align: "end", render: (r) => '<span class="num">' + fmtMoney(r.value) + "</span>" },
        { label: L("التراكمي", "Cumulative"), align: "end", render: (r) => '<span class="num">' + Math.round(r.cum * 100) + "%</span>" },
        { label: L("الفئة", "Class"), render: (r) => badge(r.cls, r.cls === "A" ? "b-violet" : r.cls === "B" ? "b-cyan" : "b-muted") }
      ], b.abc, { empty: t("common.no_data"), icon: "box" })) + "</div>";
}
