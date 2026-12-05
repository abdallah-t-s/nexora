#!/usr/bin/env node
/* ============================================================================
   NEXORA unit tests — run with:  node tests/run.js
   ----------------------------------------------------------------------------
   Two layers of testing in this repo:
     1. this file: pure logic, no DOM. The OR engine and the finance/domain
        calculations, each checked against an independently computed answer
        (brute force over all assignments, closed-form formulas, hand totals).
     2. dist/tests.html: the UI harness. Drives the real pages in an iframe and
        exercises each module's CRUD through the interface.
   Neither file is deployed.
   ========================================================================== */
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const OR = require(path.join(root, "src/js/or.js"));

let pass = 0, fail = 0;
const failures = [];
const byModule = {};
function ok(name, cond, extra) {
  const m = name.split(":")[0]; byModule[m] = byModule[m] || { pass: 0, fail: 0 }; byModule[m][cond ? "pass" : "fail"]++;
  if (cond) { pass++; console.log("PASS · " + name); }
  else { fail++; failures.push(name); console.log("FAIL · " + name + (extra === undefined ? "" : " · " + extra)); }
}
const close = (a, b, tol) => Math.abs(Number(a) - Number(b)) <= (tol === undefined ? 1e-6 : tol);

/* ------------------------------- OR engine -------------------------------- */
console.log("\n-- Operations Research engine");

/* LP: max 3x + 5y  s.t.  x<=4, y<=6, 3x+2y<=18  → optimum 36 at (2,6) */
{
  const r = OR.simplex([3, 5], [[1, 0], [0, 1], [3, 2]], [4, 6, 18], ["<=", "<=", "<="]);
  ok("LP: status optimal", r.status === "optimal", r.status);
  ok("LP: optimum value 36", close(r.z, 36, 1e-6), r.z);
  ok("LP: decision variables (2,6)", close(r.x[0], 2, 1e-6) && close(r.x[1], 6, 1e-6), JSON.stringify(r.x));
  /* shadow prices checked the way the app derives them: re-solve with one unit
     more on each right-hand side and read the change in the objective */
  const zAt = (i) => { const b = [4, 6, 18]; b[i] += 1; return OR.simplex([3, 5], [[1, 0], [0, 1], [3, 2]], b, ["<=", "<=", "<="]).z; };
  ok("LP: shadow price of the slack constraint is 0", close(zAt(0) - 36, 0, 1e-6), zAt(0) - 36);
  ok("LP: shadow price of y<=6 is 3", close(zAt(1) - 36, 3, 1e-6), zAt(1) - 36);
  ok("LP: shadow price of 3x+2y<=18 is 1", close(zAt(2) - 36, 1, 1e-6), zAt(2) - 36);
}

/* Assignment: Hungarian result must equal brute force over every permutation */
function bruteAssign(cost) {
  const n = cost.length, m = cost[0].length;
  const idx = Array.from({ length: m }, (_, i) => i);
  let best = Infinity, bestPerm = null;
  const perm = (arr, cur) => {
    if (!arr.length) {
      const total = cur.reduce((a, j, i) => a + cost[i][j], 0);
      if (total < best) { best = total; bestPerm = cur.slice(); }
      return;
    }
    arr.forEach((v, k) => perm(arr.slice(0, k).concat(arr.slice(k + 1)), cur.concat([v])));
  };
  perm(idx.slice(0, n), []);
  return { best, bestPerm };
}
{
  const cost = [[9, 2, 7], [6, 4, 3], [5, 8, 1]];
  const r = OR.hungarian(cost);
  const b = bruteAssign(cost);
  const total = r.assign.reduce((a, j, i) => a + cost[i][j], 0);
  ok("Assignment: cost equals brute force optimum", close(total, b.best), total + " vs " + b.best);
  ok("Assignment: one pair per row", r.assign.length === 3, r.assign.length);
}
{
  const cost = [[4, 1, 3, 8], [2, 0, 5, 6], [3, 2, 2, 9], [7, 6, 1, 4]];
  const r = OR.hungarian(cost);
  const b = bruteAssign(cost);
  const total = r.assign.reduce((a, j, i) => a + cost[i][j], 0);
  ok("Assignment 4x4: cost equals brute force optimum", close(total, b.best), total + " vs " + b.best);
}

