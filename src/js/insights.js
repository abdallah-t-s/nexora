/* ============================================================================
   NEXORA local insights engine.
   Not an AI model. Every sentence it produces comes from a template filled with a
   number computed from the user's own data (regression, z-scores, ratios,
   aging buckets, stock cover, the OR forecast). The evidence object next to each
   insight holds the numbers, so a claim can always be traced and tested.
   A real language model needs an API key and a server: see API.aiChat in api.js.
   ========================================================================== */
const Stats = {
  mean(a) { return a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0; },
  std(a) { const m = Stats.mean(a); return a.length ? Math.sqrt(a.reduce((s, x) => s + (x - m) * (x - m), 0) / a.length) : 0; },
  /* least-squares slope per step, and the slope as a share of the mean */
  slope(a) {
    const n = a.length; if (n < 2) return { slope: 0, rel: 0 };
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) { sx += i; sy += a[i]; sxx += i * i; sxy += i * a[i]; }
    const den = n * sxx - sx * sx; const b = den ? (n * sxy - sx * sy) / den : 0; const m = sy / n;
    return { slope: b, rel: m ? b / m : 0 };
  },
  z(a) { const m = Stats.mean(a); const s = Stats.std(a); return a.map((x) => (s ? (x - m) / s : 0)); },
  sum(a, f) { return a.reduce((s, x) => s + Number(f ? f(x) : x) || 0, 0); }
};

const INSIGHT_ORDER = { high: 0, med: 1, low: 2, info: 3 };

