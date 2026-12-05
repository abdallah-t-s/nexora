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