/* Transportation: 2 suppliers / 2 customers, cost checked by enumeration */
{
  const supply = [10, 20], demand = [15, 15], cost = [[1, 2], [3, 1]];
  const r = OR.transport(supply, demand, cost);
  let best = Infinity;
  for (let x11 = 0; x11 <= 10; x11++) {
    const x12 = 10 - x11, x21 = 15 - x11, x22 = 20 - x21;
    if (x21 < 0 || x22 < 0) continue;
    const total = x11 * 1 + x12 * 2 + x21 * 3 + x22 * 1;
    if (total < best) best = total;
  }
  ok("Transport: status optimal", r.status === "optimal", r.status);
  ok("Transport: cost equals enumeration optimum (40)", close(r.cost, best) && close(best, 40), r.cost + " vs " + best);
  ok("Transport: allocation respects supply", close(r.alloc[0].reduce((a, b) => a + b, 0), 10, 1e-6), JSON.stringify(r.alloc));
}
{
  const r = OR.transport([5], [10], [[1]]);
  ok("Transport: infeasible when supply < demand", r.status === "infeasible", r.status);
}

/* EOQ / ROP: closed form */
{
  const r = OR.eoq({ demand: 10000, orderCost: 100, holdCost: 4, lead: 5, dev: 0, service: 95 });
  ok("EOQ: q = sqrt(2DS/H) = 707.11", close(r.q, Math.sqrt((2 * 10000 * 100) / 4), 1e-6), r.q);
  ok("EOQ: reorder point = daily demand x lead time = 136.99", close(r.rop, (10000 / 365) * 5, 1e-6), r.rop);
  ok("EOQ: orders per year = D/q", close(r.orders, 10000 / r.q, 1e-6), r.orders);
}
{
  const r = OR.eoq({ demand: 1000, orderCost: 50, holdCost: 2, lead: 10, dev: 3, service: 97.5 });
  ok("EOQ: safety stock added when demand varies", r.rop > (1000 / 365) * 10, r.rop);
}

/* CPM: two chains, the longer one is critical */
{
  const acts = [
    { id: "A", dur: 3, pred: [] },
    { id: "B", dur: 4, pred: ["A"] },
    { id: "C", dur: 2, pred: ["B"] },
    { id: "D", dur: 5, pred: ["A"] }
  ];
  const r = OR.cpm(acts);
  ok("CPM: project duration 9", r.projectEnd === 9, r.projectEnd);
  ok("CPM: critical path A-B-C", r.critical.join("-") === "A-B-C", r.critical.join("-"));
  ok("CPM: D has float 1", close(r.float.D, 1, 1e-9), r.float.D);
}
{
  const r = OR.cpm([{ id: "A", dur: 1, pred: ["B"] }, { id: "B", dur: 1, pred: ["A"] }]);
  ok("CPM: cycle detected", r.status === "cycle", r.status);
}

/* Forecast: a clean linear series continues on trend */
{
  const r = OR.forecast([10, 20, 30, 40, 50, 60], 2);
  ok("Forecast: status ok", r.status === "ok", r.status);
  ok("Forecast: next value on trend (~70)", close(r.forecast[0], 70, 3), JSON.stringify(r.forecast));
  ok("Forecast: MAPE near zero on a perfect line", r.mape < 5, r.mape);
  ok("Forecast: short series refused", OR.forecast([1, 2], 1).status === "short");
}

/* Queueing: M/M/1 closed form */
{
  const r = OR.queue(6, 8);
  ok("Queue: Wq in minutes = 22.5", close(r.Wq, 22.5, 1e-6), r.Wq);
  ok("Queue: Lq = rho^2/(1-rho) = 2.25", close(r.Lq, 2.25, 1e-6), r.Lq);
  ok("Queue: unstable when lambda >= mu", OR.queue(9, 8).status === "invalid");
}

ok("Normal inverse: z(0.975) = 1.96", close(OR.normInv(0.975), 1.959964, 1e-4), OR.normInv(0.975));

/* --------------------------- finance / domain ------------------------------ */
console.log("\n-- Finance and domain calculations");

const ctx = { console, Math, Date, JSON, Number, Object, Array, String, Boolean, parseInt, parseFloat, isNaN, Infinity };
vm.createContext(ctx);

