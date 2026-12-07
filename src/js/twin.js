/* ============================================================================
   NEXORA analytics and digital twin (browser version).
   Pure calculations over the local data. Nothing here touches the DOM.
   - biData():     the numbers behind the BI screen (segments, aging, funnel, ABC).
   - twinBaseline / twinRun: a what-if cash model of the business.
   The twin is a simple monthly model with its assumptions shown on screen. It is
   not a forecast of the market and it knows nothing that is not in the data.
   ========================================================================== */
/* This file ships inside two lazy bundles (the twin screen and the BI screen that
   reads biData), so its top-level bindings use var: a second script may re-declare
   them without a SyntaxError, and the two copies are identical. */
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

/* Baseline: the last three months, averaged. */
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

/* Run the model. p = { price, growth, expense, collect, months } with price, growth
   and expense as fractions (0.1 = +10%), collect as the share of the open receivable
   collected over the next 3 months. The baseline is the same model with every lever
   at zero and collect at the historical collection rate. */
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