function computeInsights() {
  const d = DB.data; const today = todayISO(); const out = [];
  const add = (id, severity, ar, en, evidence, href) => out.push({ id, severity, ar, en, evidence, href: href || "" });
  const pct = (x) => Math.round(x * 100);
  const money = (v) => fmtMoney(v, true);
  const ms = moneySeries(6);
  const monthNames = ms.months.map((m) => m.label);

  /* 1. revenue trend */
  if (Stats.sum(ms.rev) > 0) {
    const tr = Stats.slope(ms.rev); const dir = tr.rel > 0.03 ? "up" : tr.rel < -0.03 ? "down" : "flat";
    add("rev_trend", dir === "down" ? "med" : "info",
      dir === "up" ? "الإيرادات المحصّلة بتزيد بمتوسط " + pct(Math.abs(tr.rel)) + "% شهريًا خلال آخر 6 شهور."
        : dir === "down" ? "الإيرادات المحصّلة بتقل بمتوسط " + pct(Math.abs(tr.rel)) + "% شهريًا خلال آخر 6 شهور."
          : "الإيرادات المحصّلة مستقرة تقريبًا خلال آخر 6 شهور.",
      dir === "up" ? "Collected revenue is growing about " + pct(Math.abs(tr.rel)) + "% per month over the last 6 months."
        : dir === "down" ? "Collected revenue is falling about " + pct(Math.abs(tr.rel)) + "% per month over the last 6 months."
          : "Collected revenue is roughly flat over the last 6 months.",
      { slopePerMonth: tr.slope, relative: tr.rel, series: ms.rev }, "#/finance");
  }

  /* 2. margin */
  const rev6 = Stats.sum(ms.rev); const exp6 = Stats.sum(ms.exp);
  if (rev6 > 0) {
    const margin = (rev6 - exp6) / rev6;
    add("margin", margin < 0 ? "high" : margin < 0.1 ? "med" : "info",
      "هامش الربح خلال 6 شهور " + pct(margin) + "% (إيرادات " + money(rev6) + " ومصروفات " + money(exp6) + ").",
      "Profit margin over 6 months is " + pct(margin) + "% (revenue " + money(rev6) + ", expenses " + money(exp6) + ").",
      { revenue: rev6, expenses: exp6, margin }, "#/finance");
  }

  /* 3. expense anomaly by month */
  if (ms.exp.length >= 4 && Stats.std(ms.exp) > 0) {
    const zs = Stats.z(ms.exp); let k = 0; zs.forEach((z, i) => { if (z > zs[k]) k = i; });
    if (zs[k] >= 1.5) {
      add("exp_anomaly", "med",
        "مصروفات شهر " + monthNames[k] + " (" + money(ms.exp[k]) + ") " + "أعلى" + " من المعتاد بشكل ملحوظ (انحراف " + zs[k].toFixed(1) + " عن المتوسط).",
        "Expenses in " + monthNames[k] + " (" + money(ms.exp[k]) + ") are unusually " + "high" + " (z = " + zs[k].toFixed(1) + ").",
        { month: ms.months[k].key, value: ms.exp[k], z: zs[k], mean: Stats.mean(ms.exp) }, "#/finance/expenses");
    }
  }

  /* 4. expense concentration */
  const byCat = {}; d.expenses.forEach((e) => { byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount || 0); });
  const cats = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a]); const totalExp = Stats.sum(cats, (c) => byCat[c]);
  if (cats.length && totalExp > 0 && byCat[cats[0]] / totalExp >= 0.4) {
    const sh = byCat[cats[0]] / totalExp;
    const cn = (typeof EXP_CATS !== "undefined" && EXP_CATS[cats[0]]) || { ar: cats[0], en: cats[0] };
    add("exp_concentration", "low",
      "بند \"" + cn.ar + "\" بيمثل " + pct(sh) + "% من إجمالي المصروفات.",
      "The \"" + cn.en + "\" category is " + pct(sh) + "% of all expenses.", { category: cats[0], share: sh }, "#/finance/expenses");
  }

  /* 5. receivables aging */
  const open = d.invoices.filter((i) => i.status !== "paid");
  const late = open.filter((i) => i.due && i.due < today);
  if (open.length) {
    const openSum = Stats.sum(open, (i) => i.amount); const lateSum = Stats.sum(late, (i) => i.amount);
    const days = (i) => Math.round((new Date(today) - new Date(i.due)) / 86400000);
    const oldest = late.reduce((m, i) => Math.max(m, days(i)), 0);
    if (late.length) add("aging", lateSum / openSum > 0.4 ? "high" : "med",
      late.length + " فاتورة متأخرة بإجمالي " + money(lateSum) + " (" + pct(lateSum / openSum) + "% من المستحق)، وأقدمها متأخرة " + oldest + " يوم.",
      late.length + " invoices are overdue, " + money(lateSum) + " in total (" + pct(lateSum / openSum) + "% of what is owed). The oldest is " + oldest + " days late.",
      { overdueCount: late.length, overdue: lateSum, outstanding: openSum, oldestDays: oldest }, "#/finance/invoices");
  }

  /* 6. customer concentration */
  const billed = {}; d.invoices.forEach((i) => { billed[i.customer] = (billed[i.customer] || 0) + Number(i.amount || 0); });
  const names = Object.keys(billed).sort((a, b) => billed[b] - billed[a]); const totalB = Stats.sum(names, (n) => billed[n]);
  if (names.length > 1 && totalB > 0 && billed[names[0]] / totalB >= 0.25) {
    const sh = billed[names[0]] / totalB;
    add("cust_concentration", sh >= 0.4 ? "med" : "low",
      "عميل واحد (" + names[0] + ") بيمثل " + pct(sh) + "% من إجمالي الفواتير. الاعتماد على عميل واحد بيرفع المخاطر.",
      "One customer (" + dn(names[0]) + ") accounts for " + pct(sh) + "% of all invoiced amounts. Depending on one customer raises risk.",
      { customer: names[0], share: sh, amount: billed[names[0]] }, "#/crm/customers");
  }

  /* 7. project budget burn vs progress */
  d.projects.filter((p) => p.status !== "done" && Number(p.budget) > 0).forEach((p) => {
    const burn = Number(p.spent || 0) / Number(p.budget); const prog = projectProgress(p).pct / 100;
    if (burn - prog > 0.25 && burn > 0.4) add("burn_" + p.id, burn > 0.9 ? "high" : "med",
      "مشروع \"" + pick(p, "name") + "\" صرف " + pct(burn) + "% من ميزانيته لكن المهام المكتملة " + pct(prog) + "% فقط.",
      "Project \"" + pick(p, "name") + "\" has spent " + pct(burn) + "% of its budget but only " + pct(prog) + "% of its tasks are done.",
      { project: p.id, burn, progress: prog }, "#/projects/" + p.id);
  });

  /* 8. stock cover against lead time */
  d.inventory.forEach((i) => {
    const daily = Number(i.demand || 0) / 365; if (!daily) return;
    const cover = Number(i.qty) / daily; const lead = Number(i.lead || 0);
    if (lead && cover < lead) add("cover_" + i.id, "high",
      "مخزون \"" + pick(i, "name") + "\" يكفي " + Math.round(cover) + " يوم بس، وزمن التوريد " + lead + " يوم. فيه خطر نفاد قبل وصول الطلب.",
      "Stock of \"" + pick(i, "name") + "\" covers only " + Math.round(cover) + " days against a " + lead + "-day lead time. It can run out before a new order arrives.",
      { item: i.id, coverDays: cover, leadDays: lead }, "#/inventory");
  });

  /* 9. forecast from the OR engine */
  if (typeof OR !== "undefined" && ms.rev.length >= 4 && Stats.sum(ms.rev) > 0) {
    const f = OR.forecast(ms.rev.slice(), 3);
    if (f && f.status === "ok") {
      const next = f.forecast[0];
      add("forecast", "info",
        "التوقع للشهر الجاي: إيراد محصّل حوالي " + money(Math.max(0, next)) + " (خطأ متوسط في النموذج على البيانات السابقة " + Math.round(f.mape) + "%).",
        "Next month forecast: collected revenue of about " + money(Math.max(0, next)) + " (the model's average error on past data is " + Math.round(f.mape) + "%).",
        { next: next, all: f.forecast, mape: f.mape }, "#/or");
    }
  }

  out.sort((a, b) => INSIGHT_ORDER[a.severity] - INSIGHT_ORDER[b.severity]);
  return out;
}