const fixture = `
var TODAY = "2026-12-05";
function todayISO() { return TODAY; }
function lastMonths(count) {
  var out = []; var y = 2026, m = 12;
  for (var i = 0; i < count; i++) { out.push({ key: y + "-" + (m < 10 ? "0" + m : m) }); m--; if (m === 0) { m = 12; y--; } }
  return out;
}
function L(ar, en) { return ar; }
function fmtMoney(v) { return String(v); }
function pick(rec, base) { return rec[base] || rec[base + "En"] || ""; }
function isAr() { return true; }
var DB = {
  data: {
    company: { id: "cmp_test", name: "T" },
    customers: [{ id: "c1", name: "A" }, { id: "c2", name: "B" }],
    leads: [
      { id: "l1", value: 1000, stage: "new", probability: 20 },
      { id: "l2", value: 500, stage: "won", probability: 100 },
      { id: "l3", value: 2000, stage: "negotiation", probability: 50 }
    ],
    projects: [{ id: "p1", name: "P1", status: "at_risk" }, { id: "p2", name: "P2", status: "active" }],
    tasks: [
      { id: "t1", status: "open", due: "2026-12-01", projectId: "p1" },
      { id: "t2", status: "open", due: "2026-12-20", projectId: "p1" },
      { id: "t3", status: "done", due: "2026-11-01", projectId: "p2" }
    ],
    invoices: [
      { id: "i1", amount: 1000, status: "paid", issue: "2026-12-01" },
      { id: "i2", amount: 500, status: "paid", issue: "2026-11-10" },
      { id: "i3", amount: 300, status: "sent", issue: "2026-12-02", due: "2026-12-20" },
      { id: "i4", amount: 200, status: "overdue", issue: "2026-11-01", due: "2026-11-15" }
    ],
    expenses: [
      { id: "e1", amount: 400, date: "2026-12-03" },
      { id: "e2", amount: 100, date: "2026-11-20" }
    ],
    employees: [{ id: "em1", salary: 1000 }],
    inventory: [
      { id: "v1", name: "Item A", qty: 10, cost: 5, reorder: 5 },
      { id: "v2", name: "Item B", qty: 2, cost: 10, reorder: 5 }
    ]
  },
  personal: {
    version: 1,
    settings: { budget: 1000 },
    tasks: [{ id: "pt1", done: false, due: "2026-12-01" }, { id: "pt2", done: true, due: "2026-12-02" }],
    goals: [{ id: "g1", current: 50, target: 100 }, { id: "g2", current: 200, target: 100 }],
    habits: [],
    expenses: [{ id: "pe1", amount: 250, date: "2026-12-04" }]
  }
};
`;
vm.runInContext(fixture, ctx);
vm.runInContext(fs.readFileSync(path.join(root, "src/js/domain.js"), "utf8"), ctx);
const call = (expr) => vm.runInContext(expr, ctx);

ok("Finance: revenue sums only paid invoices in range", close(call("businessTotals().revenue"), 1500), call("businessTotals().revenue"));
ok("Finance: expenses sum", close(call("businessTotals().expenses"), 500), call("businessTotals().expenses"));
ok("Finance: profit = revenue - expenses", close(call("businessTotals().profit"), 1000), call("businessTotals().profit"));
ok("Finance: receivable counts sent + overdue only", close(call("businessTotals().receivable"), 500), call("businessTotals().receivable"));
ok("Finance: pipeline excludes won and lost", close(call("businessTotals().pipeline"), 3000), call("businessTotals().pipeline"));
ok("Finance: weighted pipeline uses probability", close(call("businessTotals().weighted"), 1200), call("businessTotals().weighted"));
ok("Inventory: stock value = qty x cost", close(call("businessTotals().stockValue"), 70), call("businessTotals().stockValue"));

ok("Cash flow: monthly buckets", call("moneySeries(6).rev.length") === 6, call("moneySeries(6).rev.length"));
ok("Cash flow: this month revenue", close(call("moneySeries(6).rev[0]"), 1000), call("moneySeries(6).rev[0]"));
ok("Cash flow: this month expenses", close(call("moneySeries(6).exp[0]"), 400), call("moneySeries(6).exp[0]"));

