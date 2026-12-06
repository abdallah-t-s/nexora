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


/* --------------------- seasonality from the user's own months --------------
   Each calendar month's average revenue over the history the user has, divided
   by the overall average. With fewer than twelve months that have revenue there
   is nothing to learn from, so the indices are flat and the screen says so. */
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

/* --------------------- how much of each cost moves with revenue -----------
   For every expense category the slope of that category's monthly spend against
   monthly collected revenue, clipped to 0..1: 0 means the cost did not move
   with revenue at all (fixed), 1 means it moved one for one (variable). It is
   estimated from the user's own months, not from a fixed list of categories. */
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

/* The model with the structure levers on top of the four in twin.js: hiring,
   a branch, a supplier change, and a one-month disruption. With every structure
   lever at zero and no seasonality it gives exactly twinRun's numbers, which is
   what the tests check. */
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

/* Effect on the scenario's net cash flow of nudging each lever on its own by a
   fixed step (price +10%, volume growth +5 points a month, expenses +10%,
   collection +20 points, capped at 100%). Sorted by size of effect. */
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