/* ---------------------- natural-language query -> local query ---------------------- */
function normQ(s) {
  return String(s || "").toLowerCase().replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[؟?!.,،]/g, " ").replace(/\s+/g, " ").trim();
}
const QUERY_INTENTS = [
  { id: "overdue_invoices", kw: ["فواتير متاخره", "فاتوره متاخره", "متاخرات", "overdue invoice", "late invoice", "unpaid"], href: "#/finance/invoices" },
  { id: "revenue", kw: ["ايراد", "مبيعات", "دخل", "revenue", "sales", "income"], href: "#/finance" },
  { id: "expenses", kw: ["مصروف", "مصاريف", "تكاليف", "expense", "spending", "cost"], href: "#/finance/expenses" },
  { id: "profit", kw: ["ربح", "صافي", "هامش", "profit", "margin", "net"], href: "#/finance" },
  { id: "top_customers", kw: ["افضل عملاء", "اكبر عملاء", "اهم عملاء", "top customer", "best customer", "biggest customer"], href: "#/crm/customers" },
  { id: "low_stock", kw: ["مخزون", "نفاد", "اعاده الطلب", "stock", "inventory", "reorder"], href: "#/inventory" },
  { id: "risky_projects", kw: ["مشروع", "مشاريع", "مشروعات", "project"], href: "#/projects" },
  { id: "overdue_tasks", kw: ["مهام متاخره", "مهمه متاخره", "مهام", "task"], href: "#/tasks" },
  { id: "pipeline", kw: ["فرص", "ليدز", "خط المبيعات", "pipeline", "lead", "deal"], href: "#/crm/leads" },
  { id: "payroll", kw: ["رواتب", "موظف", "payroll", "salary", "employee", "headcount"], href: "#/hr" },
  { id: "forecast", kw: ["توقع", "الشهر الجاي", "الشهر القادم", "forecast", "predict", "next month"], href: "#/or" }
];
function answerQuery(text) {
  /* the assistant bundle adds three intents the core does not carry: the company's
     documents, notes written before, and the report builder */
  if (typeof AIX !== "undefined" && AIX.extra) { const x = AIX.extra(text, typeof DB !== "undefined" ? DB.data : null); if (x) return x; }
  const q = normQ(text); if (!q) return null;
  let best = null, bestScore = 0;
  QUERY_INTENTS.forEach((it) => {
    let sc = 0; it.kw.forEach((k) => { const words = normQ(k).split(" "); if (words.every((w) => q.indexOf(w) > -1)) sc += k.length; });
    if (sc > bestScore) { bestScore = sc; best = it; }
  });
  if (!best) return { intent: "unknown", title: L("مفهمتش السؤال", "I could not map that question"), rows: [], href: "" };
  const d = DB.data; const today = todayISO(); const rows = []; let title = ""; const money = (v) => fmtMoney(v);
  const ms = moneySeries(6);
  switch (best.id) {
    case "overdue_invoices": {
      const late = d.invoices.filter((i) => i.status !== "paid" && i.due && i.due < today);
      title = L("الفواتير المتأخرة", "Overdue invoices");
      rows.push([L("العدد", "Count"), String(late.length)], [L("الإجمالي", "Total"), money(Stats.sum(late, (i) => i.amount))]);
      late.slice(0, 5).forEach((i) => rows.push([i.number + " · " + i.customer, money(i.amount)])); break; }
    case "revenue":
      title = L("الإيرادات المحصّلة (آخر 6 شهور)", "Collected revenue (last 6 months)");
      rows.push([L("الإجمالي", "Total"), money(Stats.sum(ms.rev))]);
      ms.months.forEach((m, i) => rows.push([m.label, money(ms.rev[i])])); break;
    case "expenses":
      title = L("المصروفات (آخر 6 شهور)", "Expenses (last 6 months)");
      rows.push([L("الإجمالي", "Total"), money(Stats.sum(ms.exp))]);
      ms.months.forEach((m, i) => rows.push([m.label, money(ms.exp[i])])); break;
    case "profit": {
      const r = Stats.sum(ms.rev), e = Stats.sum(ms.exp);
      title = L("الربح (آخر 6 شهور)", "Profit (last 6 months)");
      rows.push([L("الإيرادات", "Revenue"), money(r)], [L("المصروفات", "Expenses"), money(e)], [L("الصافي", "Net"), money(r - e)], [L("الهامش", "Margin"), r ? Math.round(((r - e) / r) * 100) + "%" : "—"]); break; }
    case "top_customers": {
      const b = {}; d.invoices.forEach((i) => { b[i.customer] = (b[i.customer] || 0) + Number(i.amount || 0); });
      title = L("أكبر العملاء حسب الفواتير", "Top customers by invoiced amount");
      Object.keys(b).sort((x, y) => b[y] - b[x]).slice(0, 5).forEach((n) => rows.push([n, money(b[n])])); break; }
    case "low_stock": {
      const low = d.inventory.filter((i) => Number(i.qty) <= Number(i.reorder));
      title = L("أصناف عند أو تحت حد إعادة الطلب", "Items at or below reorder point");
      rows.push([L("العدد", "Count"), String(low.length)]);
      low.forEach((i) => rows.push([pick(i, "name"), i.qty + " / " + i.reorder])); break; }
    case "risky_projects": {
      const r = d.projects.filter((p) => p.status === "at_risk");
      title = L("المشروعات المعرضة للخطر", "Projects at risk");
      rows.push([L("العدد", "Count"), String(r.length) + " / " + d.projects.length]);
      r.forEach((p) => rows.push([pick(p, "name"), projectProgress(p).pct + "%"])); break; }
    case "overdue_tasks": {
      const st = taskStats(); title = L("المهام", "Tasks");
      rows.push([L("مفتوحة", "Open"), String(st.open)], [L("متأخرة", "Overdue"), String(st.overdue)]);
      st.overdueList.slice(0, 5).forEach((x) => rows.push([x.title, fmtDate(x.due)])); break; }
    case "pipeline": {
      const bt = businessTotals(); title = L("خط المبيعات", "Sales pipeline");
      rows.push([L("فرص مفتوحة", "Open leads"), String(bt.openLeads)], [L("القيمة الكلية", "Total value"), money(bt.pipeline)], [L("القيمة المرجّحة بالاحتمال", "Probability-weighted"), money(bt.weighted)]); break; }
    case "payroll": {
      const act = d.employees.filter((e) => e.status === "active"); title = L("الموارد البشرية", "People");
      rows.push([L("موظفين نشطين", "Active employees"), String(act.length)], [L("الرواتب الشهرية", "Monthly payroll"), money(Stats.sum(act, (e) => e.salary))]); break; }
    case "forecast": {
      const f = typeof OR !== "undefined" ? OR.forecast(ms.rev.slice(), 3) : null;
      title = L("توقع الإيرادات", "Revenue forecast");
      if (f && f.status === "ok") { f.forecast.forEach((v, i) => rows.push([L("بعد " + (i + 1) + " شهر", "In " + (i + 1) + " month(s)"), money(Math.max(0, v))])); rows.push([L("متوسط الخطأ على الماضي", "Average past error"), Math.round(f.mape) + "%"]); }
      else rows.push([L("البيانات قليلة", "Not enough data"), "—"]); break; }
  }
  return { intent: best.id, title: title, rows: rows, href: best.href };
}