ok("Tasks: open count", call("taskStats().open") === 2, call("taskStats().open"));
ok("Tasks: overdue count", call("taskStats().overdue") === 1, call("taskStats().overdue"));
ok("Tasks: done count", call("taskStats().done") === 1, call("taskStats().done"));

ok("Projects: progress = done / total (0 of 2)", call("projectProgress(DB.data.projects[0]).pct") === 0, call("projectProgress(DB.data.projects[0]).pct"));
ok("Projects: progress 100% when all tasks done", call("projectProgress(DB.data.projects[1]).pct") === 100, call("projectProgress(DB.data.projects[1]).pct"));
ok("Projects: empty project is 0%", call("projectProgress({id:'none'}).pct") === 0);

ok("Personal: month spend", close(call("personalStats().spend"), 250), call("personalStats().spend"));
ok("Personal: budget left", close(call("personalStats().left"), 750), call("personalStats().left"));
ok("Personal: goal average capped at 100", call("personalStats().goalAvg") === 75, call("personalStats().goalAvg"));
ok("Personal: open tasks", call("personalStats().openTasks") === 1, call("personalStats().openTasks"));

const alertTitles = call("computeAlerts().map(function(a){return a.href;}).join(',')");
ok("Alerts: overdue task alert", alertTitles.indexOf("#/tasks") > -1, alertTitles);
ok("Alerts: overdue invoice alert", alertTitles.indexOf("#/finance/invoices") > -1, alertTitles);
ok("Alerts: low stock alert", alertTitles.indexOf("#/inventory") > -1, alertTitles);
ok("Alerts: project at risk alert", alertTitles.indexOf("#/projects") > -1, alertTitles);


/* ------------------ new solvers: integer, game, decision, sim, network ------------------ */
// knapsack: checked against brute force over every subset
{
  const w = [2, 3, 4, 5], v = [3, 4, 5, 6], cap = 5;
  let bestValue = 0, bestWeight = 0;
  for (let mask = 0; mask < 1 << w.length; mask++) {
    let ww = 0, vv = 0;
    for (let i = 0; i < w.length; i++) if (mask & (1 << i)) { ww += w[i]; vv += v[i]; }
    if (ww <= cap && vv > bestValue) { bestValue = vv; bestWeight = ww; }
  }
  const r = OR.knapsack(w, v, cap);
  ok("OR: 0/1 knapsack matches brute force over all subsets", r.status === "ok" && close(r.value, bestValue) && close(r.weight, bestWeight), JSON.stringify(r));
  ok("OR: knapsack LP bound is at or above the integer optimum", r.lpBound >= r.value - 1e-9 && close(r.gap, r.lpBound - r.value), "lp=" + r.lpBound + " gap=" + r.gap);
  ok("OR: knapsack rejects a negative capacity", OR.knapsack([2, 3], [3, 4], -1).status === "invalid");
  ok("OR: knapsack rejects a negative weight", OR.knapsack([2, -3], [3, 4], 5).status === "invalid");
}
// game theory: 2x2 closed form p = (d - c) / (a - b - c + d), value = a p + c (1 - p)
{
  const M = [[3, -1], [-2, 4]];
  const [a, b] = M[0], [c, d] = M[1];
  const p = (d - c) / (a - b - c + d);
  const handValue = a * p + c * (1 - p);
  const r = OR.zeroSum(M);
  ok("OR: zero-sum game value matches the closed-form solution", r.status === "ok" && close(r.value, handValue, 1e-6), "solver=" + r.value + " hand=" + handValue);
  ok("OR: row strategy is the closed-form mix and sums to 1", close(r.rowMixed[0], p, 1e-6) && close(r.rowMixed[0] + r.rowMixed[1], 1, 1e-9), JSON.stringify(r.rowMixed));
  ok("OR: the equilibrium payoff matches the game value", close(r.check, r.value, 1e-6), "check=" + r.check);
  const sure = OR.zeroSum([[5, 5], [1, 2]]);
  ok("OR: a dominated game still returns a valid mixed strategy", sure.status === "ok" && close(sure.rowMixed[0] + sure.rowMixed[1], 1, 1e-9));
}
// decision theory: hand totals
{
  const M = [[100, 60, 40], [80, 90, 20]], p = [0.5, 0.3, 0.2];
  const emv0 = 100 * 0.5 + 60 * 0.3 + 40 * 0.2;   // 76
  const emv1 = 80 * 0.5 + 90 * 0.3 + 20 * 0.2;    // 71
  const withPerfect = 100 * 0.5 + 90 * 0.3 + 40 * 0.2; // 85
  const r = OR.decision(M, p);
  ok("OR: EMV of each alternative matches the hand total", close(r.emv[0], emv0) && close(r.emv[1], emv1), JSON.stringify(r.emv));
  ok("OR: the best alternative is the higher EMV", r.best === 0, String(r.best));
  ok("OR: EVPI equals perfect-information value minus best EMV", close(r.evpi, withPerfect - Math.max(emv0, emv1)), "evpi=" + r.evpi);
  ok("OR: minimax regret picks the row with the smaller worst regret", r.minimax === 1 && close(r.rowRegret[1], 20), JSON.stringify(r.rowRegret));
  ok("OR: decision rejects probabilities that do not sum to 1", OR.decision(M, [0.5, 0.5, 0.5]).status === "invalid");
}
// simulation: reproducible, ordered quantiles, mean near the base
{
  const a = OR.simulate(4000, 1000, 200, 7);
  const b = OR.simulate(4000, 1000, 200, 7);
  ok("OR: simulation is reproducible with the same seed", a.mean === b.mean && a.p90 === b.p90, a.mean + " vs " + b.mean);
  ok("OR: simulated mean sits near the input mean", Math.abs(a.mean - 1000) < 25, String(a.mean));
  ok("OR: quantiles are ordered p10 < p50 < p90", a.p10 < a.p50 && a.p50 < a.p90, [a.p10, a.p50, a.p90].join(" < "));
  const loss = OR.simulate(4000, -100, 200, 7);
  ok("OR: loss probability rises when the mean is negative", loss.lossProb > 0.5, String(loss.lossProb));
}
// network: shortest path against enumeration, max flow against the minimum cut capacity
{
  const edges = [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 1], [2, 3, 5], [3, 4, 3]];
  const sp = OR.shortestPath(5, edges, 0, 4);
  // independent: enumerate simple paths 0 -> 4
  const paths = [];
  (function walk(node, cost, seen) {
    if (node === 4) { paths.push(cost); return; }
    for (const [u, v, w] of edges) {
      if (u === node && !seen.has(v)) { seen.add(v); walk(v, cost + w, seen); seen.delete(v); }
      if (v === node && !seen.has(u)) { seen.add(u); walk(u, cost + w, seen); seen.delete(u); }
    }
  })(0, 0, new Set([0]));
  const best = Math.min.apply(null, paths);
  ok("OR: shortest path matches enumeration of every simple path", sp.status === "ok" && close(sp.cost, best), "solver=" + sp.cost + " enumerated=" + best);
  ok("OR: the returned path really connects source to sink", sp.path[0] === 0 && sp.path[sp.path.length - 1] === 4, JSON.stringify(sp.path));
  const mf = OR.maxFlow(4, [[0, 1, 3], [0, 2, 2], [1, 3, 2], [2, 3, 3]], 0, 3);
  // independent: the minimum cut over all subsets S containing the source
  let minCut = Infinity;
  for (let mask = 0; mask < 1 << 4; mask++) {
    if (!(mask & 1) || (mask & 8)) continue;
    let capacity = 0;
    for (const [u, v, w] of [[0, 1, 3], [0, 2, 2], [1, 3, 2], [2, 3, 3]]) if (mask & (1 << u) && !(mask & (1 << v))) capacity += w;
    minCut = Math.min(minCut, capacity);
  }
  ok("OR: max flow equals the minimum cut capacity", mf.status === "ok" && close(mf.flow, minCut), "flow=" + mf.flow + " mincut=" + minCut);
  ok("OR: shortest path reports an unreachable sink", OR.shortestPath(3, [[0, 1, 1]], 0, 2).status === "unreachable");
}

console.log("\n-- Per-module result");
Object.keys(byModule).forEach((m) => console.log("  " + m.padEnd(16) + " pass=" + byModule[m].pass + " fail=" + byModule[m].fail));
console.log("\nTESTS pass=" + pass + " fail=" + fail);
if (fail) { console.log("failed: " + failures.join(" | ")); process.exit(1); }
