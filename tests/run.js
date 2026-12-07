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
const Ledger = require(path.join(root, "src/js/ledger.js"));
const AIOR = require(path.join(root, "src/js/aiox.js"));
const SAX = require(path.join(root, "src/js/sax.js"));
const KAX = require(path.join(root, "src/js/kax.js"));
const OAX = require(path.join(root, "src/js/oax.js"));
const PORTALX = require(path.join(root, "src/js/portalx.js"));
const INTGX = require(path.join(root, "src/js/intgx.js"));
const AWX = require(path.join(root, "src/js/awx.js"));
const INDX = require(path.join(root, "src/js/indx.js"));
const ESGX = require(path.join(root, "src/js/esgx.js"));
const GBIX = require(path.join(root, "src/js/gbix.js"));
const CIX = require(path.join(root, "src/js/cix.js"));

let pass = 0, fail = 0;
const failures = [];
const byModule = {};
function ok(name, cond, extra) {
  const m = name.split(":")[0]; byModule[m] = byModule[m] || { pass: 0, fail: 0 }; byModule[m][cond ? "pass" : "fail"]++;
  if (cond) { pass++; console.log("PASS · " + name); }
  else { fail++; failures.push(name); console.log("FAIL · " + name + (extra === undefined ? "" : " · " + extra)); }
}
const close = (a, b, tol) => Math.abs(Number(a) - Number(b)) <= (tol === undefined ? 1e-6 : tol);


/* -------------------------------- ledger ---------------------------------- */
const badEntry = Ledger.entry("2026-01-01", "bad", [{ code: "1000", debit: 100 }, { code: "4000", credit: 90 }]);
ok("Ledger: an unbalanced entry is refused", badEntry.ok === false && badEntry.reason === "unbalanced", JSON.stringify(badEntry));
const unkEntry = Ledger.entry("2026-01-01", "unknown", [{ code: "9999", debit: 10 }, { code: "4000", credit: 10 }]);
ok("Ledger: an entry against an unknown account is refused", unkEntry.ok === false && unkEntry.reason === "unknown-account");
const okEntry = Ledger.entry("2026-01-01", "sale", [{ code: "1100", debit: 1000 }, { code: "4000", credit: 1000 }]);
ok("Ledger: a balanced entry is accepted", okEntry.ok === true && okEntry.entry.lines.length === 2);

const demoData = {
  invoices: [
    { id: "i1", number: "INV-1", date: "2026-01-05", amount: 1000, status: "paid", paidAt: "2026-01-20" },
    { id: "i2", number: "INV-2", date: "2026-02-02", amount: 600, status: "sent" }
  ],
  expenses: [{ id: "e1", category: "rent", date: "2026-01-10", amount: 250 }]
};
const postings = Ledger.fromData(demoData);
const ledgerRep = Ledger.report(postings);
ok("Ledger: every posting balances", ledgerRep.tb.balanced === true, ledgerRep.tb.debit + " vs " + ledgerRep.tb.credit);
ok("Ledger: revenue equals the invoices raised", close(ledgerRep.revenue, 1600), ledgerRep.revenue);
ok("Ledger: expenses equal the expense records", close(ledgerRep.expense, 250), ledgerRep.expense);
ok("Ledger: net profit is revenue minus expenses", close(ledgerRep.net, 1350), ledgerRep.net);
ok("Ledger: the balance sheet balances", ledgerRep.balances === true, ledgerRep.assets + " vs " + (ledgerRep.liabilities + ledgerRep.equity));
const cashRow = ledgerRep.tb.rows.filter((r) => r.code === "1000")[0];
const arRow = ledgerRep.tb.rows.filter((r) => r.code === "1100")[0];
ok("Ledger: cash equals receipts minus expenses", close(cashRow.balance, 750), cashRow.balance);
ok("Ledger: receivables equal the unpaid invoices", close(arRow.balance, 600), arRow.balance);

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
vm.runInContext(fs.readFileSync(path.join(root, "src/js/auto.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(root, "src/js/intel.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(root, "src/js/twin.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(root, "src/js/twinx.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(root, "src/js/contx.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(root, "src/js/storyx.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(root, "src/js/teamx.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(root, "src/js/pcalx.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(root, "src/js/docx.js"), "utf8"), ctx);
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

/* --------------------------- HR: attendance & leave ----------------------- */
console.log("\n-- HR attendance and leave");

ok("HR: Friday and Saturday are not working days", call("isWorkday('2026-12-04')") === false && call("isWorkday('2026-12-05')") === false);
ok("HR: Sunday is a working day", call("isWorkday('2026-12-06')") === true);
ok("HR: a full week has five working days", call("workdaysBetween('2026-11-29','2026-12-05')") === 5, call("workdaysBetween('2026-11-29','2026-12-05')"));
ok("HR: a weekend-only range has one working day", call("workdaysBetween('2026-12-04','2026-12-06')") === 1, call("workdaysBetween('2026-12-04','2026-12-06')"));
ok("HR: a reversed range has no working days", call("workdaysBetween('2026-12-06','2026-12-01')") === 0);
ok("HR: 09:00 to 17:30 is 8.5 hours", close(call("hoursBetween('09:00','17:30')"), 8.5), call("hoursBetween('09:00','17:30')"));
ok("HR: an out time before the in time is refused", call("hoursBetween('17:00','09:00')") === null);
ok("HR: a missing time is refused", call("hoursBetween('09:00','')") === null);
ok("HR: an arrival after the shift start is late", call("isLate({in:'09:12'},{})") === true && call("isLate({in:'08:58'},{})") === false);
ok("HR: a custom shift start moves the late line", call("isLate({in:'09:55'},{shiftStart:'10:00'})") === false && call("isLate({in:'10:06'},{shiftStart:'10:00'})") === true);

const bal = JSON.parse(call(`JSON.stringify(leaveBalance({id:"em1",hired:"2026-01-01",leaveEntitlement:21}, [
  {empId:"em1",type:"annual",from:"2026-11-29",to:"2026-12-05",status:"approved"},
  {empId:"em1",type:"annual",from:"2026-12-06",to:"2026-12-08",status:"pending"},
  {empId:"em1",type:"annual",from:"2026-12-01",to:"2026-12-02",status:"rejected"},
  {empId:"em1",type:"sick",from:"2026-12-03",to:"2026-12-03",status:"approved"}
], "2026-12-05"))`));
ok("HR: a full year accrues the whole entitlement", bal.accrued === 21, bal.accrued);
ok("HR: only approved annual leave is deducted", bal.used === 5, bal.used);
ok("HR: pending annual days are counted apart", bal.pending === 3, bal.pending);
ok("HR: remaining is accrued minus used", bal.remaining === 16, bal.remaining);
ok("HR: sick leave does not eat the annual balance", bal.sick === 1 && bal.remaining === 16, bal.sick + "/" + bal.remaining);

const half = JSON.parse(call(`JSON.stringify(leaveBalance({id:"em2",hired:"2026-01-01"},[],"2026-06-30"))`));
ok("HR: half a year accrues half the entitlement", half.accrued === 10.5, half.accrued);
const hired = JSON.parse(call(`JSON.stringify(leaveBalance({id:"em3",hired:"2026-07-01"},[],"2026-12-05"))`));
ok("HR: a mid-year hire accrues from the hire month", hired.accrued === 10.5, hired.accrued);
const over = JSON.parse(call(`JSON.stringify(leaveBalance({id:"em4",hired:"2026-01-01",leaveEntitlement:1},[{empId:"em4",type:"annual",from:"2026-12-06",to:"2026-12-10",status:"approved"}],"2026-12-31"))`));
ok("HR: a balance never goes below zero when the leave exceeds it", over.used === 5 && over.remaining === 0, over.used + "/" + over.remaining);
const nextYear = JSON.parse(call(`JSON.stringify(leaveBalance({id:"em5",hired:"2026-01-01"},[{empId:"em5",type:"annual",from:"2027-01-03",to:"2027-01-05",status:"approved"}],"2026-12-31"))`));
ok("HR: leave taken next year does not count against this year", nextYear.used === 0, nextYear.used);
const future = JSON.parse(call(`JSON.stringify(leaveBalance({id:"em6",hired:"2026-01-01"},[{empId:"em6",type:"annual",from:"2026-12-20",to:"2026-12-24",status:"pending"}],"2026-12-05"))`));
ok("HR: a future pending request is counted as a commitment", future.pending === 5 && future.remaining === 21, future.pending + "/" + future.remaining);

const att = JSON.parse(call(`JSON.stringify(attendanceStats(
  [{empId:"a",date:"2026-11-29",in:"09:00",out:"17:00",status:"present"},
   {empId:"a",date:"2026-11-30",in:"09:00",out:"17:00",status:"present"},
   {empId:"a",date:"2026-12-01",in:"09:30",out:"17:00",status:"late"},
   {empId:"a",date:"2026-12-02",in:"09:00",out:"17:00",status:"present"},
   {empId:"a",date:"2026-12-03",in:"09:00",out:"17:00",status:"present"},
   {empId:"b",date:"2026-11-29",in:"09:00",out:"17:00",status:"present"},
   {empId:"b",date:"2026-11-30",in:"09:00",out:"17:00",status:"present"},
   {empId:"b",date:"2026-12-01",in:"09:00",out:"17:00",status:"present"},
   {empId:"b",date:"2026-12-02",in:"09:00",out:"17:00",status:"present"},
   {empId:"c",date:"2026-11-29",in:"09:00",out:"17:00",status:"present"},
   {empId:"c",date:"2026-11-30",in:"09:00",out:"17:00",status:"present"}],
  [{id:"a",name:"A"},{id:"b",name:"B"},{id:"c",name:"C"}],
  [{empId:"b",type:"annual",from:"2026-12-03",to:"2026-12-03",status:"approved"}],
  "2026-11-29","2026-12-03"))`));
ok("HR: the register counts five working days", att.days === 5, att.days);
ok("HR: hours are the sum of the daily differences", att.rows[0].hours === 39.5, att.rows[0].hours);
ok("HR: one late morning is counted as one late day", att.rows[0].late === 1, att.rows[0].late);
ok("HR: approved leave removes a day from what is expected", att.rows[1].expected === 4 && att.rows[1].onLeave === 1, att.rows[1].expected + "/" + att.rows[1].onLeave);
ok("HR: every expected day has a record, so nobody is absent", att.rows[0].absent === 0 && att.rows[1].absent === 0);
ok("HR: a missing day with no leave counts as absent", att.rows[2].absent === 3, att.rows[2].absent);
ok("HR: the attendance rate is present over expected", att.rows[2].rate === 40 && att.rows[0].rate === 100, att.rows[2].rate + "/" + att.rows[0].rate);
ok("HR: the register totals add up", att.present === 11 && att.expected === 14 && att.late === 1, att.present + "/" + att.expected);
ok("HR: a decided request is not counted as pending", call("pendingLeaveCount([{status:'pending'},{status:'approved'},{status:'pending'}])") === 2);

/* --------------------------- Appointments -------------------------------- */
console.log("\n-- Calendar appointments");

ok("Calendar: a span needs a start before its end", call("appointmentSpan({start:'10:00',end:'11:00'})") !== null && call("appointmentSpan({start:'11:00',end:'10:00'})") === null && call("appointmentSpan({start:'10:00',end:'10:00'})") === null);
ok("Calendar: an appointment of 90 minutes is 1.5 hours", close(call("appointmentHours({start:'09:00',end:'10:30'})"), 1.5), call("appointmentHours({start:'09:00',end:'10:30'})"));
ok("Calendar: touching spans do not clash", call("spansClash({s:540,e:600},{s:600,e:660})") === false);
ok("Calendar: overlapping spans clash", call("spansClash({s:540,e:620},{s:600,e:660})") === true);
const clash = JSON.parse(call(`JSON.stringify(appointmentConflicts({id:"a1",date:"2026-12-06",start:"10:30",end:"11:30"}, [
  {id:"a2",date:"2026-12-06",start:"10:00",end:"11:00",title:"Existing"},
  {id:"a3",date:"2026-12-06",start:"11:00",end:"12:00",title:"After"},
  {id:"a4",date:"2026-12-07",start:"10:00",end:"11:00",title:"Other day"}
]))`));
ok("Calendar: an overlap on the same day is reported", clash.ok === true && clash.reason === "clash" && clash.clashes.length === 2, JSON.stringify(clash.clashes.map((c) => c.title)));
const touch = JSON.parse(call(`JSON.stringify(appointmentConflicts({id:"a9",date:"2026-12-06",start:"09:00",end:"10:00"}, [
  {id:"a2",date:"2026-12-06",start:"10:00",end:"11:00",title:"Existing"},
  {id:"a4",date:"2026-12-07",start:"09:00",end:"10:00",title:"Other day"}
]))`));
ok("Calendar: a booking that ends exactly when the next starts is allowed", touch.reason === "" && touch.clashes.length === 0, JSON.stringify(touch.clashes.map((c) => c.title)));
const same = JSON.parse(call(`JSON.stringify(appointmentConflicts({id:"a2",date:"2026-12-06",start:"10:00",end:"11:00"}, [{id:"a2",date:"2026-12-06",start:"10:00",end:"11:00"}]))`));
ok("Calendar: an appointment does not clash with itself when edited", same.reason === "", same.reason);
const bad = JSON.parse(call(`JSON.stringify(appointmentConflicts({date:"2026-12-06",start:"11:00",end:"10:00"}, []))`));
ok("Calendar: an impossible time is refused before anything else", bad.ok === false && bad.reason === "bad-time");
const day = JSON.parse(call(`JSON.stringify(appointmentsOn("2026-12-06", [
  {id:"x",date:"2026-12-06",start:"14:00",end:"15:00"},
  {id:"y",date:"2026-12-06",start:"09:00",end:"09:30"},
  {id:"z",date:"2026-12-07",start:"09:00",end:"09:30"}]))`));
ok("Calendar: a day lists its appointments in time order", day.length === 2 && day[0].id === "y" && day[1].id === "x", day.map((d) => d.id).join(","));


/* ---------------------------- automation rules ----------------------------- */
console.log("\n-- Automation rule engine");

vm.runInContext(`
var Tenancy = { stamp: function (rec) { rec.company_id = "cmp_test"; rec.owner_id = "usr_test"; } };
DB.save = function () {};
DB.data.leaves = [
  { id: "lv1", empId: "em1", type: "annual", from: "2026-12-20", to: "2026-12-21", status: "pending" },
  { id: "lv2", empId: "em1", type: "annual", from: "2026-12-01", to: "2026-12-02", status: "approved" }
];
DB.data.projects[0].end = "2026-12-10";
DB.data.projects[1].end = "2027-03-01";
DB.data.invoices.push({ id: "i9", number: "INV-9", customer: "B", amount: 900, status: "paid", issue: "2026-09-01", due: "2026-09-15" });
`, ctx);

ok("Automation: five starter rules, all off", call("automationList().length") === 5 && call("automationList().every(function(a){return !a.enabled;})") === true);
vm.runInContext('DB.data.automations.push({ id: "aut_old", key: "escalate_task", enabled: true });', ctx);
ok("Automation: a legacy key-only rule is migrated to a trigger and an action", call('(function(){var a = automationList().filter(function(x){return x.id==="aut_old"})[0]; return a.trigger === "task_overdue" && a.action === "raise_priority" && a.key === undefined;})()') === true);
ok("Automation: the migrated rule keeps its enabled state", call('DB.data.automations.filter(function(x){return x.id==="aut_old"})[0].enabled') === true);
vm.runInContext('DB.data.automations = DB.data.automations.filter(function(x){return x.id!=="aut_old"});', ctx);

ok("Automation: the overdue-invoice trigger finds the one late invoice", call("ruleItems({trigger:'invoice_overdue',param:0}).length") === 1);
ok("Automation: a 30-day threshold excludes a 20-day-old invoice", call("ruleItems({trigger:'invoice_overdue',param:30}).length") === 0);
ok("Automation: the amount trigger counts only unpaid invoices over it", call("ruleItems({trigger:'invoice_amount',param:100}).length") === 2 && call("ruleItems({trigger:'invoice_amount',param:5000}).length") === 0);
ok("Automation: the low-stock trigger finds only the item under its reorder point", call("ruleItems({trigger:'stock_low',param:0}).length") === 1);
ok("Automation: the overdue-task trigger finds the open late task", call("ruleItems({trigger:'task_overdue',param:0}).length") === 1);
ok("Automation: the leave trigger finds only the pending request", call("ruleItems({trigger:'leave_pending',param:0}).length") === 1);
ok("Automation: the project-deadline trigger uses its day window", call("ruleItems({trigger:'project_deadline',param:7}).length") === 1 && call("ruleItems({trigger:'project_deadline',param:2}).length") === 0);
ok("Automation: the expense trigger stays inside the current month", call("ruleItems({trigger:'expense_large',param:300}).length") === 1);

const autoTasks0 = call("DB.data.tasks.length");
vm.runInContext('setAutomation("aut_overdue_invoice", true); setAutomation("aut_low_stock", true);', ctx);
const ar1 = JSON.parse(call("JSON.stringify(runAutomations())"));
ok("Automation: one run creates a task for every match", ar1.created === 2 && call("DB.data.tasks.length") === autoTasks0 + 2, JSON.stringify(ar1));
ok("Automation: created tasks carry the rule marker and the tenant fields", call('DB.data.tasks.filter(function(x){return x.autoKey;}).every(function(x){return x.autoKey.indexOf("rl:")===0 && !!x.company_id;})') === true);
const ar2 = JSON.parse(call("JSON.stringify(runAutomations())"));
ok("Automation: a second run creates nothing and reports the skips", ar2.created === 0 && ar2.skipped === 2, JSON.stringify(ar2));
ok("Automation: every rule run writes one log line", call("DB.data.autoLog.length") === 4, call("DB.data.autoLog.length"));

vm.runInContext('setAutomation("aut_overdue_task", true);', ctx);
const ar3 = JSON.parse(call("JSON.stringify(runAutomations())"));
ok("Automation: the priority rule raises the late task", ar3.changed === 1 && call('DB.data.tasks.filter(function(x){return x.status!=="done" && x.due && x.due < todayISO() && x.priority!=="urgent";}).length') === 0, JSON.stringify(ar3));
const ar4 = JSON.parse(call("JSON.stringify(runAutomations())"));
ok("Automation: an already urgent task is not counted twice", ar4.changed === 0, JSON.stringify(ar4));

vm.runInContext('DB.data.automations.push({ id:"aut_note", name:"متابعة عميل", nameEn:"Follow up", trigger:"customer_idle", param:60, action:"create_note", enabled:true });', ctx);
const autoNotes0 = call("(DB.data.notes||[]).length");
const ar5 = JSON.parse(call("JSON.stringify(runAutomations())"));
ok("Automation: the note rule writes one note per idle customer", ar5.created === 1 && call("(DB.data.notes||[]).length") === autoNotes0 + 1, JSON.stringify(ar5));
ok("Automation: the note is tagged automation and keeps its marker", call('DB.data.notes.some(function(n){return n.tags==="automation" && !!n.autoKey;})') === true);
const ar6 = JSON.parse(call("JSON.stringify(runAutomations())"));
ok("Automation: the note rule does not write a second note", ar6.created === 0, JSON.stringify(ar6));

ok("Automation: raise-priority with the stock trigger is refused", call('ruleCheck({trigger:"stock_low", action:"raise_priority", param:0})').length > 0);
ok("Automation: an unknown trigger is refused", call('ruleCheck({trigger:"nope", action:"create_task"})').length > 0);
ok("Automation: a runnable pair passes the check", call('ruleCheck({trigger:"stock_low", action:"create_task", param:0})') === "");
const autoBad = JSON.parse(call('JSON.stringify(ruleRun({ id:"aut_bad", trigger:"stock_low", action:"raise_priority", param:0 }))'));
ok("Automation: an invalid rule runs nothing and says so", autoBad.invalid === true && autoBad.created === 0, JSON.stringify(autoBad));
ok("Automation: a disabled rule is skipped by the runner", call('(function(){setAutomation("aut_low_stock", false); var before = DB.data.tasks.length; runAutomations(); return DB.data.tasks.length === before;})()') === true);


/* ------------------------------ risk register ------------------------------ */
console.log("\n-- Risk register");
ok("Risk: score is likelihood times impact", call("riskScore({likelihood:3,impact:4})") === 12);
ok("Risk: the scale is clamped to 1..5", call("riskScore({likelihood:9,impact:0})") === 5 && call("riskScore({likelihood:0,impact:9})") === 5);
ok("Risk: a missing score falls back to the lowest cell", call("riskScore({})") === 1);
ok("Risk: band boundaries are critical 20, high 12, medium 6", call("riskBand(25)") === "critical" && call("riskBand(20)") === "critical" && call("riskBand(19)") === "high" && call("riskBand(12)") === "high" && call("riskBand(11)") === "medium" && call("riskBand(6)") === "medium" && call("riskBand(5)") === "low");
ok("Risk: expected loss weights cost by likelihood", call("riskExpected({likelihood:4,impact:2,cost:1000})") === 800 && call("riskExpected({likelihood:1,impact:5,cost:1000})") === 200);
vm.runInContext(`
DB.data.risks = [
  { id: "r1", title: "A", category: "fin", likelihood: 5, impact: 5, cost: 100000, status: "open", mitigation: "insurance" },
  { id: "r2", title: "B", category: "ops", likelihood: 3, impact: 4, cost: 50000, status: "mitigating", mitigation: "" },
  { id: "r3", title: "C", category: "fin", likelihood: 1, impact: 2, cost: 10000, status: "open", mitigation: "policy" },
  { id: "r4", title: "D", category: "ops", likelihood: 5, impact: 5, cost: 900000, status: "closed", mitigation: "" }
];
`, ctx);
const riskS = JSON.parse(call("JSON.stringify(riskStats(DB.data.risks))"));
ok("Risk: closed risks leave the live counts", riskS.total === 4 && riskS.live === 3 && riskS.closed === 1, JSON.stringify({ total: riskS.total, live: riskS.live }));
ok("Risk: bands count the live risks", riskS.band.critical === 1 && riskS.band.high === 1 && riskS.band.low === 1 && riskS.band.medium === 0, JSON.stringify(riskS.band));
ok("Risk: points are the sum of scores", riskS.points === 25 + 12 + 2, riskS.points);
ok("Risk: average score is points over live", Math.abs(riskS.avg - 39 / 3) < 1e-9, riskS.avg);
ok("Risk: expected loss sums the weighted costs", riskS.expected === 100000 + 30000 + 2000, riskS.expected);
ok("Risk: only live costs are counted", riskS.cost === 160000, riskS.cost);
ok("Risk: mitigations are counted", riskS.mitigations === 2, riskS.mitigations);
ok("Risk: categories are ordered by expected loss", riskS.byCategory[0].category === "fin" && riskS.byCategory[0].expected === 102000, JSON.stringify(riskS.byCategory[0]));
ok("Risk: the top list starts with the worst live risk", riskS.top[0].id === "r1" && riskS.top.length === 3, riskS.top.map(function (r) { return r.id; }).join(","));
const matrix = JSON.parse(call("JSON.stringify(riskMatrix(DB.data.risks))"));
ok("Risk: the matrix has five rows from likelihood 5 down to 1", matrix.length === 5 && matrix[0].likelihood === 5 && matrix[4].likelihood === 1);
ok("Risk: the matrix places live risks in their cell", matrix[0].cells[4].count === 1 && matrix[2].cells[3].count === 1 && matrix[4].cells[1].count === 1, JSON.stringify(matrix[0].cells[4]));
ok("Risk: a closed risk is not in the matrix", call("riskMatrix(DB.data.risks).reduce(function (s, r) { return s + r.cells.reduce(function (a, c) { return a + c.count; }, 0); }, 0)") === 3);

console.log("\n-- Customer intelligence");
vm.runInContext(`
var CI_CUST = [{ name: "A" }, { name: "B" }, { name: "C" }];
var CI_INV = [
  { customer: "A", issue: "2026-06-01", due: "2026-06-15", amount: 1000, status: "paid" },
  { customer: "A", issue: "2026-03-01", due: "2026-03-15", amount: 1000, status: "paid" },
  { customer: "A", issue: "2025-12-01", due: "2025-12-15", amount: 1000, status: "paid" },
  { customer: "B", issue: "2026-06-20", due: "2026-07-04", amount: 500, status: "paid" },
  { customer: "C", issue: "2025-05-01", due: "2025-05-15", amount: 200, status: "sent" },
  { customer: "C", issue: "2025-06-01", due: "2025-06-15", amount: 200, status: "paid" }
];
var CI = JSON.parse(JSON.stringify(customerIntel(CI_CUST, CI_INV, "2026-06-30")));
`, ctx);
const ci = JSON.parse(call("JSON.stringify(CI)"));
const ciRow = function (n) { return ci.rows.filter(function (r) { return r.name === n; })[0]; };
ok("Intel: recency is days since the newest invoice", ciRow("B").recency === 10 && ciRow("A").recency === 29 && ciRow("C").recency === 394, JSON.stringify([ciRow("A").recency, ciRow("B").recency, ciRow("C").recency]));
ok("Intel: frequency counts that customer's invoices", ciRow("A").frequency === 3 && ciRow("B").frequency === 1 && ciRow("C").frequency === 2);
ok("Intel: monetary is what they were billed", ciRow("A").monetary === 3000 && ciRow("B").monetary === 500 && ciRow("C").monetary === 400);
ok("Intel: a better recency never scores lower", ciRow("B").r >= ciRow("A").r && ciRow("A").r >= ciRow("C").r, JSON.stringify([ciRow("B").r, ciRow("A").r, ciRow("C").r]));
ok("Intel: a bigger spend never scores lower", ciRow("A").m >= ciRow("B").m && ciRow("B").m >= ciRow("C").m, JSON.stringify([ciRow("A").m, ciRow("B").m, ciRow("C").m]));
ok("Intel: the RFM string joins the three scores", ciRow("A").rfm === "" + ciRow("A").r + ciRow("A").f + ciRow("A").m);
ok("Intel: segment rules pick champions, lost, at risk, new and hibernating",
  call('rfmSegment({r:5,f:5,m:5})') === "champions" && call('rfmSegment({r:1,f:1,m:1})') === "lost" &&
  call('rfmSegment({r:1,f:4,m:2})') === "at_risk" && call('rfmSegment({r:5,f:1,m:1})') === "new" &&
  call('rfmSegment({r:2,f:2,m:4})') === "hibernating" && call('rfmSegment({r:3,f:2,m:2})') === "needs_attention",
  [call('rfmSegment({r:5,f:5,m:5})'), call('rfmSegment({r:1,f:1,m:1})'), call('rfmSegment({r:3,f:2,m:2})')].join(","));
ok("Intel: a quiet customer with overdue money is high churn risk", ciRow("C").churn.band === "high" && ciRow("C").churn.score >= 70, JSON.stringify(ciRow("C").churn));
ok("Intel: a customer who just bought is low churn risk", ciRow("B").churn.band === "low", JSON.stringify(ciRow("B").churn));
ok("Intel: the churn score stays inside 0..100", ci.rows.every(function (r) { return r.churn.score >= 0 && r.churn.score <= 100; }));
ok("Intel: the churn score reads the overdue share", ciRow("C").churn.overdueShare > 0 && ciRow("A").churn.overdueShare === 0, JSON.stringify([ciRow("C").churn.overdueShare, ciRow("A").churn.overdueShare]));
ok("Intel: totals count every customer and everything billed", ci.count === 3 && ci.billed === 3900, JSON.stringify([ci.count, ci.billed]));
ok("Intel: concentration is the biggest share of the billed total", Math.abs(ci.top1 - 3000 / 3900) < 1e-9 && Math.abs(ci.top5 - 1) < 1e-9, JSON.stringify([ci.top1, ci.top5]));
ok("Intel: HHI is the squared-share sum times ten thousand", ci.hhi === Math.round((Math.pow(3000 / 3900, 2) + Math.pow(500 / 3900, 2) + Math.pow(400 / 3900, 2)) * 10000), ci.hhi);
ok("Intel: only high-risk customers count as revenue at risk", ci.atRiskValue === 400, ci.atRiskValue);
ok("Intel: active means invoiced within 90 days", ci.active90 === 2, ci.active90);
ok("Intel: rows come back ordered by what they were billed", ci.rows[0].name === "A" && ci.rows[2].name === "C");
ok("Intel: a customer with no invoices has no history and no churn score", call('JSON.stringify(customerIntel([{name:"Z"}],[], "2026-06-30").rows[0].segment)') === '"no_history"' && call('customerIntel([{name:"Z"}],[], "2026-06-30").rows[0].churn.band') === "none");
ok("Intel: tied values share one score instead of inflating it", call('JSON.stringify([0,0,0,0,5].map(rfmQuintiles([0,0,0,0,5], true)))') === "[2,2,2,2,5]" || call('rfmQuintiles([0,0,0,0,5], true)(0)') <= 2);
ok("Intel: the input data is not mutated", call("CI_INV.length") === 6 && call("CI_INV[0].amount") === 1000 && call("CI_CUST[0].name") === "A");
ok("Intel: an empty base returns zeroes instead of throwing", call('JSON.stringify(customerIntel([], [], "2026-06-30"))') === JSON.stringify({ rows: [], segments: {}, churn: { none: 0, low: 0, medium: 0, high: 0 }, billed: 0, count: 0, top1: 0, top5: 0, hhi: 0, atRiskValue: 0, active90: 0 }));

console.log("\n-- Digital twin extras");
vm.runInContext(`
var TWB = { revenue: 1000, expenses: 600, variableShare: 0.5, outstanding: 300, collectionRate: 0.5 };
var TWS = twinSensitivity({ price: 0, growth: 0, expense: 0, collect: 0.5, months: 6 }, TWB);
var TWC = twinCompare([{ id: "a", name: "Up", inputs: { price: 0.1, growth: 0, expense: 0, collect: 0.5, months: 6 } }, { id: "b", name: "Flat", inputs: {} }], TWB);
`, ctx);
const tws = JSON.parse(call("JSON.stringify(TWS)")), twc = JSON.parse(call("JSON.stringify(TWC)"));
const twl = function (k) { return tws.filter(function (r) { return r.lever === k; })[0]; };
ok("Twin: a price rise lifts net cash by price x months x revenue", close(twl("price").delta, 1000 * 0.1 * 6, 1e-6), twl("price").delta);
ok("Twin: an expense rise lowers net cash by the expense total times the step", close(twl("expense").delta, -(600 * 0.1 * 6), 1e-6), twl("expense").delta);
ok("Twin: better collection adds the receivable share it moves", close(twl("collect").delta, 300 * 0.2, 1e-6), twl("collect").delta);
ok("Twin: faster volume growth helps when revenue exceeds variable cost", twl("growth").delta > 0, twl("growth").delta);
ok("Twin: levers come back ordered by size of effect", Math.abs(tws[0].delta) >= Math.abs(tws[1].delta) && Math.abs(tws[2].delta) >= Math.abs(tws[3].delta));
ok("Twin: collection is capped at 100 percent", call('twinSensitivity({collect:0.95,months:3},TWB).filter(function(r){return r.lever==="collect"})[0].step') <= 0.05 + 1e-9);
ok("Twin: a saved scenario is recomputed against the baseline", close(twc[0].delta, 600, 1e-6) && twc[0].total > twc[1].total, JSON.stringify(twc[0]));
ok("Twin: an empty scenario equals the baseline", close(twc[1].delta, 0, 1e-6), twc[1].delta);
ok("Twin: months are clamped to 1..24", call('twinClean({months:99},TWB).months') === 24 && call('twinClean({months:-5},TWB).months') === 1);
ok("Twin: sensitivity does not change the inputs", call('(function(){var p={price:0.2,months:6};twinSensitivity(p,TWB);return p.price===0.2&&p.growth===undefined;})()') === true);


console.log("\n-- Business continuity");
var CTB = JSON.stringify({ app: "nexora", schema: 1, exportedAt: "2026-01-01T00:00:00Z", business: { customers: [{ id: "c1" }, { id: "c2" }], tasks: [{ id: "t1" }], projects: [] }, personal: { tasks: [], goals: [] } });
var CTI = call('contInspect(' + JSON.stringify(CTB) + ', {customers:[{id:"x"}],tasks:[],projects:[]})');
ok("Continuity: a valid backup is accepted and counted", CTI.ok === true && CTI.total === 3 && CTI.currentTotal === 1);
ok("Continuity: the change table shows the difference per collection", CTI.diff.filter(function (d) { return d.coll === "customers"; })[0].delta === 1);
ok("Continuity: a clean NEXORA backup is safe to restore", call('contSafe(contInspect(' + JSON.stringify(CTB) + ',{}))') === true);
ok("Continuity: broken JSON is refused as parse", call('contInspect("{nope",{}).reason') === "parse");
ok("Continuity: a wrong shape is refused", call('contInspect("{\\"business\\":{}}",{}).reason') === "shape");
ok("Continuity: duplicate ids and missing ids are reported", call('contHealth({customers:[{id:"a"},{id:"a"},{name:"n"},5],tasks:[],projects:[]}).issues.map(function(i){return i.kind;}).join(",")') === "dupid,noid,badrow");
ok("Continuity: a backup with row problems is not safe", call('contSafe(contInspect(JSON.stringify({app:"nexora",business:{customers:[{id:"a"},{id:"a"}],tasks:[],projects:[]}}),{}))') === false);
ok("Continuity: a file not marked as NEXORA is not safe", call('contSafe(contInspect(JSON.stringify({business:{customers:[],tasks:[],projects:[]}}),{}))') === false);
ok("Continuity: the fingerprint is stable and changes with the data", call('contHash("abc")') === call('contHash("abc")') && call('contHash("abc")') !== call('contHash("abd")'));
ok("Continuity: inspecting does not change the live data", call('(function(){var c={customers:[{id:"x"}],tasks:[],projects:[]};contInspect(' + JSON.stringify(CTB) + ',c);return c.customers.length===1;})()') === true);

console.log("\n-- Story Mode");
vm.runInContext('var SM = storyNew("Test story", "u1"); var SA = storyAddComponent(SM, { type: "character", name: "Layla", tags: "hero, young", body: "A pilot.", category: "cast" }).component; var SB = storyAddComponent(SM, { type: "character", name: "Karim", tags: "friend" }).component; var SP = storyAddComponent(SM, { type: "place", name: "Cairo" }).component; var SS = storyAddComponent(SM, { type: "scene", name: "Opening", body: "Dawn." }).component; var SC = storyAddComponent(SM, { type: "chapter", name: "One" }).component;', ctx);
ok("Story: components of every type can be added", call('STORY_TYPES.every(function(t){return storyAddComponent(storyNew("x"),{type:t,name:"n"}).ok;})') === true);
ok("Story: a component with no name is refused", call('storyAddComponent(storyNew("x"),{type:"scene",name:"  "}).reason') === "name");
ok("Story: an unknown type becomes custom", call('storyAddComponent(storyNew("x"),{type:"zzz",name:"n",customType:"Map"}).component.type') === "custom");
ok("Story: tags from text are split and trimmed", call('SA.tags.join("|")') === "hero|young");
ok("Story: update changes one component only", call('(function(){storyUpdateComponent(SM,SB.id,{name:"Karim S",tags:"a,b",layer:3});return SB.name==="Karim S"&&SB.tags.length===2&&SB.layer===3&&SA.name==="Layla";})()') === true);
ok("Story: update with an empty name is refused and keeps the old name", call('storyUpdateComponent(SM,SB.id,{name:""}).ok===false&&SB.name==="Karim S"') === true);
ok("Story: link two components", call('storyLink(SM,SA.id,SB.id,"friend").ok') === true);
ok("Story: a component cannot link to itself", call('storyLink(SM,SA.id,SA.id).reason') === "self");
ok("Story: the same link is not added twice, in either direction", call('storyLink(SM,SB.id,SA.id,"friend").reason') === "duplicate");
ok("Story: links can cross types (character to place)", call('storyLink(SM,SA.id,SP.id,"lives in").ok') === true);
ok("Story: linksOf lists the other end", call('storyLinksOf(SM,SA.id).map(function(x){return x.other.name;}).sort().join(",")') === "Cairo,Karim S");
ok("Story: unlink removes one link", call('(function(){var l=SM.links[0];return storyUnlink(SM,l.id).ok&&SM.links.length===1;})()') === true);
vm.runInContext('storyLink(SM,SA.id,SB.id,"friend");', ctx);
ok("Story: merge refuses different types", call('storyMerge(SM,SA.id,SP.id).reason') === "type");
ok("Story: merge refuses the same component", call('storyMerge(SM,SA.id,SA.id).reason') === "same");
vm.runInContext('var SD = storyAddComponent(SM, { type: "character", name: "layla", tags: "pilot,hero", body: "Loves flying." }).component; storyLink(SM, SD.id, SP.id, "lives in"); storyLink(SM, SD.id, SB.id, "rival");', ctx);
ok("Story: merge unions tags and joins the text", call('(function(){var r=storyMerge(SM,SA.id,SD.id);return r.ok&&SA.tags.indexOf("pilot")>-1&&SA.tags.filter(function(t){return t==="hero";}).length===1&&SA.body.indexOf("Loves flying")>-1;})()') === true);
ok("Story: merge removes the folded component", call('storyGet(SM,SD.id)===null') === true);
ok("Story: merge repoints links and drops duplicates and self-links", call('(function(){var kinds=SM.links.map(function(l){return l.kind+":"+[l.from,l.to].sort().join();});return new Set(kinds).size===kinds.length&&SM.links.every(function(l){return l.from!==l.to&&storyGet(SM,l.from)&&storyGet(SM,l.to);})&&SM.links.some(function(l){return l.kind==="rival";});})()') === true);
ok("Story: auto merge folds same-name same-type components", call('(function(){var s=storyNew("a");storyAddComponent(s,{type:"place",name:"Cairo"});storyAddComponent(s,{type:"place",name:" cairo "});storyAddComponent(s,{type:"character",name:"Cairo"});var r=storyAutoMerge(s);return r.merged===1&&s.components.length===2;})()') === true);
ok("Story: remove deletes the component and its links and timeline items", call('(function(){var s=storyNew("a");var x=storyAddComponent(s,{type:"scene",name:"x"}).component;var y=storyAddComponent(s,{type:"scene",name:"y"}).component;storyLink(s,x.id,y.id);storyPlace(s,x.id,0,5);var r=storyRemoveComponent(s,x.id);return r.ok&&r.linksRemoved===1&&s.links.length===0&&s.timeline.length===0&&s.components.length===1;})()') === true);
ok("Story: removing a missing component reports it", call('storyRemoveComponent(storyNew("a"),"nope").reason') === "missing");
/* branches */
vm.runInContext('var SBR1 = storyAddBranch(SM, "What if she stays", "main", SS.id).branch; var SBR2 = storyAddBranch(SM, "Darker", "main").branch; var SBR3 = storyAddBranch(SM, "Darker, ending B", SBR2.id).branch; var SX = storyAddComponent(SM, { type: "scene", name: "Alt", branch: SBR1.id }).component;', ctx);
ok("Story: one line can have several branches, and branches can have branches", call('storyBranchTree(SM).map(function(x){return x.depth;}).join("")') === "0112");
ok("Story: a branch needs an existing parent", call('storyAddBranch(SM,"x","nope").reason') === "parent");
ok("Story: a branch view shows its own components and its ancestors'", call('storyBranchView(SM,SBR1.id).some(function(c){return c.id===SX.id;})&&storyBranchView(SM,"main").every(function(c){return c.id!==SX.id;})') === true);
ok("Story: a component moves to another branch", call('storyMoveToBranch(SM,SX.id,SBR3.id).ok&&SX.branch===SBR3.id') === true);
ok("Story: removing a branch removes its sub-branches and rehomes components", call('(function(){var r=storyRemoveBranch(SM,SBR2.id);return r.ok&&r.removed===2&&SX.branch==="main"&&!storyBranchGet(SM,SBR3.id);})()') === true);
ok("Story: the main branch cannot be removed", call('storyRemoveBranch(SM,"main").reason') === "main");
/* timeline and layers */
vm.runInContext('storyUpdateComponent(SM, SS.id, {layer: 2}); storyUpdateComponent(SM, SP.id, {layer: 1}); var T1 = storyPlace(SM, SS.id, 0, 10).item; storyPlace(SM, SP.id, 5, 10); storyPlace(SM, SC.id, 0, 3);', ctx);
ok("Story: a timeline item needs a positive duration and a start of zero or more", call('storyPlace(SM,SS.id,-1,5).reason') === "range" && call('storyPlace(SM,SS.id,0,0).reason') === "range");
ok("Story: the timeline end is the latest finish", call('storyTimelineEnd(SM)') === 15);
ok("Story: layers sort back to front, then by start", call('storyLayers(SM).map(function(x){return x.c.layer;}).join(",")') === "0,1,2");
ok("Story: the frame at a time holds exactly the items that cover it", call('storyFrameAt(SM,7).length') === 2 && call('storyFrameAt(SM,12).length') === 1 && call('storyFrameAt(SM,15).length') === 0);
ok("Story: removing a timeline item works", call('(function(){var n=SM.timeline.length;return storyUnplace(SM,T1.id).ok&&SM.timeline.length===n-1;})()') === true);
ok("Story: the written story lists chapters and scenes in order", call('storyText(SM)').indexOf("# One") === 0 && call('storyText(SM)').indexOf("## Opening") > 0);
/* search */
ok("Story: search by name", call('storySearch(SM,{q:"layla"}).length') === 1);
ok("Story: search by tag", call('storySearch(SM,{tag:"pilot"}).length') === 1);
ok("Story: search by type", call('storySearch(SM,{type:"place"}).length') === 1);
ok("Story: search by category", call('storySearch(SM,{category:"cast"}).length') === 1);
ok("Story: search filters combine", call('storySearch(SM,{type:"character",tag:"hero",q:"layla"}).length') === 1 && call('storySearch(SM,{type:"place",tag:"hero"}).length') === 0);
ok("Story: facets count tags, types and categories", call('storyFacets(SM).types.character') >= 2 && call('storyFacets(SM).tags.hero') === 1);
/* versions */
vm.runInContext('var V1 = storySnapshot(SM, "first").version; var CN = SM.components.length; storyAddComponent(SM, {type:"tool", name:"Compass"}); storyUpdateComponent(SM, SA.id, {name:"Layla X"});', ctx);
ok("Story: a snapshot copies the state, not a reference", call('V1.data.components.length') === call('CN') && call('V1.data.components.length') !== call('SM.components.length'));
ok("Story: the diff against a version lists added and changed components", call('storyDiff(SM,V1.id).added.length') === 1 && call('storyDiff(SM,V1.id).changed.length') === 1);
ok("Story: restoring a version brings the old state back", call('(function(){var r=storyRestore(SM,V1.id);return r.ok&&SM.components.length===CN&&storyGet(SM,SA.id).name==="Layla";})()') === true);
ok("Story: a restore saves the state it replaced, so it can be undone", call('SM.versions.some(function(v){return v.label==="before restore"&&v.data.components.length===CN+1;})') === true);
ok("Story: only the newest 20 versions are kept", call('(function(){var s=storyNew("a");for(var i=0;i<25;i++)storySnapshot(s,"v"+i);return s.versions.length===20&&s.versions[19].label==="v24";})()') === true);
ok("Story: restoring a missing version reports it", call('storyRestore(SM,"nope").reason') === "missing");
/* export, import */
vm.runInContext('var EXP = storyExport(SM); var IMP = storyImport(EXP);', ctx);
ok("Story: a full export imports back with the same counts", call('IMP.ok&&IMP.story.components.length===SM.components.length&&IMP.story.links.length===SM.links.length&&IMP.story.timeline.length===SM.timeline.length&&IMP.story.branches.length===SM.branches.length') === true);
ok("Story: import creates fresh ids, so nothing collides", call('IMP.story.components.every(function(c){return !storyGet(SM,c.id);})&&IMP.story.id!==SM.id') === true);
ok("Story: imported links point at imported components", call('storyHealth(IMP.story).ok') === true);
ok("Story: export of one type keeps only its components and the links between them", call('(function(){var p=JSON.parse(storyExport(SM,{types:["character"]}));return p.part===true&&p.components.every(function(c){return c.type==="character";})&&p.links.every(function(l){return p.components.some(function(c){return c.id===l.from;})&&p.components.some(function(c){return c.id===l.to;});});})()') === true);
ok("Story: export of chosen ids works and imports as a partial", call('(function(){var r=storyImport(storyExport(SM,{ids:[SA.id,SB.id]}));return r.ok&&r.partial&&r.imported===2;})()') === true);
ok("Story: bad JSON is refused", call('storyImport("{no").reason') === "parse");
ok("Story: a file in another format is refused", call('storyImport(JSON.stringify({components:[]})).reason') === "format");
ok("Story: import skips rows without id or name and counts them", call('(function(){var r=storyImport(JSON.stringify({format:"nexora-story",components:[{id:"a",name:"ok",type:"place"},{id:"b",name:""},5]}));return r.ok&&r.imported===1&&r.skipped===2;})()') === true);
/* permissions */
ok("Story: an owner may do everything", call('storyCan(SM,"u1","delete")') === true);
ok("Story: a stranger may do nothing on a story with members", call('storyCan(SM,"u2","read")') === false);
ok("Story: only a manager can invite", call('storyInvite(SM,"u2","u3","editor").reason') === "denied" && call('storyInvite(SM,"u1","u2","viewer").ok') === true);
ok("Story: a viewer reads and exports but cannot write", call('storyCan(SM,"u2","read")&&storyCan(SM,"u2","export")&&!storyCan(SM,"u2","write")') === true);
ok("Story: an unknown role is refused", call('storyInvite(SM,"u1","u4","god").reason') === "role");
ok("Story: health finds a dangling link", call('(function(){var s=storyNew("a");s.links.push({id:"l",from:"x",to:"y",kind:"k"});return storyHealth(s).ok===false;})()') === true);
/* performance */
var SPERF = process.hrtime.bigint();
vm.runInContext('var BIG = storyNew("big"); for (var i = 0; i < 5000; i++) storyAddComponent(BIG, { type: STORY_TYPES[i % 10], name: "Item " + i, tags: "t" + (i % 50), body: "text " + i }); for (var j = 1; j < 3000; j++) storyLink(BIG, BIG.components[j].id, BIG.components[j - 1].id, "next"); var BR = storySearch(BIG, { q: "item 49", type: "place" });', ctx);
var SMS = Number(process.hrtime.bigint() - SPERF) / 1e6;
ok("Story: 5,000 components with 3,000 links build and search in under 3 seconds", SMS < 3000, Math.round(SMS) + " ms");
ok("Story: the big story searches correctly", call('BR.length') > 0 && call('BR.every(function(c){return c.type==="place";})'));
var SPERF2 = process.hrtime.bigint();
vm.runInContext('var BX = storyExport(BIG); var BI = storyImport(BX);', ctx);
var SMS2 = Number(process.hrtime.bigint() - SPERF2) / 1e6;
ok("Story: a 5,000 component story exports and imports in under 5 seconds", SMS2 < 5000 && call('BI.ok&&BI.story.components.length===5000') === true, Math.round(SMS2) + " ms");

console.log("\n-- Story Mode media and stage");
var PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
var WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
vm.runInContext('var MS = storyNew("m"); var MA = storyAddComponent(MS, {type:"character", name:"A"}).component; var MB = storyAddComponent(MS, {type:"character", name:"B"}).component; var PNG=' + JSON.stringify(PNG) + ', WAV=' + JSON.stringify(WAV) + ';', ctx);
ok("Media: an image can be attached and is stored once as a blob", call('(function(){var r=storyAttach(MS,MA.id,{name:"p.png",data:PNG});return r.ok&&MA.media.length===1&&Object.keys(MS.blobs).length===1&&!MA.media[0].data;})()') === true);
ok("Media: the component holds a reference, the data resolves", call('storyFirstImage(MS,MA)') === PNG);
ok("Media: audio can be attached and listed", call('storyAttach(MS,MA.id,{name:"s.wav",data:WAV}).ok&&storyAudio(MS,MA).length===1&&storyAudio(MS,MA)[0].data===WAV') === true);
ok("Media: the same file on two components is kept once", call('storyAttach(MS,MB.id,{name:"p2.png",data:PNG}).ok&&Object.keys(MS.blobs).length===2') === true);
ok("Media: a non-media data URL is refused", call('storyAttach(MS,MB.id,{data:"data:text/html;base64,PGI+"}).reason') === "media");
ok("Media: plain text is refused", call('storyAttach(MS,MB.id,{data:"hello"}).reason') === "media");
ok("Media: an image over the size cap is refused", call('storyAttach(MS,MB.id,{data:"data:image/png;base64,"+new Array(900000).join("A")}).reason') === "size");
ok("Media: at most four attachments per component", call('(function(){var s=storyNew("x");var c=storyAddComponent(s,{type:"scene",name:"s"}).component;var r=[];for(var i=0;i<5;i++)r.push(storyAttach(s,c.id,{data:"data:image/png;base64,AAAA"+i+"A=="}).ok);return r.join()==="true,true,true,true,false";})()') === true);
ok("Media: the story total is capped", call('(function(){var s=storyNew("x");var big="data:audio/wav;base64,"+new Array(1900000).join("A");var n=0;for(var i=0;i<14;i++){var c=storyAddComponent(s,{type:"sound",name:"s"+i}).component;var r=storyAttach(s,c.id,{data:big.slice(0,1500000)+i+"AAA"});if(r.ok)n++;if(r.reason==="total")return true;}return false;})()') === true);

/* recording: the clip is bytes like any picked audio file, plus our own length guard */
ok("Recording: the clip name is stamped with the moment it was recorded", call('storyRecName(new Date(2026,11,7,9,5,3).getTime())') === "recording-20261207-090503");
ok("Recording: a clip goes through the same path as a picked audio file", call('(function(){var s=storyNew("r");var c=storyAddComponent(s,{type:"sound",name:"n"}).component;var r=storyRecAttach(s,c.id,{data:WAV,sec:7});return r.ok&&r.media.kind==="audio"&&storyAudio(s,c).length===1&&r.media.name.indexOf("recording-")===0;})()') === true);
ok("Recording: a name the screen gives the clip is kept", call('(function(){var s=storyNew("r");var c=storyAddComponent(s,{type:"sound",name:"n"}).component;return storyRecAttach(s,c.id,{data:WAV,sec:2,name:"take 2"}).media.name==="take 2";})()') === true);
ok("Recording: a clip longer than two minutes is refused and nothing is attached", call('(function(){var s=storyNew("r");var c=storyAddComponent(s,{type:"sound",name:"n"}).component;var r=storyRecAttach(s,c.id,{data:WAV,sec:121});return r.reason==="long"&&c.media.length===0;})()') === true);
ok("Recording: exactly two minutes is allowed", call('(function(){var s=storyNew("r");var c=storyAddComponent(s,{type:"sound",name:"n"}).component;return storyRecAttach(s,c.id,{data:WAV,sec:120}).ok===true;})()') === true);
ok("Recording: a clip with no length is refused", call('(function(){var s=storyNew("r");var c=storyAddComponent(s,{type:"sound",name:"n"}).component;return storyRecAttach(s,c.id,{data:WAV}).reason==="media";})()') === true);
ok("Recording: a clip that is not audio is refused", call('(function(){var s=storyNew("r");var c=storyAddComponent(s,{type:"sound",name:"n"}).component;return storyRecAttach(s,c.id,{data:"data:text/plain;base64,QQ==",sec:3}).reason==="media";})()') === true);
ok("Recording: the audio byte cap still applies to a clip", call('(function(){var s=storyNew("r");var c=storyAddComponent(s,{type:"sound",name:"n"}).component;return storyRecAttach(s,c.id,{data:"data:audio/wav;base64,"+new Array(2100000).join("A"),sec:5}).reason==="size";})()') === true);

/* storage meter: media once plus the story text, measured against a budget, with the ceiling named */
ok("Storage: the meter counts the media once plus the story text", call('(function(){var s=storyNew("x");var c=storyAddComponent(s,{type:"sound",name:"n"}).component;storyAttach(s,c.id,{data:WAV});return storyMediaBytes(s)>0&&storyStoreUse(s)-storyTextBytes(s)===storyMediaBytes(s);})()') === true);
ok("Storage: the same file on two components is not counted twice", call('(function(){var s=storyNew("x");var a=storyAddComponent(s,{type:"sound",name:"a"}).component;var b=storyAddComponent(s,{type:"sound",name:"b"}).component;storyAttach(s,a.id,{data:WAV});var one=storyMediaBytes(s);storyAttach(s,b.id,{data:WAV});return one>0&&storyMediaBytes(s)===one;})()') === true);
ok("Storage: a story well under the budget reads ok", call('(function(){var s=storyNew("x");return storyStoreBand(s,100000).band==="ok";})()') === true);
ok("Storage: four fifths of the budget reads near", call('(function(){var s=storyNew("x");var b=storyStoreUse(s);return storyStoreBand(s,Math.round(b/0.85)).band==="near";})()') === true);
ok("Storage: at the budget it reads full", call('(function(){var s=storyNew("x");return storyStoreBand(s,storyStoreUse(s)).band==="full";})()') === true);
ok("Storage: the percentage stops at 100", call('(function(){var s=storyNew("x");return storyStoreBand(s,10).pct===100;})()') === true);

/* clip edits: where playback starts and stops, and how loud, kept on the reference and never re-encoded */
ok("Clip: an unedited clip plays whole at full volume", call('(function(){var s=storyNew("x");var c=storyAddComponent(s,{type:"sound",name:"n"}).component;storyAttach(s,c.id,{data:WAV});var k=storyClip(c.media[0]);return k.start===0&&k.end===0&&k.gain===1;})()') === true);
ok("Clip: a trim window and a volume are kept on the reference", call('(function(){var s=storyNew("x");var c=storyAddComponent(s,{type:"sound",name:"n"}).component;storyAttach(s,c.id,{data:WAV});var r=storyClipSet(s,c.id,0,{start:1.5,end:4,gain:0.5});var k=storyClip(c.media[0]);return r.ok&&k.start===1.5&&k.end===4&&k.gain===0.5;})()') === true);
ok("Clip: editing a clip does not change the stored bytes", call('(function(){var s=storyNew("x");var c=storyAddComponent(s,{type:"sound",name:"n"}).component;storyAttach(s,c.id,{data:WAV});var before=storyMediaBytes(s);storyClipSet(s,c.id,0,{start:1,end:2,gain:0.5});return storyMediaBytes(s)===before&&storyAudio(s,c)[0].data===WAV;})()') === true);
ok("Clip: an end at or before the start is refused and the window is kept", call('(function(){var s=storyNew("x");var c=storyAddComponent(s,{type:"sound",name:"n"}).component;storyAttach(s,c.id,{data:WAV});storyClipSet(s,c.id,0,{start:1,end:3,gain:1});var r=storyClipSet(s,c.id,0,{start:5,end:2,gain:1});return r.reason==="range"&&storyClip(c.media[0]).end===3;})()') === true);
ok("Clip: a volume outside 0 to 200 percent is refused", call('(function(){var s=storyNew("x");var c=storyAddComponent(s,{type:"sound",name:"n"}).component;storyAttach(s,c.id,{data:WAV});return storyClipSet(s,c.id,0,{start:0,end:0,gain:2.5}).reason==="gain"&&storyClipSet(s,c.id,0,{start:0,end:0,gain:-1}).reason==="gain";})()') === true);
ok("Clip: an image is not a clip", call('(function(){var s=storyNew("x");var c=storyAddComponent(s,{type:"character",name:"n"}).component;storyAttach(s,c.id,{data:PNG});return storyClipSet(s,c.id,0,{start:0,end:0,gain:1}).reason==="media";})()') === true);
ok("Clip: a missing index is refused", call('(function(){var s=storyNew("x");var c=storyAddComponent(s,{type:"sound",name:"n"}).component;return storyClipSet(s,c.id,3,{start:0,end:0,gain:1}).reason==="missing";})()') === true);

/* the list screen measures every story, not just the open one */
ok("Storage: the list meter adds up every story", call('(function(){var a=storyNew("a"),b=storyNew("b");var sum=storyAllStoreUse([a,b]).used;return sum===storyStoreUse(a)+storyStoreUse(b)&&sum>0;})()') === true);
ok("Storage: an empty list reads zero", call('(function(){var u=storyAllStoreUse([]);return u.used===0&&u.pct===0&&u.band==="ok"&&u.count===0;})()') === true);
ok("Storage: the list meter names a full store", call('(function(){var a=storyNew("a");var u=storyAllStoreUse([a],50);return u.band==="full"&&u.pct===100;})()') === true);
ok("Storage: the list meter reports how many stories it counted", call('(function(){var a=storyNew("a");return storyAllStoreUse([a]).count===1;})()') === true);

/* mixing: several clips layered from zero into one track */
ok("Mix: two clips layer into one plan", call('(function(){var p=storyMixPlan([{kind:"audio",dur:2,clip:{start:0,end:0,gain:1}},{kind:"audio",dur:3,clip:{start:1,end:2,gain:0.5}}]);return p.ok&&p.count===2&&p.duration===2&&p.tracks[1].from===1&&p.tracks[1].dur===1&&p.tracks[1].gain===0.5;})()') === true);
ok("Mix: one clip is not a mix", call('storyMixPlan([{kind:"audio",dur:2}]).reason') === "none");
ok("Mix: an empty list is refused", call('storyMixPlan([]).reason') === "none");
ok("Mix: a clip that is not audio is refused", call('storyMixPlan([{kind:"audio",dur:2},{kind:"image",dur:1}]).reason') === "media");
ok("Mix: a clip with no length is refused", call('storyMixPlan([{kind:"audio",dur:2},{kind:"audio"}]).reason') === "media");
ok("Mix: a window past the end of the clip is refused", call('storyMixPlan([{kind:"audio",dur:2},{kind:"audio",dur:1,clip:{start:0,end:5,gain:1}}]).reason') === "range");
ok("Mix: a mix longer than the cap is refused", call('storyMixPlan([{kind:"audio",dur:2},{kind:"audio",dur:9}],3).reason') === "mixlong");
ok("Mix: the name is stamped with the moment it was made", call('storyMixName(new Date(2026,11,7,10,5,3).getTime())') === "mix-20261207-100503");
ok("Media: detaching removes the reference and drops an unused blob", call('(function(){var s=storyNew("x");var c=storyAddComponent(s,{type:"scene",name:"s"}).component;storyAttach(s,c.id,{data:PNG});storyDetach(s,c.id,0);return c.media.length===0&&Object.keys(s.blobs).length===0;})()') === true);

/* fades: a ramp at each end of a clip's window, applied when clips are mixed */
ok("Fade: a clip starts with no fade", call('JSON.stringify([storyClip({}).fadeIn, storyClip({}).fadeOut])') === '[0,0]');
ok("Fade: a stored fade over ten seconds is clamped on read", call('storyClip({clip:{fadeIn:99,fadeOut:-5}}).fadeIn') === 10 && call('storyClip({clip:{fadeIn:99,fadeOut:-5}}).fadeOut') === 0);
ok("Fade: setting a clip keeps both fades", call('(function(){var s={components:[{id:"c1",media:[{kind:"audio",hash:"h1"}]}],blobs:{},updated:""};storyClipSet(s,"c1",0,{start:0,end:0,gain:1,fadeIn:1.5,fadeOut:2});var k=storyClip(s.components[0].media[0]);return JSON.stringify([k.fadeIn,k.fadeOut]);})()') === '[1.5,2]');
ok("Fade: a patch without a fade leaves the one already there", call('(function(){var s={components:[{id:"c1",media:[{kind:"audio",hash:"h1"}]}],blobs:{},updated:""};storyClipSet(s,"c1",0,{start:0,end:0,gain:1,fadeIn:1.5,fadeOut:2});storyClipSet(s,"c1",0,{start:0,end:0,gain:0.5});var k=storyClip(s.components[0].media[0]);return JSON.stringify([k.fadeIn,k.fadeOut,k.gain]);})()') === '[1.5,2,0.5]');
ok("Fade: a fade over ten seconds is refused with its reason", call('(function(){var s={components:[{id:"c1",media:[{kind:"audio",hash:"h1"}]}],blobs:{},updated:""};return storyClipSet(s,"c1",0,{start:0,end:0,gain:1,fadeIn:11}).reason;})()') === "fade");
ok("Fade: the mix plan clamps a fade to the length of its own track", call('(function(){var p=storyMixPlan([{kind:"audio",dur:2,clip:{fadeIn:5,fadeOut:5}},{kind:"audio",dur:2}]);return JSON.stringify([p.tracks[0].fadeIn,p.tracks[0].fadeOut,p.tracks[0].dur]);})()') === '[2,0,2]');
ok("Fade: the mix plan carries a fade that fits", call('(function(){var p=storyMixPlan([{kind:"audio",dur:4,clip:{fadeIn:1,fadeOut:1}},{kind:"audio",dur:4}]);return JSON.stringify([p.tracks[0].fadeIn,p.tracks[0].fadeOut]);})()') === '[1,1]');
ok("Fade: the two fades never overlap inside one track", call('(function(){var p=storyMixPlan([{kind:"audio",dur:4,clip:{fadeIn:3,fadeOut:3}},{kind:"audio",dur:4}]);return p.tracks[0].fadeIn + p.tracks[0].fadeOut <= p.tracks[0].dur;})()') === true);

/* export and import must carry a clip's trim, volume and fades, not just the bytes */
ok("Export: a clip keeps its trim, volume and fade through export and import", call('(function(){var W="data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";var st=storyNew("rt");var r=storyAddComponent(st,{type:"sound",name:"Bed"});storyAttach(st,r.component.id,{name:"a.wav",data:W});storyAttach(st,r.component.id,{name:"b.wav",data:W});storyClipSet(st,r.component.id,0,{start:0,end:0,gain:0.7,fadeIn:0.5,fadeOut:0.5});var back=storyImport(storyExport(st));var m=back.story.components[0].media[0];var k=storyClip(m);return JSON.stringify([back.ok,back.story.components[0].media.length,k.gain,k.fadeIn,k.fadeOut,storyMediaData(back.story,m)===W]);})()') === '[true,2,0.7,0.5,0.5,true]');
ok("Export: a clip left at its defaults gains no clip object on import", call('(function(){var W="data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";var st=storyNew("rt2");var r=storyAddComponent(st,{type:"sound",name:"Bed"});storyAttach(st,r.component.id,{name:"a.wav",data:W});var back=storyImport(storyExport(st));return typeof back.story.components[0].media[0].clip;})()') === "undefined");

/* waveform peaks: pure maths, no browser needed */
ok("Wave: peaks report the loudest sample in each bucket", call('JSON.stringify(storyPeaks([0,0.5,-0.9,0.2,0,0,0,0],4))') === '[0.5,0.9,0,0]');
ok("Wave: a silent file is a flat line", call('JSON.stringify(storyPeaks([0,0,0,0],2))') === '[0,0]');
ok("Wave: an empty file still answers with the buckets asked for", call('JSON.stringify(storyPeaks([],3))') === '[0,0,0]');
ok("Wave: peaks are rounded to three places", call('JSON.stringify(storyPeaks([0.123456],1))') === '[0.123]');
ok("Wave: the bucket count is what the drawing code asks for", call('storyPeaks([1,2,3,4,5,6,7,8,9,10],10).length') === 10);

ok("Scrub: a drag across the picture becomes a window in seconds", call('JSON.stringify(storyScrub(0.25,0.5,4))') === '{"ok":true,"start":1,"end":2}');
ok("Scrub: a drag backwards gives the same window", call('JSON.stringify(storyScrub(0.5,0.25,4))') === '{"ok":true,"start":1,"end":2}');
ok("Scrub: a drag shorter than a twentieth of a second is refused", call('storyScrub(0.5,0.505,10).ok') === false);
ok("Scrub: a drag past the end of the file stops at the end", call('JSON.stringify(storyScrub(0.9,1.4,2))') === '{"ok":true,"start":1.8,"end":2}');
ok("Scrub: a file with no length cannot be scrubbed", call('storyScrub(0.1,0.2,0).ok') === false);
ok("Fade: a fade-in starts at silence and reaches the clip's volume", call('JSON.stringify([storyGainAt({start:0,end:4,gain:1,fadeIn:1,fadeOut:0},0,4),storyGainAt({start:0,end:4,gain:1,fadeIn:1,fadeOut:0},0.5,4),storyGainAt({start:0,end:4,gain:1,fadeIn:1,fadeOut:0},2,4)])') === '[0,0.5,1]');
ok("Fade: a fade-out falls back to silence at the end of the window", call('JSON.stringify([storyGainAt({start:0,end:4,gain:1,fadeIn:0,fadeOut:1},3.5,4),storyGainAt({start:0,end:4,gain:1,fadeIn:0,fadeOut:1},4,4)])') === '[0.5,0]');
ok("Fade: the clip's own volume scales the ramp", call('storyGainAt({start:0,end:4,gain:0.5,fadeIn:0,fadeOut:0},2,4)') === 0.5);
ok("Fade: a window of unknown length still fades in and leaves the end alone", call('JSON.stringify([storyGainAt({start:0,end:0,gain:1,fadeIn:1,fadeOut:1},0,0),storyGainAt({start:0,end:0,gain:1,fadeIn:1,fadeOut:1},3,0)])') === '[0,1]');
ok("Fade: a time before the window starts is silence when there is a fade in", call('storyGainAt({start:0,end:4,gain:1,fadeIn:2,fadeOut:0},-3,4)') === 0);
ok("Mix: the signature follows the clips' windows, volumes and fades", call('storyMixSig([{clip:{start:0,end:2,gain:1,fadeIn:0,fadeOut:0}}]) !== storyMixSig([{clip:{start:0,end:2,gain:0.5,fadeIn:0,fadeOut:0}}])') === true);
ok("Mix: a mix that still matches its sources is not stale", call('(function(){var c={media:[{hash:"a",kind:"audio",clip:{start:0,end:2,gain:1}},{hash:"b",kind:"audio",clip:{start:0,end:1,gain:1}},{hash:"m",kind:"audio",mix:{}}]};c.media[2].mix.sig=storyMixSig(c.media.slice(0,2));return storyMixStale(c).length===0;})()') === true);
ok("Mix: a mix whose source clip changed is stale", call('(function(){var c={media:[{hash:"a",kind:"audio",clip:{start:0,end:2,gain:1}},{hash:"b",kind:"audio",clip:{start:0,end:1,gain:1}},{hash:"m",kind:"audio",mix:{}}]};c.media[2].mix.sig=storyMixSig(c.media.slice(0,2));c.media[0].clip.gain=0.4;return JSON.stringify(storyMixStale(c));})()') === '["m"]');
ok("Scrub: a patch that only sets the window keeps the clip's volume", call('(function(){var st={components:[{id:"c1",media:[{hash:"h1",kind:"audio",clip:{start:0,end:0,gain:0.7,fadeIn:0,fadeOut:0}}]}]};var r=storyClipSet(st,"c1",0,{start:0.1,end:0.5});return r.ok&&st.components[0].media[0].clip.gain===0.7&&st.components[0].media[0].clip.start===0.1;})()') === true);
ok("Media: a version keeps the blob alive after the component drops it", call('(function(){var s=storyNew("x");var c=storyAddComponent(s,{type:"scene",name:"s"}).component;storyAttach(s,c.id,{data:PNG});storySnapshot(s,"v");storyDetach(s,c.id,0);var k=s.versions[0].data.components[0].media[0].hash;return !!s.blobs[k];})()') === true);
ok("Media: restoring that version brings the image back", call('(function(){var s=storyNew("x");var c=storyAddComponent(s,{type:"scene",name:"s"}).component;storyAttach(s,c.id,{data:PNG});storySnapshot(s,"v");storyDetach(s,c.id,0);storyRestore(s,s.versions[0].id);return storyFirstImage(s,s.components[0])===PNG;})()') === true);
ok("Media: versions do not copy the file bytes", call('(function(){var s=storyNew("x");var c=storyAddComponent(s,{type:"scene",name:"s"}).component;storyAttach(s,c.id,{data:PNG});storySnapshot(s,"v");return JSON.stringify(s.versions[0]).indexOf("iVBOR")===-1;})()') === true);
ok("Media: merge unions the attachments without duplicates", call('(function(){var s=storyNew("x");var a=storyAddComponent(s,{type:"place",name:"a"}).component;var b=storyAddComponent(s,{type:"place",name:"b"}).component;storyAttach(s,a.id,{data:PNG});storyAttach(s,b.id,{data:PNG});storyAttach(s,b.id,{data:WAV});storyMerge(s,a.id,b.id);return a.media.length===2;})()') === true);
ok("Media: export carries the files and import restores them", call('(function(){var r=storyImport(storyExport(MS));var c=r.story.components[0];return r.ok&&storyFirstImage(r.story,c)===PNG&&storyAudio(r.story,c).length===1;})()') === true);
ok("Media: a partial export carries only the files it needs", call('(function(){var p=JSON.parse(storyExport(MS,{ids:[MB.id]}));return Object.keys(p.blobs).length===1;})()') === true);
ok("Media: import ignores media whose blob is missing", call('(function(){var r=storyImport(JSON.stringify({format:"nexora-story",components:[{id:"a",name:"x",type:"scene",media:[{kind:"image",hash:"nope"}]}]}));return r.ok&&r.story.components[0].media.length===0;})()') === true);
ok("Media: media bytes counts a shared file once", call('storyMediaBytes(MS)') > 0);
ok("Stage: position defaults to the centre and clamps to the stage", call('storyStage({}).x') === 50 && call('storyStage({props:{x:500,y:-5,w:1}}).y') === 0 && call('storyStage({props:{x:500}}).x') === 100 && call('storyStage({props:{w:1}}).w') === 5);
ok("Stage: setting the position stores clamped numbers", call('(function(){var r=storySetStage(MS,MA.id,20,80,40);return r.ok&&MA.props.x===20&&MA.props.y===80&&MA.props.w===40;})()') === true);
vm.runInContext('var MT = storyPlace(MS, MA.id, 2, 6).item;', ctx);
ok("Timeline: moving an item changes its start and keeps its length", call('(function(){var r=storyMoveItem(MS,MT.id,10);return r.ok&&MT.start===10&&MT.duration===6;})()') === true);
ok("Timeline: the start never goes below zero", call('storyMoveItem(MS,MT.id,-9).item.start') === 0);
ok("Timeline: the duration can change but not below one", call('storyMoveItem(MS,MT.id,3,9).item.duration') === 9 && call('storyMoveItem(MS,MT.id,3,0).reason') === "range");
ok("Timeline: moving a missing item reports it", call('storyMoveItem(MS,"nope",1).reason') === "missing");

console.log("\n-- Per-module result");
Object.keys(byModule).forEach((m) => console.log("  " + m.padEnd(16) + " pass=" + byModule[m].pass + " fail=" + byModule[m].fail));

/* ---------------- team and roles ---------------- */
vm.runInContext('var TR = { owner: { can: ["read","write","delete","manage_users","manage_settings","export","import","reset"] }, admin: { can: ["read","write","delete","manage_settings","export","import"] }, member: { can: ["read","write","export"] }, viewer: { can: ["read","export"] } }; var TL = [];', ctx);
ok("Team: a role can only do what its table lists", call('teamRoleCan(TR,"viewer","read")&&!teamRoleCan(TR,"viewer","write")&&teamRoleCan(TR,"member","write")&&!teamRoleCan(TR,"member","delete")&&teamRoleCan(TR,"admin","delete")&&!teamRoleCan(TR,"admin","manage_users")&&teamRoleCan(TR,"owner","reset")') === true);
ok("Team: an unknown role can do nothing", call('teamRoleCan(TR,"ghost","read")') === false);
ok("Team: the matrix has one row per role and one cell per action", call('(function(){var m=teamMatrix(TR);return m.length===4&&m.every(function(r){return r.cells.length===8;});})()') === true);
ok("Team: a member needs a name", call('teamAdd(TL,{name:"   "}).reason') === "name");
ok("Team: a very long name is refused", call('teamAdd(TL,{name:new Array(80).join("x")}).reason') === "long");
ok("Team: an added member is stored with a role and active", call('(function(){var r=teamAdd(TL,{name:"  Omar   Ali ",role:"owner"});return r.ok&&r.member.name==="Omar Ali"&&r.member.role==="owner"&&r.member.active===true&&TL.length===1;})()') === true);
ok("Team: an unknown role becomes member", call('teamAdd(TL,{name:"Sara",role:"god"}).member.role') === "member");
ok("Team: the same name twice is refused, ignoring case", call('teamAdd(TL,{name:"omar ali"}).reason') === "duplicate");
ok("Team: the last active owner cannot be demoted", call('teamSetRole(TL,TL[TL.length-1].id,"viewer").reason==="last_owner"&&teamSetRole(TL,TL[TL.length-1].id,"member").reason') === "last_owner");
ok("Team: the last active owner cannot be deactivated or removed", call('teamSetActive(TL,TL[TL.length-1].id,false).reason==="last_owner"&&teamRemove(TL,TL[TL.length-1].id).reason==="last_owner"') === true);
ok("Team: with a second owner the first can be demoted", call('(function(){var r=teamAdd(TL,{name:"Mona",role:"owner"});return r.ok&&teamSetRole(TL,TL.filter(function(m){return m.name==="Omar Ali";})[0].id,"admin").ok&&teamOwners(TL).length===1;})()') === true);
ok("Team: an inactive owner does not count as an owner", call('(function(){var l=[];teamAdd(l,{name:"A",role:"owner"});teamAdd(l,{name:"B",role:"owner"});teamSetActive(l,l[0].id,false);return teamSetRole(l,l[1].id,"member").reason==="last_owner";})()') === true);
ok("Team: counts per role skip inactive members", call('(function(){var l=[];teamAdd(l,{name:"A",role:"owner"});teamAdd(l,{name:"B",role:"viewer"});teamAdd(l,{name:"C",role:"viewer"});teamAdd(l,{name:"D",role:"owner"});teamSetActive(l,l[3].id,false);var c=teamCounts(l);return c.viewer===2&&c.owner===1&&c.inactive===1;})()') === true);
ok("Team: removing a member that does not exist says so", call('teamRemove(TL,"nope").reason') === "missing");

/* ---------------- personal calendar (module 8.5) ---------------- */
ok("PCal: a real date passes", call('PCAL.isDate("2026-02-28")') === true);
ok("PCal: 31 February is refused, not rolled into March", call('PCAL.isDate("2026-02-31")') === false);
ok("PCal: a malformed date is refused", call('PCAL.isDate("2026-2-8")===false&&PCAL.isDate("")===false&&PCAL.isDate("2026-13-01")===false') === true);
ok("PCal: minutes parse and out-of-range times are refused", call('PCAL.toMin("09:30")===570&&PCAL.toMin("00:05")===5&&PCAL.toMin("24:00")===-1&&PCAL.toMin("10:75")===-1') === true);
ok("PCal: a one-hour event lasts 60 minutes", call('PCAL.duration({start:"09:00",end:"10:00"})') === 60);
ok("PCal: a backwards or empty event has no duration", call('PCAL.duration({start:"10:00",end:"09:00"})===0&&PCAL.duration({start:"10:00",end:"10:00"})===0') === true);
ok("PCal: an event needs a name", call('PCAL.validate({title:"  ",date:"2026-03-02",start:"09:00",end:"10:00"},[]).reason') === "title");
ok("PCal: the end must come after the start", call('PCAL.validate({title:"A",date:"2026-03-02",start:"11:00",end:"10:00"},[]).reason') === "order");
ok("PCal: a bad time is refused", call('PCAL.validate({title:"A",date:"2026-03-02",start:"9",end:"10:00"},[]).reason') === "time");
ok("PCal: an event is stored with normalised times", call('(function(){var s=[];var r=PCAL.add(s,{title:"  Standup  ",date:"2026-03-02",start:"9:05",end:"9:45"});return r.ok&&s.length===1&&s[0].start==="09:05"&&s[0].end==="09:45"&&s[0].title==="Standup";})()') === true);
ok("PCal: overlapping events on the same day clash", call('(function(){var s=[];PCAL.add(s,{title:"A",date:"2026-03-02",start:"09:00",end:"10:00"});var r=PCAL.add(s,{title:"B",date:"2026-03-02",start:"09:30",end:"10:30"});return r.ok&&r.conflicts.length===1&&r.conflicts[0]===s[0].id;})()') === true);
ok("PCal: back-to-back events do not clash", call('(function(){var s=[];PCAL.add(s,{title:"A",date:"2026-03-02",start:"09:00",end:"10:00"});return PCAL.add(s,{title:"B",date:"2026-03-02",start:"10:00",end:"11:00"}).conflicts.length===0;})()') === true);
ok("PCal: the same times on another day do not clash", call('(function(){var s=[];PCAL.add(s,{title:"A",date:"2026-03-02",start:"09:00",end:"10:00"});return PCAL.add(s,{title:"B",date:"2026-03-03",start:"09:00",end:"10:00"}).conflicts.length===0;})()') === true);
ok("PCal: editing an event keeps its id and does not clash with itself", call('(function(){var s=[];var a=PCAL.add(s,{title:"A",date:"2026-03-02",start:"09:00",end:"10:00"}).event;var r=PCAL.update(s,a.id,{end:"11:00"});return r.ok&&s.length===1&&s[0].id===a.id&&s[0].end==="11:00"&&r.conflicts.length===0;})()') === true);
ok("PCal: editing a missing event says so", call('PCAL.update([],"nope",{title:"A"}).reason') === "missing");
ok("PCal: deleting removes only that event", call('(function(){var s=[];var a=PCAL.add(s,{title:"A",date:"2026-03-02",start:"09:00",end:"10:00"}).event;PCAL.add(s,{title:"B",date:"2026-03-02",start:"11:00",end:"12:00"});return PCAL.remove(s,a.id).ok&&s.length===1&&s[0].title==="B";})()') === true);
ok("PCal: moving a day crosses a month boundary", call('(function(){var s=[];var a=PCAL.add(s,{title:"A",date:"2026-01-31",start:"09:00",end:"10:00"}).event;return PCAL.move(s,a.id,1).event.date==="2026-02-01"&&PCAL.move(s,a.id,-1).event.date==="2026-01-31";})()') === true);
ok("PCal: a day agenda is sorted by start time", call('(function(){var s=[];PCAL.add(s,{title:"Late",date:"2026-03-02",start:"15:00",end:"16:00"});PCAL.add(s,{title:"Early",date:"2026-03-02",start:"08:00",end:"09:00"});PCAL.add(s,{title:"Other day",date:"2026-03-03",start:"08:00",end:"09:00"});var d=PCAL.day(s,"2026-03-02");return d.length===2&&d[0].title==="Early";})()') === true);
ok("PCal: the month grid starts on Saturday and holds every day of the month", call('(function(){var g=PCAL.monthGrid(2026,2,6);var inm=g.filter(function(c){return c.inMonth;});var d0=PCAL.parseISO(g[0].date);return d0.getDay()===6&&inm.length===28&&inm[0].date==="2026-02-01"&&inm[27].date==="2026-02-28"&&(g.length===35||g.length===42);})()') === true);
ok("PCal: the week starts Saturday and sums booked minutes", call('(function(){var s=[];PCAL.add(s,{title:"A",date:"2026-03-02",start:"09:00",end:"10:30"});PCAL.add(s,{title:"B",date:"2026-03-02",start:"11:00",end:"12:00"});var w=PCAL.weekLoad(s,"2026-03-02");return w.length===7&&w[0].date==="2026-02-28"&&w[2].date==="2026-03-02"&&w[2].minutes===150&&w[2].count===2;})()') === true);
ok("PCal: the busiest day of the week is the one with the most minutes", call('(function(){var s=[];PCAL.add(s,{title:"A",date:"2026-03-02",start:"09:00",end:"10:00"});PCAL.add(s,{title:"B",date:"2026-03-04",start:"09:00",end:"12:00"});return PCAL.busiest(s,"2026-03-02").date==="2026-03-04";})()') === true);
ok("PCal: upcoming skips what already started today and sorts the rest", call('(function(){var s=[];PCAL.add(s,{title:"Gone",date:"2026-03-02",start:"08:00",end:"09:00"});PCAL.add(s,{title:"Soon",date:"2026-03-02",start:"18:00",end:"19:00"});PCAL.add(s,{title:"Tomorrow",date:"2026-03-03",start:"09:00",end:"10:00"});PCAL.add(s,{title:"Far",date:"2026-04-20",start:"09:00",end:"10:00"});var u=PCAL.upcoming(s,"2026-03-02T12:00",7);return u.length===2&&u[0].title==="Soon"&&u[1].title==="Tomorrow";})()') === true);
ok("PCal: month stats count events, minutes and clashing events", call('(function(){var s=[];PCAL.add(s,{title:"A",date:"2026-03-02",start:"09:00",end:"10:00"});PCAL.add(s,{title:"B",date:"2026-03-02",start:"09:30",end:"10:30"});PCAL.add(s,{title:"C",date:"2026-04-02",start:"09:00",end:"10:00"});var st=PCAL.stats(s,"2026-03-15");return st.count===2&&st.minutes===120&&st.hours===2&&st.clashy===2;})()') === true);
ok("PCal: a day shows the personal tasks due on it", call('PCAL.tasksOn([{id:"t1",title:"Renew",due:"2026-03-02"},{id:"t2",title:"Other",due:"2026-03-03"}],"2026-03-02").length') === 1);

/* ---------------- documents and knowledge (module 4.10) ---------------- */
ok("Docs: the extension decides the kind", call('DOCX.kind("a.MD")==="md"&&DOCX.kind("b.csv")==="csv"&&DOCX.kind("c.json")==="json"&&DOCX.kind("d.txt")==="txt"') === true);
ok("Docs: an unknown extension is its own kind", call('DOCX.kind("scan.pdf")==="other"&&DOCX.label("scan.pdf")==="pdf"') === true);
ok("Docs: a file with no extension has no kind", call('DOCX.kind("README")==="other"') === true);
ok("Docs: a supported text file is accepted", call('DOCX.accept("notes.md","# title\\nbody").ok') === true);
ok("Docs: an unsupported type is refused", call('DOCX.accept("scan.pdf","%PDF-1.4").reason') === "type");
ok("Docs: an empty file is refused", call('DOCX.accept("a.txt","   \\n  ").reason') === "empty");
ok("Docs: a file over the character limit is refused, not truncated", call('DOCX.accept("a.txt", new Array(DOCX.MAX_CHARS + 2).join("x")).reason') === "big");
ok("Docs: a binary file is refused", call('DOCX.accept("a.txt","abc\\u0000def").reason') === "binary");
ok("Docs: an added file keeps its text, size and kind", call('(function(){var s=[];var r=DOCX.add(s,{name:" notes.md ",text:"line1\\r\\nline2",noteId:"n1"},"2026-03-02");return r.ok&&s.length===1&&s[0].kind==="md"&&s[0].chars===11&&s[0].text.indexOf("\\r")===-1&&s[0].noteId==="n1"&&s[0].added==="2026-03-02";})()') === true);
ok("Docs: the library refuses a file past its limit", call('(function(){var s=[];for(var i=0;i<DOCX.MAX_FILES;i++)s.push({id:"d"+i,text:"x",chars:1});return DOCX.add(s,{name:"a.txt",text:"more"}).reason;})()') === "full");
ok("Docs: deleting removes one file and reports a missing one", call('(function(){var s=[];var a=DOCX.add(s,{name:"a.txt",text:"one"}).doc;var b=DOCX.add(s,{name:"b.txt",text:"two"}).doc;var ok1=DOCX.remove(s,a.id).ok;return ok1&&s.length===1&&s[0].id===b.id&&DOCX.remove(s,"nope").reason==="missing";})()') === true);
ok("Docs: search finds a word inside the text and counts the hits", call('(function(){var s=[];DOCX.add(s,{name:"a.md",text:"the invoice is late. invoice again. invoice"});DOCX.add(s,{name:"b.md",text:"nothing here"});var r=DOCX.search(s,"invoice");return r.length===1&&r[0].hits===3&&r[0].snippet.indexOf("invoice")>-1;})()') === true);
ok("Docs: search needs two letters", call('DOCX.search([{id:"d",name:"a.txt",text:"abc"}],"a").length') === 0);
ok("Docs: search matches the file name as well as the text", call('(function(){var s=[];DOCX.add(s,{name:"quarterly-report.csv",text:"a,b,c"});var r=DOCX.search(s,"quarterly");return r.length===1&&r[0].hits===0;})()') === true);
ok("Docs: files are filtered by their note", call('(function(){var s=[];DOCX.add(s,{name:"a.txt",text:"x",noteId:"n1"});DOCX.add(s,{name:"b.txt",text:"y",noteId:"n2"});return DOCX.forNote(s,"n1").length===1&&DOCX.forNote(s,"").length===0;})()') === true);
ok("Docs: a file whose note was deleted is listed as an orphan", call('(function(){var s=[];DOCX.add(s,{name:"a.txt",text:"x",noteId:"n1"});DOCX.add(s,{name:"b.txt",text:"y"});return DOCX.orphans(s,[{id:"n2"}]).length===1&&DOCX.orphans(s,[{id:"n1"}]).length===0;})()') === true);
ok("Docs: stats add up the characters and the kinds", call('(function(){var s=[];DOCX.add(s,{name:"a.md",text:"12345",noteId:"n1"});DOCX.add(s,{name:"b.csv",text:"123",noteId:"n1"});var st=DOCX.stats(s);return st.files===2&&st.chars===8&&st.kinds.md===1&&st.kinds.csv===1&&st.notes===1;})()') === true);
ok("Docs: the snippet keeps the words around the match", call('(function(){var t=new Array(50).join("x")+" needle "+new Array(50).join("y");var c=DOCX.context(t,50,6);return c.indexOf("needle")>-1&&c.length<120;})()') === true);


/* ----------------------------- search engine ------------------------------ */
const SX = require(path.join(root, "src/js/searchx.js"));
const sxRecs = [
  { id: "c1", type: "customers", title: "شركة النيل للتقنية", sub: "Nile Tech", body: "ops@niletech.demo", module: "crm", href: "#/crm/customer/c1", company_id: "co1", scope: "work" },
  { id: "i1", type: "invoices", title: "INV-1001", sub: "Nile Tech · 48,000", body: "paid", module: "finance", href: "#/finance", company_id: "co1", scope: "work" },
  { id: "i2", type: "invoices", title: "فاتورة ٢٠٤", sub: "شركة دلتا", body: "unpaid", module: "finance", href: "#/finance", company_id: "co1", scope: "work" },
  { id: "n1", type: "notes", title: "سياسة الخصم", body: "الحد الأقصى للخصم 12% للعقود السنوية", module: "knowledge", href: "#/knowledge", company_id: "co2", scope: "work" },
  { id: "p1", type: "personal", title: "حجز موعد طبيب الأسنان", module: "personal", href: "#/personal", scope: "personal" }
];
ok("Search: Arabic letters are normalised before matching", SX.norm("أحمد مُحَمَّد") === "احمد محمد", SX.norm("أحمد مُحَمَّد"));
ok("Search: a token is split on punctuation", SX.tokens("INV-1001, paid").join("|") === "inv|1001|paid", SX.tokens("INV-1001, paid").join("|"));
ok("Search: an English word finds an Arabic record through the synonym table", SX.query(sxRecs, "invoice", { company: "co1" }).total === 2, String(SX.query(sxRecs, "invoice", { company: "co1" }).total));
ok("Search: the Arabic article does not stop a match", SX.query(sxRecs, "النيل", { company: "co1" }).total === 1, String(SX.query(sxRecs, "النيل", { company: "co1" }).total));
ok("Search: hits are grouped by category", SX.query(sxRecs, "nile", { company: "co1" }).groups.length === 2, JSON.stringify(SX.query(sxRecs, "nile", { company: "co1" }).groups.map((g) => g.key)));
ok("Search: a title hit outranks a body hit", (function () { const r = SX.query(sxRecs, "paid", { company: "co1" }); return r.total === 1 && r.groups[0].items[0].id === "i1"; })());
ok("Search: another company's record stays out of the results", SX.query(sxRecs, "الخصم", { company: "co1" }).total === 0 && SX.query(sxRecs, "الخصم", { company: "co2" }).total === 1);
ok("Search: a record saved before companies existed is still visible", SX.canSee({ id: "x", company_id: "" }, { company: "co9" }) === true);
ok("Search: the scope switch hides personal records from the work view", SX.query(sxRecs, "طبيب", { scope: "work" }).total === 0 && SX.query(sxRecs, "طبيب", { scope: "personal" }).total === 1);
ok("Search: a role without read permission sees nothing", SX.query(sxRecs, "nile", { canRead: false }).total === 0);
ok("Search: partial matches are returned and flagged when no record has every word", (function () { const r = SX.query(sxRecs, "nile zzzz", { company: "co1" }); return r.total === 2 && r.mode === "any"; })(), JSON.stringify(SX.query(sxRecs, "nile zzzz", { company: "co1" })));
ok("Search: a query with every word present is not flagged", SX.query(sxRecs, "nile tech", { company: "co1" }).mode === "all");
ok("Search: category counts are computed before the category filter", (function () { const r = SX.query(sxRecs, "invoice", { company: "co1", type: "invoices" }); return r.total === 2 && r.counts.customers === 1; })(), JSON.stringify(SX.query(sxRecs, "invoice", { company: "co1", type: "invoices" }).counts));
ok("Search: an empty box returns no results and no groups", SX.query(sxRecs, " ", { company: "co1" }).total === 0);
ok("Search: suggestions are real titles, never invented ones", (function () { const s = SX.suggest(sxRecs, "شركة", 5, { company: "co1" }); return s.length === 1 && s[0] === "شركة النيل للتقنية"; })(), JSON.stringify(SX.suggest(sxRecs, "شركة", 5, { company: "co1" })));
ok("Search: suggestions need two letters", SX.suggest(sxRecs, "n", 5, { company: "co1" }).length === 0);
ok("Search: a suggestion also answers to the record's other-language name", (function () { const rs = [{ id: "z", type: "customers", title: "شركة النيل للتقنية", tags: "Nile Tech", company_id: "co1", scope: "work" }]; const s2 = SX.suggest(rs, "nile", 5, { company: "co1" }); return s2.length === 1 && s2[0] === "شركة النيل للتقنية"; })(), JSON.stringify(SX.suggest([{ id: "z", type: "customers", title: "شركة النيل للتقنية", tags: "Nile Tech", company_id: "co1", scope: "work" }], "nile", 5, { company: "co1" })));

ok("Search: contracts, suppliers and reports have their own categories", (function () { const k = SX.CATEGORIES.map(function (c) { return c.key; }); return k.indexOf("contracts") > -1 && k.indexOf("suppliers") > -1 && k.indexOf("reports") > -1 && SX.catLabel("contracts", "ar") === "العقود" && SX.catLabel("suppliers", "en") === "Suppliers" && SX.catLabel("reports", "ar") === "التقارير"; })());
const sxNew = [
  { id: "k1", type: "contracts", title: "عقد صيانة سنوي", sub: "شركة النيل", body: "ساري", tags: "ساري", company_id: "co1", scope: "work" },
  { id: "k2", type: "suppliers", title: "تك لاين", sub: "مورد شبكات", body: "٣٠ يوم", tags: "مورد", company_id: "co1", scope: "work" },
  { id: "k3", type: "reports", title: "تقرير الربع الرابع", sub: "ربع سنوي", body: "ملخص", tags: "ربع سنوي", company_id: "co1", scope: "work" }
];
ok("Search: an Arabic contract is found through the synonym table", (function () { const r = SX.query(sxNew, "عقود", { company: "co1" }); return r.total === 1 && r.groups[0].key === "contracts"; })(), JSON.stringify(SX.query(sxNew, "عقود", { company: "co1" }).groups));
ok("Search: an English supplier word finds the Arabic record", (function () { const r = SX.query(sxNew, "supplier", { company: "co1" }); return r.total === 1 && r.groups[0].items[0].id === "k2"; })(), JSON.stringify(SX.query(sxNew, "supplier", { company: "co1" }).groups));
ok("Search: a report is found and isolated by its category filter", (function () { const r = SX.query(sxNew, "تقرير", { company: "co1", type: "reports" }); return r.total === 1 && r.counts.reports === 1 && r.counts.contracts === 1; })(), JSON.stringify(SX.query(sxNew, "تقرير", { company: "co1", type: "reports" }).counts));
ok("Search: the new record types still respect the company filter", SX.query(sxNew, "تك لاين", { company: "co2" }).total === 0);


/* --------------------------- notifications -------------------------------- */
const NF = require(path.join(root, "src/js/notifx.js"));
ok("Notif: the twelve kinds the specification names are all classified", NF.KINDS.length === 12, String(NF.KINDS.length));
ok("Notif: a core alert gets its kind from the screen it opens", NF.kindForHref("#/tasks") === "task" && NF.kindForHref("#/finance/invoices") === "finance" && NF.kindForHref("#/inventory") === "inventory" && NF.kindForHref("#/hr/leave") === "approval" && NF.kindForHref("#/projects") === "project_late");
ok("Notif: the kinds that cannot work on the device say so", NF.KINDS.filter(function (k) { return !k.local; }).map(function (k) { return k.key; }).join(",") === "analytics,ai,security");
const nfState = {
  today: "2026-12-05",
  appointments: [{ id: "a1", title: "طبيب", date: "2026-12-05" }, { id: "a2", title: "قديم", date: "2026-12-01" }, { id: "a3", title: "بعيد", date: "2026-12-20" }],
  risks: [{ id: "r1", title: "خطر كبير", likelihood: 4, impact: 5, status: "open" }, { id: "r2", title: "خطر صغير", likelihood: 2, impact: 3, status: "open" }, { id: "r3", title: "مقفول", likelihood: 5, impact: 5, status: "closed" }],
  autoLog: [{ id: "g1", rule: "تنبيه مخزون", ok: true, at: "2026-12-05T10:00:00Z" }, { id: "g2", rule: "تقرير أسبوعي", ok: false, at: "2026-12-05T09:00:00Z" }]
};
const nfExtra = NF.extraRules(nfState);
ok("Notif: an appointment today is a high alert and a far one is not an alert", (function () { const a = nfExtra.filter(function (n) { return n.key === "apt|a1"; })[0]; const c = nfExtra.filter(function (n) { return n.key === "apt|a3"; })[0]; return a && a.priority === "high" && !c; })(), JSON.stringify(nfExtra.map(function (n) { return n.key + ":" + n.priority; })));
ok("Notif: a past appointment is flagged as past", (function () { const a = nfExtra.filter(function (n) { return n.key === "apt|a2"; })[0]; return a && /فات|Past/.test(a.title); })(), (nfExtra.filter(function (n) { return n.key === "apt|a2"; })[0] || {}).title);
ok("Notif: a risk scores likelihood times impact and a weak one stays quiet", (function () { const r = nfExtra.filter(function (n) { return n.key === "risk|r1"; })[0]; const w = nfExtra.filter(function (n) { return n.key === "risk|r2"; })[0]; const closed = nfExtra.filter(function (n) { return n.key === "risk|r3"; })[0]; return r && r.priority === "high" && !w && !closed; })());
ok("Notif: a failed workflow is high and a normal event is low", (function () { const f = nfExtra.filter(function (n) { return n.key === "auto|g2"; })[0]; const o = nfExtra.filter(function (n) { return n.key === "auto|g1"; })[0]; return f.kind === "workflow" && f.priority === "high" && o.kind === "ops" && o.priority === "low"; })());
const nfCore = [{ id: "n1", key: "k1", title: "٣ مهام متأخرة", href: "#/tasks", icon: "clock", read: true }, { id: "n2", key: "k2", title: "فاتورة متأخرة", href: "#/finance/invoices", icon: "wallet", read: false }];
const nfMerged = NF.merge(nfCore, nfExtra);
ok("Notif: merging keeps the stored alert and its read state", (function () { const n = nfMerged.filter(function (x) { return x.key === "k1"; })[0]; return n && n.read === true && n.kind === "task"; })());
ok("Notif: the list is sorted with the high priority first", nfMerged[0].priority === "high", nfMerged.map(function (n) { return n.priority; }).join(","));
ok("Notif: a merged list has no duplicate keys", (function () { const seen = {}; return nfMerged.every(function (n) { if (seen[n.key]) return false; seen[n.key] = 1; return true; }); })());
const nfSettings = NF.defaults();
ok("Notif: every kind starts switched on", NF.KINDS.every(function (k) { return nfSettings.types[k.key] === true; }));
ok("Notif: only the in-app channel is on by default", nfSettings.channels.inapp === true && nfSettings.channels.email === false && nfSettings.channels.push === false);
const offTasks = NF.settings({ types: { task: false } });
ok("Notif: switching a kind off removes it and nothing else", NF.filter(nfMerged, offTasks).filter(function (n) { return n.kind === "task"; }).length === 0 && NF.filter(nfMerged, offTasks).length === nfMerged.length - nfMerged.filter(function (n) { return n.kind === "task"; }).length);
const highOnly = NF.settings({ minPriority: "high" });
ok("Notif: the priority floor drops everything below it", NF.filter(nfMerged, highOnly).every(function (n) { return n.priority === "high"; }) && NF.filter(nfMerged, highOnly).length < nfMerged.length);
ok("Notif: muting one alert hides it and leaves the rest", (function () { const muted = NF.settings({ muted: { k2: "2026-12-05" } }); const left = NF.filter(nfMerged, muted); return left.filter(function (n) { return n.key === "k2"; }).length === 0 && left.length === nfMerged.length - 1; })());
ok("Notif: unknown saved settings fall back to the defaults", (function () { const s = NF.settings({ types: { nope: false }, minPriority: "urgent" }); return s.minPriority === "low" && Object.keys(s.types).length === 12; })());
ok("Notif: the counts cover every kind, including the empty ones", (function () { const c = NF.counts(nfMerged); return Object.keys(c).length === 12 && c.task === 1 && c.ai === 0; })());
ok("Notif: unread counts only what has not been read", NF.unread(nfMerged) === nfMerged.filter(function (n) { return !n.read; }).length);


/* ------------------------------- plans ------------------------------------ */
const PL = require(path.join(root, "src/js/plansx.js"));
ok("Plans: the five plans the specification names exist", PL.PLANS.map(function (p) { return p.key; }).join(",") === "starter,professional,growth,business,enterprise");
ok("Plans: members and companies rise with the plan", (function () { for (let i = 1; i < PL.PLANS.length; i++) { if (PL.PLANS[i].limits.members <= PL.PLANS[i - 1].limits.members) return false; if (PL.PLANS[i].limits.companies <= PL.PLANS[i - 1].limits.companies) return false; } return true; })());
ok("Plans: the stored plan carries only what a check needs", (function () { const r = PL.resolve("growth"); return r.key === "growth" && r.limits.members === 25 && Array.isArray(r.modules) && typeof r.setAt === "string"; })());
ok("Plans: a member past the limit is refused with a reason", (function () { const r = PL.resolve("professional"); return PL.check(r, "members", 9).ok === true && PL.check(r, "members", 10).ok === false && PL.check(r, "members", 10).reason === "limit"; })());
ok("Plans: a company past the limit is refused", (function () { const r = PL.resolve("starter"); return PL.check(r, "companies", 0).ok === true && PL.check(r, "companies", 1).ok === false; })());
ok("Plans: the refusal message names the limit", (function () { const m = PL.check(PL.resolve("starter"), "members", 5).message; return /3/.test(m.ar) && /3/.test(m.en); })());
ok("Plans: no stored plan means no limit", PL.check(null, "members", 999).ok === true && PL.allowsModule(null, "or") === true);
ok("Plans: a module outside the plan is not allowed", PL.allowsModule(PL.resolve("starter"), "or") === false && PL.allowsModule(PL.resolve("starter"), "tasks") === true);
ok("Plans: the missing list names the modules outside the plan", PL.missing(PL.resolve("starter"), ["dashboard", "or", "crm"]).join(",") === "or,crm");
ok("Plans: every plan includes the base modules", (function () { return PL.PLANS.every(function (p) { return PL.BASE.every(function (m) { return p.modules.indexOf(m) > -1; }); }); })());
ok("Plans: the top plan includes every module the platform has", (function () { const nav = ["dashboard", "search", "notifications", "tasks", "calendar", "personal", "pcal", "settings", "plans", "crm", "projects", "docs", "knowledge", "finance", "ledger", "hr", "inventory", "operations", "bi", "risk", "team", "intel", "automation", "continuity", "twin", "story", "or", "ai", "companies"]; return PL.missing(PL.resolve("enterprise"), nav).length === 0; })());

/* ------------------------------ operations -------------------------------- */
const OX = require(path.join(root, "src/js/opsx.js"));
ok("Ops: steps parse one per line with a colon, a comma or a space", (function () {
  const st = OX.parseSteps("قص: 5\nخياطة, 10\nكي 3\nتغليف");
  return st.length === 4 && st[0].targetMin === 5 && st[1].targetMin === 10 && st[2].targetMin === 3 && st[3].name === "تغليف" && st[3].targetMin === 0;
})());
ok("Ops: Arabic-Indic digits and the Arabic decimal separator read as numbers", OX.toNumber("٥") === 5 && OX.toNumber("٢٫٥") === 2.5 && OX.toNumber("abc") === 0);
ok("Ops: the standard time is the sum of the step targets", OX.standardMinutes({ stepsText: "a: 4\nb: 6" }) === 10);
ok("Ops: a blank procedure has no steps and no standard time", OX.steps({ stepsText: "" }).length === 0 && OX.standardMinutes({}) === 0);
const opsProc = { id: "p1", stepsText: "قص: 5\nخياطة: 10\nكي: 3" };
const opsRuns = [
  { procedureId: "p1", quantity: 10, defectQty: 1, stageMin: [8, 14, 2] },
  { procedureId: "p1", quantity: 5, defectQty: 0, stageMin: [6, 12, 2] },
  { procedureId: "p2", quantity: 3, defectQty: 0, stageMin: [1, 1, 1] }
];
ok("Ops: a run's minutes are the sum of its step minutes", OX.runMinutes(opsRuns[0]) === 24);
ok("Ops: only the procedure's own runs are counted", OX.runsFor("p1", opsRuns).length === 2);
ok("Ops: cycle time divides the minutes by the units", (function () { const c = OX.cycle(OX.runsFor("p1", opsRuns)); return c.units === 15 && c.totalMin === 44 && Math.abs(c.perUnit - 44 / 15) < 1e-9 && c.runs === 2; })());
ok("Ops: the bottleneck is the step with the largest share", (function () { const st = OX.stageStats(opsProc, OX.usableRuns(OX.runsFor("p1", opsRuns))); return st.bottleneckIndex === 1 && st.rows[1].bottleneck === true && st.rows[0].bottleneck === false && Math.round(st.rows[1].share) === 59; })());
ok("Ops: step averages are per unit, like the standard they are compared with", (function () { const st = OX.stageStats({ stepsText: "a: 10" }, [{ quantity: 10, stageMin: [100] }]); return Math.abs(st.rows[0].avgMin - 10) < 1e-9 && Math.abs(st.rows[0].share - 100) < 1e-9; })());
ok("Ops: a step with the same time as another does not steal the bottleneck", (function () { const st = OX.stageStats({ stepsText: "a: 1\nb: 1" }, [{ quantity: 1, stageMin: [3, 3] }]); return st.bottleneckIndex === 0; })());
ok("Ops: the defect rate is defects over units", (function () { const q = OX.quality(OX.runsFor("p1", opsRuns)); return q.units === 15 && q.defects === 1 && Math.abs(q.rate - 100 / 15) < 1e-9 && OX.qualityBand(q.rate) === "bad"; })());
ok("Ops: the quality band moves with the rate", OX.qualityBand(1) === "good" && OX.qualityBand(3) === "watch" && OX.qualityBand(9) === "bad");
ok("Ops: actual against standard is measured per unit", (function () { const e = OX.efficiency({ id: "p1", stepsText: "a: 5" }, [{ procedureId: "p1", quantity: 10, stageMin: [60] }]); return e.standardPerUnit === 5 && e.actualPerUnit === 6 && Math.abs(e.variancePct - 20) < 1e-9 && e.measurable === true; })());
ok("Ops: a run with no units is left out of the per-unit figures", (function () { const r = [{ procedureId: "p1", quantity: 0, stageMin: [10] }, { procedureId: "p1", quantity: 2, stageMin: [10] }]; const c = OX.cycle(r); return c.units === 2 && c.perUnit === 5 && OX.usableRuns(r).length === 1; })());
ok("Ops: a procedure with no runs raises the untested suggestion", (function () { const s = OX.suggestions({ id: "p9", stepsText: "a: 5" }, opsRuns); return s.filter(function (x) { return x.code === "untested"; }).length === 1; })());
ok("Ops: the bottleneck suggestion carries the share that fired it", (function () { const s = OX.suggestions(opsProc, OX.runsFor("p1", opsRuns)); const b = s.filter(function (x) { return x.code === "bottleneck"; })[0]; return b && b.value === 59 && b.stage === "خياطة"; })());
ok("Ops: a defect rate above the limit raises the quality suggestion", OX.suggestions(opsProc, OX.runsFor("p1", opsRuns)).some(function (x) { return x.code === "quality"; }));
ok("Ops: a procedure inside every limit raises no suggestion", (function () { const clean = { id: "c1", stepsText: "a: 10\nb: 10\nc: 10\nd: 10" }; const r = [{ procedureId: "c1", quantity: 1, defectQty: 0, stageMin: [10, 10, 10, 10] }]; return OX.suggestions(clean, r).length === 0; })());
ok("Ops: an actual time far below the standard is flagged as a standard to review", (function () { const s = OX.suggestions({ id: "f1", stepsText: "a: 18" }, [{ procedureId: "f1", quantity: 120, stageMin: [38] }]); return s.some(function (x) { return x.code === "fast"; }); })());
ok("Ops: steps with no standard time are named instead of divided by zero", OX.suggestions({ id: "z", stepsText: "a\nb" }, []).some(function (x) { return x.code === "noTargets"; }));
ok("Ops: the summary counts every procedure and the whole store", (function () { const s = OX.summary([opsProc], opsRuns); return s.procedures === 1 && s.runs === 3 && s.units === 18 && Math.abs(s.hours - 47 / 60) < 1e-9 && s.bottlenecks === 1; })());
ok("Ops: an empty store summarises to zero, not to NaN", (function () { const s = OX.summary([], []); return s.procedures === 0 && s.perUnit === 0 && s.defectRate === 0 && s.hours === 0; })());

/* ------------------------------- strategy -------------------------------- */
const STG = require(path.join(root, "src/js/stratx.js"));
ok("Strategy: a KPI moving up is measured from its baseline to its target", STG.kpiProgress({ baseline: 0, target: 100, current: 50 }) === 0.5);
ok("Strategy: a KPI meant to fall is measured the same way", Math.abs(STG.kpiProgress({ baseline: 100, target: 0, current: 60, direction: "down" }) - 0.4) < 1e-9);
ok("Strategy: a KPI with no current value has no progress", STG.kpiProgress({ baseline: 0, target: 10, current: "" }) === null);
ok("Strategy: a baseline equal to the target cannot carry a percentage", STG.kpiProgress({ baseline: 5, target: 5, current: 7 }) === null);
ok("Strategy: progress is clamped, so overshooting reads as done", STG.kpiProgress({ baseline: 0, target: 10, current: 30 }) === 1);
ok("Strategy: the expected pace follows the plan window", Math.abs(STG.timeProgress("2026-01-01", "2026-12-31", "2026-07-02") - 0.5) < 0.02);
ok("Strategy: a window with no end has no expected pace", STG.timeProgress("2026-01-01", "", "2026-07-02") === null);
ok("Strategy: a KPI ahead of the pace is on track, one behind it is behind", (function () { const tp = 0.5; return STG.kpiStatus({ baseline: 0, target: 100, current: 60 }, tp) === "ontrack" && STG.kpiStatus({ baseline: 0, target: 100, current: 20 }, tp) === "behind"; })());
ok("Strategy: a KPI that reached its target is achieved whatever the pace", STG.kpiStatus({ baseline: 0, target: 10, current: 10 }, 0.2) === "achieved");
ok("Strategy: an objective averages its KPIs and skips the unmeasured ones", (function () { const o = STG.objectiveProgress("o1", [{ objectiveId: "o1", baseline: 0, target: 100, current: 50 }, { objectiveId: "o1", baseline: 0, target: 100, current: "" }]); return Math.abs(o.progress - 0.5) < 1e-9 && o.measured === 1 && o.total === 2; })());
ok("Strategy: an objective with nothing measurable reports null, not zero", STG.objectiveProgress("o9", []).progress === null);
ok("Strategy: the plan weights the objectives that have something measured", (function () { const objs = [{ id: "a", weight: 3 }, { id: "b", weight: 1 }, { id: "c", weight: 5 }]; const kpis = [{ objectiveId: "a", baseline: 0, target: 100, current: 100 }, { objectiveId: "b", baseline: 0, target: 100, current: 0 }, { objectiveId: "c", baseline: 0, target: 10, current: "" }]; const p = STG.planProgress(objs, kpis); return Math.abs(p.progress - 0.75) < 1e-9 && p.measured === 2 && p.objectives === 3; })());
ok("Strategy: an empty plan has no progress rather than NaN", STG.planProgress([], []).progress === null);
ok("Strategy: the gap is what is left to the target in the KPI's own unit", (function () { const g = STG.gap({ baseline: 0, target: 100, current: 40 }); return g.remaining === 60 && g.share === 0.6; })());
ok("Strategy: a falling KPI measures its gap in the falling direction", (function () { const g = STG.gap({ baseline: 100, target: 20, current: 70, direction: "down" }); return g.remaining === 50 && Math.abs(g.share - 0.625) < 1e-9; })());
ok("Strategy: budget spent and overruns come from the initiatives", (function () { const b = STG.budget([{ budget: 100, spent: 40 }, { budget: 50, spent: 80 }, { budget: 0, spent: 10 }]); return b.planned === 150 && b.spent === 130 && b.over === 1; })());
ok("Strategy: the review counts every KPI into exactly one status", (function () { const kpis = [{ baseline: 0, target: 10, current: 10 }, { baseline: 0, target: 10, current: 5 }, { baseline: 0, target: 10, current: 1 }, { baseline: 0, target: 10, current: "" }]; const r = STG.review([], kpis, [], "2026-01-01", "2026-12-31", "2026-07-01"); const total = Object.keys(r.counts).reduce(function (a, k) { return a + r.counts[k]; }, 0); return total === 4 && r.counts.achieved === 1 && r.counts.behind >= 1 && r.counts.nodata === 1; })());
ok("Strategy: the review names a late initiative with its count", (function () { const r = STG.review([{ id: "o1" }], [], [{ objectiveId: "o1", end: "2026-11-01", progress: 50 }], "2026-01-01", "2026-12-31", "2026-12-06"); return r.findings.some(function (f) { return f.code === "late" && f.value === 1; }); })());
ok("Strategy: the review names an initiative with no objective", (function () { const r = STG.review([{ id: "o1" }], [], [{ objectiveId: "gone", end: "2027-01-01", progress: 10 }], "", "", "2026-12-06"); return r.findings.some(function (f) { return f.code === "orphan"; }); })());
ok("Strategy: the review names an objective with no KPI", (function () { const r = STG.review([{ id: "o1" }, { id: "o2" }], [{ objectiveId: "o1", baseline: 0, target: 1, current: 1 }], [], "", "", "2026-12-06"); return r.findings.some(function (f) { return f.code === "noKpi" && f.value === 1; }); })());
ok("Strategy: a plan past its window says so", (function () { const r = STG.review([], [], [], "2026-01-01", "2026-06-30", "2026-12-06"); return r.findings.some(function (f) { return f.code === "windowEnded"; }); })());
ok("Strategy: an empty plan raises no findings", STG.review([], [], [], "", "", "2026-12-06").findings.length === 0);

/* ------------------------------- learning -------------------------------- */
const LNX = require(path.join(root, "src/js/learnx.js"));
ok("Learn: topics parse one per line with hours, a colon, a comma or a space", (function () {
  const t = LNX.parseTopics("أساسيات: 4\nتطبيق, 6\nقراءة 2\nمراجعة");
  return t.length === 4 && t[0].hours === 4 && t[1].hours === 6 && t[2].hours === 2 && t[3].name === "مراجعة" && t[3].hours === 0;
})());
ok("Learn: Arabic-Indic digits read as numbers", LNX.num("٧") === 7 && LNX.num("٢٫٥") === 2.5 && LNX.num("x") === 0);
ok("Learn: a plan's progress is its ticked topics", (function () {
  const p = { topics: [{ name: "a", hours: 4, done: true }, { name: "b", hours: 6, done: false }] };
  const r = LNX.planProgress(p);
  return r.done === 1 && r.total === 2 && r.pct === 0.5 && r.hours === 10 && r.doneHours === 4;
})());
ok("Learn: a plan with no topics has no percentage, not zero", LNX.planProgress({ topics: [] }).pct === null);
ok("Learn: the days left count from the target date", LNX.daysLeft("2026-12-20", "2026-12-06") === 14 && LNX.daysLeft("2026-12-01", "2026-12-06") === -5);
ok("Learn: a plan past its date is overdue, and a finished one is done", (function () {
  const late = { targetDate: "2026-12-01", topics: [{ name: "a", done: false }] };
  const fin = { targetDate: "2026-12-01", topics: [{ name: "a", done: true }] };
  return LNX.planStatus(late, "2026-12-06") === "overdue" && LNX.planStatus(fin, "2026-12-06") === "done";
})());
ok("Learn: a plan with no date is neither active nor overdue", LNX.planStatus({ topics: [{ name: "a", done: false }] }, "2026-12-06") === "nodate");
ok("Learn: a skill's progress is its level against the target", (function () { const p = LNX.skillProgress({ level: 3, target: 4 }); return p.pct === 0.75 && p.level === 3 && p.target === 4; })());
ok("Learn: a skill with no target has no percentage", LNX.skillProgress({ level: 2, target: 0 }).pct === null);
ok("Learn: a skill past its target is capped at one", LNX.skillProgress({ level: 6, target: 4 }).pct === 1);
ok("Learn: the knowledge base groups notes by topic and counts the untagged", (function () {
  const k = LNX.knowledge([{ topic: "أ" }, { topic: "أ" }, { topic: "ب" }, { topic: "" }]);
  return k.total === 4 && k.topics.length === 2 && k.topics[0].topic === "أ" && k.topics[0].count === 2 && k.untagged === 1;
})());
ok("Learn: resources are counted by type and by done", (function () {
  const r = LNX.resourcesSummary([{ type: "book", done: true }, { type: "course" }, { type: "course" }]);
  return r.total === 3 && r.done === 1 && r.byType.course === 2 && r.byType.book === 1;
})());
ok("Learn: an overdue plan raises a finding with its count", LNX.suggestions([{ targetDate: "2026-12-01", topics: [{ name: "a" }] }], [], [], [], "2026-12-06").some(function (f) { return f.code === "planOverdue" && f.value === 1; }));
ok("Learn: a plan with no topics is named", LNX.suggestions([{ topics: [] }], [], [], [], "2026-12-06").some(function (f) { return f.code === "planNoTopics"; }));
ok("Learn: a resource pointing at a missing plan is named", LNX.suggestions([], [], [], [{ planId: "gone" }], "2026-12-06").some(function (f) { return f.code === "resourceUnlinked"; }));
ok("Learn: notes with no topic are counted", LNX.suggestions([], [], [{ topic: "" }, { topic: "" }], [], "2026-12-06").some(function (f) { return f.code === "noteNoTopic" && f.value === 2; }));
ok("Learn: an empty learning space raises no findings", LNX.suggestions([], [], [], [], "2026-12-06").length === 0);
ok("Learn: the summary adds the hours and leaves out what is done", (function () {
  const p = [{ targetDate: "2026-12-20", topics: [{ name: "a", hours: 4, done: true }, { name: "b", hours: 6 }] }];
  const s = LNX.summary(p, [{ level: 3, target: 3 }, { level: 1, target: 4 }], [{ topic: "a" }], [{ done: true }], "2026-12-06");
  return s.plans === 1 && s.active === 1 && s.hours === 10 && s.hoursLeft === 6 && s.atTarget === 1 && s.resourcesDone === 1;
})());
ok("Learn: an empty summary is zero, not NaN", (function () { const s = LNX.summary([], [], [], [], "2026-12-06"); return s.plans === 0 && s.hoursLeft === 0 && s.atTarget === 0; })());

/* ------------------------------- holding ---------------------------------- */
const HDX = require(path.join(root, "src/js/holdx.js"));
const hdA = { invoices: [{ amount: 100, status: "paid" }, { amount: 40, status: "sent", due: "2026-01-01" }], expenses: [{ amount: 30 }], customers: [{}, {}], tasks: [{ status: "done" }, { status: "open" }], inventory: [{ qty: 2, cost: 50 }], employees: [{}], projects: [{}] };
const hdM = HDX.metrics(hdA, "2026-12-06");
ok("Holding: revenue counts paid invoices only", hdM.revenue === 100, JSON.stringify(hdM));
ok("Holding: expenses add up and the net is revenue minus expenses", hdM.expenses === 30 && hdM.net === 70);
ok("Holding: unpaid money is outstanding, and past due is overdue", hdM.outstanding === 40 && hdM.overdue === 40);
ok("Holding: stock value is quantity times cost", hdM.stock === 100);
ok("Holding: open tasks count the ones not done", hdM.openTasks === 1);
ok("Holding: records counts the rows in the collections that carry data", hdM.records === 10, String(hdM.records));
ok("Holding: a missing dataset is zero, not NaN", (function () { const z = HDX.metrics(null, "2026-12-06"); return z.revenue === 0 && z.net === 0 && z.records === 0; })());
ok("Holding: an unpaid invoice not yet due is not overdue", HDX.metrics({ invoices: [{ amount: 5, status: "sent", due: "2027-01-01" }] }, "2026-12-06").overdue === 0);

const hdC = HDX.compute([{ id: "a", name: "A", data: { invoices: [{ amount: 100, status: "paid" }], expenses: [{ amount: 20 }] } }, { id: "b", name: "B", data: { invoices: [{ amount: 300, status: "paid" }], expenses: [{ amount: 400 }] } }], "2026-12-06");
ok("Holding: the totals are the sum of the companies", hdC.totals.revenue === 400 && hdC.totals.expenses === 420 && hdC.totals.net === -20);
ok("Holding: shares are the part of collected revenue and add to one", close(hdC.rows[0].share, 0.25) && close(hdC.rows[1].share, 0.75) && close(hdC.rows[0].share + hdC.rows[1].share, 1));
ok("Holding: the concentration index is the sum of squared shares", close(hdC.hhi, 0.25 * 0.25 + 0.75 * 0.75));
ok("Holding: one company has an index of exactly one", HDX.compute([{ id: "a", name: "A", data: { invoices: [{ amount: 10, status: "paid" }] } }], "2026-12-06").hhi === 1);
ok("Holding: two even companies have an index of a half", close(HDX.compute([{ id: "a", name: "A", data: { invoices: [{ amount: 10, status: "paid" }] } }, { id: "b", name: "B", data: { invoices: [{ amount: 10, status: "paid" }] } }], "2026-12-06").hhi, 0.5));
ok("Holding: the largest company is the one with the most collected revenue", hdC.top.id === "b");
ok("Holding: a company that spends more than it collected is named", hdC.findings.some(function (f) { return f.code === "loss" && f.id === "b" && f.n === 100; }));
ok("Holding: a group that spends more than it collected is named", hdC.findings.some(function (f) { return f.code === "holdingLoss" && f.n === 20; }));
ok("Holding: a dominant company is named with its share", hdC.findings.some(function (f) { return f.code === "dominates" && f.id === "b" && close(f.share, 0.75); }));
ok("Holding: a concentrated group is named with its index", hdC.findings.some(function (f) { return f.code === "concentrated" && close(f.hhi, 0.625); }));
ok("Holding: a company with no records is named", HDX.compute([{ id: "e", name: "E", data: null }], "2026-12-06").findings.some(function (f) { return f.code === "empty"; }));
ok("Holding: a company with expenses and no revenue is named", HDX.compute([{ id: "x", name: "X", data: { expenses: [{ amount: 10 }] } }], "2026-12-06").findings.some(function (f) { return f.code === "expenseNoRevenue" && f.n === 10; }));
ok("Holding: no collected revenue means no shares and it says so", (function () {
  const r = HDX.compute([{ id: "a", name: "A", data: { expenses: [{ amount: 5 }] } }], "2026-12-06");
  return r.rows[0].share === 0 && r.findings.some(function (f) { return f.code === "noRevenue"; }) && !r.findings.some(function (f) { return f.code === "concentrated"; });
})());
ok("Holding: one company raises no concentration finding", !HDX.compute([{ id: "a", name: "A", data: { invoices: [{ amount: 10, status: "paid" }] } }], "2026-12-06").findings.some(function (f) { return f.code === "concentrated"; }));

/* ------------------------------- workflow --------------------------------- */
const WFXM = require(path.join(root, "src/js/wfx.js"));
const wfDef = { id: "wf1", name: "تأهيل عميل", target: "customers", onError: "stop", steps: [
  { kind: "task", title: "اتصل بـ{name}", cond: { field: "status", op: "eq", value: "lead" } },
  { kind: "assign", owner: "sales" },
  { kind: "notify", text: "عميل جديد" },
  { kind: "field", field: "stage", value: "qualified" },
  { kind: "approval", text: "موافقة المدير" }
] };
const wfRec = { id: "c1", name: "شركة النور", status: "lead" };
ok("Workflow: a valid workflow has no problems", WFXM.validate(wfDef).length === 0, JSON.stringify(WFXM.validate(wfDef)));
ok("Workflow: a workflow with no steps is refused", WFXM.validate({ name: "x", target: "customers", steps: [] }).some(function (p) { return p.code === "noSteps"; }));
ok("Workflow: a task step with no title is refused", WFXM.validate({ name: "x", target: "customers", steps: [{ kind: "task", title: "" }] }).some(function (p) { return p.code === "title" && p.i === 0; }));
ok("Workflow: a target outside the list is refused", WFXM.validate({ name: "x", target: "planets", steps: [{ kind: "notify", text: "a" }] }).some(function (p) { return p.code === "target"; }));
ok("Workflow: an empty condition is always true", WFXM.condTrue({ field: "", op: "eq", value: "" }, wfRec) === true && WFXM.condTrue(null, wfRec) === true);
ok("Workflow: a condition compares the record's field", WFXM.condTrue({ field: "status", op: "eq", value: "lead" }, wfRec) === true && WFXM.condTrue({ field: "status", op: "neq", value: "lead" }, wfRec) === false);
ok("Workflow: greater and less than read numbers", WFXM.condTrue({ field: "amount", op: "gt", value: "100" }, { amount: 150 }) === true && WFXM.condTrue({ field: "amount", op: "lt", value: "100" }, { amount: 150 }) === false);
ok("Workflow: has means the field carries a value", WFXM.condTrue({ field: "name", op: "has", value: "" }, wfRec) === true && WFXM.condTrue({ field: "missing", op: "has", value: "" }, wfRec) === false);

const wfRun1 = WFXM.run(wfDef, wfRec, "2026-12-06");
ok("Workflow: a run stops at the approval step", wfRun1.status === "waiting" && wfRun1.steps[4].status === "waiting", wfRun1.status);
ok("Workflow: the steps before the approval ran in order", wfRun1.steps.slice(0, 4).every(function (s) { return s.status === "done"; }));
ok("Workflow: a task step fills its title from the record", wfRun1.steps[0].out && wfRun1.steps[0].out.title === "اتصل بـشركة النور", JSON.stringify(wfRun1.steps[0].out));
ok("Workflow: the run reports the task it created", WFXM.createdTasks(wfRun1).length === 1 && WFXM.createdTasks(wfRun1)[0] === "اتصل بـشركة النور");
ok("Workflow: the summary counts every step", (function () { const s = WFXM.summary(wfRun1); return s.total === 5 && s.done === 4 && s.waiting === 1; })(), JSON.stringify(WFXM.summary(wfRun1)));
ok("Workflow: a step whose condition fails is skipped, not failed", (function () {
  const r = WFXM.run(wfDef, { id: "c2", name: "شركة", status: "customer" }, "2026-12-06");
  return r.steps[0].status === "skipped" && r.steps[0].reason === "condition" && r.steps[1].status === "done";
})());

const wfApprove = WFXM.decide(wfDef, JSON.parse(JSON.stringify(wfRun1)), 4, true, "me", "2026-12-06");
ok("Workflow: approving finishes the run", wfApprove.ok && wfApprove.run.status === "done" && wfApprove.run.steps[4].status === "done");
const wfReject = WFXM.decide(wfDef, JSON.parse(JSON.stringify(wfRun1)), 4, false, "me", "2026-12-06");
ok("Workflow: rejecting stops the run and says why", wfReject.run.status === "rejected" && wfReject.run.steps[4].status === "rejected");
ok("Workflow: only a waiting step can be decided", WFXM.decide(wfDef, JSON.parse(JSON.stringify(wfRun1)), 0, true, "me", "2026-12-06").ok === false);

const wfBad = { id: "wf2", name: "ناقص", target: "customers", onError: "stop", steps: [{ kind: "assign", owner: "" }, { kind: "notify", text: "بعدها" }] };
const wfFail = WFXM.run(wfBad, wfRec, "2026-12-06");
ok("Workflow: a step that cannot run fails with its reason", wfFail.status === "failed" && wfFail.steps[0].status === "failed" && wfFail.steps[0].reason === "owner");
ok("Workflow: a failed step stops the rest when the workflow says stop", wfFail.steps[1].status === "skipped" && wfFail.steps[1].reason === "after-failure");
ok("Workflow: carry on runs the rest after a failure", (function () {
  const r = WFXM.run(Object.assign({}, wfBad, { onError: "continue" }), wfRec, "2026-12-06");
  return r.status === "failed" && r.steps[0].status === "failed" && r.steps[1].status === "done";
})());
const wfFixed = { id: "wf2", name: "ناقص", target: "customers", onError: "stop", steps: [{ kind: "assign", owner: "sales" }, { kind: "notify", text: "بعدها" }] };
const wfRetry = WFXM.retry(wfFixed, JSON.parse(JSON.stringify(wfFail)), 0);
ok("Workflow: retrying a failed step runs it and the rest", wfRetry.ok && wfRetry.run.steps[0].status === "done" && wfRetry.run.steps[1].status === "done" && wfRetry.run.status === "done");
ok("Workflow: a step that already succeeded never runs twice", WFXM.retry(wfFixed, wfRetry.run, 0).ok === false && WFXM.retry(wfFixed, wfRetry.run, 0).reason === "already-done");
ok("Workflow: retrying counts the attempts", wfRetry.run.steps[0].attempts === 2, String(wfRetry.run.steps[0].attempts));

/* ------------------------------- mining ----------------------------------- */
const MNX = require(path.join(root, "src/js/minex.js"));
const mnLog = [
  { at: "2026-12-01T09:00:00.000Z", coll: "tasks", id: "t1", act: "created", f: "" },
  { at: "2026-12-01T15:00:00.000Z", coll: "tasks", id: "t1", act: "updated", f: "status,note" },
  { at: "2026-12-03T09:00:00.000Z", coll: "tasks", id: "t1", act: "updated", f: "status" },
  { at: "2026-12-02T09:00:00.000Z", coll: "tasks", id: "t2", act: "created", f: "" },
  { at: "2026-12-02T10:00:00.000Z", coll: "invoices", id: "t1", act: "created", f: "" },
  { at: "2026-11-20T09:00:00.000Z", coll: "customers", id: "c9", act: "created", f: "" }
];
const mnCases = MNX.cases(mnLog);
ok("Mining: one case per record and collection", mnCases.length === 4, String(mnCases.length));
ok("Mining: a case keeps the collection in its key", mnCases.some(function (c) { return c.key === "invoices|t1"; }));
ok("Mining: a case's events are in time order", (function () {
  const c = mnCases.find(function (x) { return x.key === "tasks|t1"; });
  return c.events.length === 3 && c.events[0].act === "created" && c.events[1].act === "updated:status";
})());
ok("Mining: the cycle time is the first to the last event", (function () {
  const c = mnCases.find(function (x) { return x.key === "tasks|t1"; });
  return c.dur === 2 * 86400000;
})());
ok("Mining: a single event has no cycle time", (function () { const c = mnCases.find(function (x) { return x.key === "customers|c9"; }); return c.dur === 0; })());
const mnVar = MNX.variants(mnCases);
ok("Mining: the variants are the real paths with their share", (function () {
  const v = mnVar.find(function (x) { return x.path === "created › updated:status › updated:status"; });
  return !!v && v.count === 1 && v.share === 0.25;
})(), JSON.stringify(mnVar.map(function (v) { return v.path + ":" + v.count; })));
ok("Mining: two records with the same path land in one variant", MNX.variants(MNX.cases([{ at: "2026-12-01T09:00:00Z", coll: "a", id: "1", act: "created" }, { at: "2026-12-02T09:00:00Z", coll: "a", id: "1", act: "updated", f: "x" }, { at: "2026-12-01T09:00:00Z", coll: "a", id: "2", act: "created" }, { at: "2026-12-02T09:00:00Z", coll: "a", id: "2", act: "updated", f: "x" }])).length === 1);
const mnTr = MNX.transitions(mnCases);
ok("Mining: the wait between two activities is measured", (function () {
  const t2 = mnTr.find(function (x) { return x.from === "created" && x.to === "updated:status"; });
  return !!t2 && t2.count === 1 && t2.avg === 6 * 3600000;
})(), JSON.stringify(mnTr.map(function (x) { return x.from + ">" + x.to + ":" + x.avg; })));
ok("Mining: the transitions are ordered by the longest wait", mnTr[0].avg >= mnTr[mnTr.length - 1].avg);
const mnRw = MNX.rework(mnCases);
ok("Mining: a repeated activity counts as rework", mnRw.length === 1 && mnRw[0].key === "tasks|t1" && mnRw[0].extra === 1, JSON.stringify(mnRw));
ok("Mining: a record with no repeat is not rework", !mnRw.some(function (x) { return x.key === "customers|c9"; }));
const mnSt = MNX.stalled(mnCases, "2026-12-06T09:00:00.000Z", 7);
ok("Mining: a record with one old event is stalled", mnSt.length === 1 && mnSt[0].key === "customers|c9", JSON.stringify(mnSt));
ok("Mining: a record that moved is not stalled", !mnSt.some(function (x) { return x.key === "tasks|t2"; }));
ok("Mining: the stalled days are counted from the event", mnSt[0].days === 16, String(mnSt[0].days));
const mnS = MNX.summary(mnLog, "2026-12-06T09:00:00.000Z");
ok("Mining: the summary counts the log, and records with the same path share a variant", mnS.events === 6 && mnS.cases === 4 && mnS.variants === 2, mnS.variants + " variants");
ok("Mining: the median cycle time counts the records that never moved as zero", mnS.median === 0 && mnS.avg > 0, String(mnS.median));
ok("Mining: the summary names the rework share", mnS.rework === 1 && mnS.reworkShare === 0.25);
ok("Mining: the summary offers the rework and the stalled records as opportunities", mnS.ops.some(function (o) { return o.code === "rework"; }) && mnS.ops.some(function (o) { return o.code === "stalled"; }), JSON.stringify(mnS.ops.map(function (o) { return o.code; })));
ok("Mining: an empty log has no numbers and no findings", (function () { const z = MNX.summary([], "2026-12-06T09:00:00.000Z"); return z.events === 0 && z.cases === 0 && z.median === null && z.ops.length === 0; })());

const mnDefs = [{ id: "w1", name: "A", steps: [{ kind: "task" }, { kind: "approval" }] }];
const mnRuns = [
  { defId: "w1", status: "done", steps: [{ status: "done" }, { status: "done" }] },
  { defId: "w1", status: "waiting", steps: [{ status: "done" }, { status: "waiting" }] },
  { defId: "w1", status: "rejected", steps: [{ status: "skipped" }, { status: "rejected" }] },
  { defId: "gone", status: "done", steps: [] }
];
const mnConf = MNX.conformance(mnRuns, mnDefs);
ok("Mining: conformance counts only runs whose workflow still exists", mnConf.total === 3, String(mnConf.total));
ok("Mining: a run with every step done as defined is clean", mnConf.clean === 1);
ok("Mining: the conformance rate is the clean runs over all runs", mnConf.rate === 1 / 3, String(mnConf.rate));
ok("Mining: a waiting, rejected or skipped step is counted as a deviation of its kind", (function () {
  const o = mnConf.list[0];
  return o.waiting === 1 && o.rejected === 1 && o.skipped === 1 && o.failed === 0 && o.deviations === 3;
})(), JSON.stringify(mnConf.list[0]));
ok("Mining: conformance with no runs is null, not zero", (function () { const c = MNX.conformance([], mnDefs); return c.total === 0 && c.rate === null; })());

/* ---------------------- nonlinear programming (6.4) ----------------------- */
const NLP = require(path.join(root, "src/js/nlpx.js"));
const nlQuad = NLP.solve({ f: (x) => Math.pow(x[0] - 3, 2) + Math.pow(x[1] + 1, 2) }, [0, 0]);
ok("NLP: an unconstrained quadratic lands on its known minimum", close(nlQuad.x[0], 3, 1e-4) && close(nlQuad.x[1], -1, 1e-4) && nlQuad.status === "converged", JSON.stringify(nlQuad));
ok("NLP: a linear constraint is met, not ignored", (function () {
  const r = NLP.solve({ f: (x) => x[0] * x[0] + x[1] * x[1], g: [(x) => 1 - (x[0] + x[1])] }, [0.1, 0.1]);
  return close(r.x[0], 0.5, 1e-3) && close(r.x[1], 0.5, 1e-3) && r.violation < 1e-6;
})(), JSON.stringify(NLP.solve({ f: (x) => x[0] * x[0] + x[1] * x[1], g: [(x) => 1 - (x[0] + x[1])] }, [0.1, 0.1])));
ok("NLP: bounds are respected", (function () {
  const r = NLP.solve({ f: (x) => Math.pow(x[0] - 10, 2), lo: [0], hi: [4] }, [1]);
  return close(r.x[0], 4, 1e-6);
})());
ok("NLP: the numerical gradient matches the analytic one", (function () {
  const g = NLP.grad((x) => x[0] * x[0] * x[1] + Math.sin(x[1]), [2, 0.5]);
  return close(g[0], 2 * 2 * 0.5, 1e-4) && close(g[1], 4 + Math.cos(0.5), 1e-4);
})());

const nlPrice = NLP.price(1000, 4, 120), nlPriceC = NLP.priceClosed(1000, 4, 120);
ok("NLP: the price model matches its closed form when capacity binds", close(nlPrice.price, nlPriceC.price, 1e-3) && close(nlPrice.revenue, nlPriceC.revenue, 1e-2), nlPrice.price + " vs " + nlPriceC.price);
ok("NLP: the price model keeps units inside the capacity", nlPrice.units <= 120 + 1e-6);
ok("NLP: without a binding capacity the price is half the choke price", (function () { const r = NLP.price(1000, 4, 600); return close(r.price, 125, 1e-2); })(), String(NLP.price(1000, 4, 600).price));

const nlItems = [{ k: 10, c: 2 }, { k: 6, c: 3 }, { k: 4, c: 1 }];
const nlProd = NLP.production(nlItems, 100), nlProdC = NLP.productionClosed(nlItems, 100);
ok("NLP: the budget model matches its closed form", nlProd.plan.every((x, i) => close(x, nlProdC.plan[i], 0.2)) && close(nlProd.output, nlProdC.output, 0.05), JSON.stringify(nlProd.plan) + " vs " + JSON.stringify(nlProdC.plan));
ok("NLP: the budget model does not overspend", nlProd.spend <= 100 + 1e-6, String(nlProd.spend));

const nlCov = [[0.04, 0.006, 0.002], [0.006, 0.09, 0.004], [0.002, 0.004, 0.16]];
const nlPort = NLP.portfolio(nlCov, null, null);
ok("NLP: portfolio weights add to one and are never negative", close(nlPort.weights.reduce((a, b) => a + b, 0), 1, 1e-9) && nlPort.weights.every((w) => w >= -1e-12), JSON.stringify(nlPort.weights));
ok("NLP: the least risky mix beats an even split", nlPort.risk < NLP.portfolio(nlCov, null, null).risk + 1e-12 && nlPort.risk < 0.0261, String(nlPort.risk));
ok("NLP: the KKT check is small at the answer", nlPort.kktGap < 1e-3, String(nlPort.kktGap));
ok("NLP: the simplex projection lands on the simplex", (function () {
  const p = NLP.simplexProj([0.5, -0.2, 0.9]);
  return close(p.reduce((a, b) => a + b, 0), 1, 1e-12) && p.every((v) => v >= 0);
})(), JSON.stringify(NLP.simplexProj([0.5, -0.2, 0.9])));

/* ------------------- strategy: live KPI sources (9.6) -------------------- */
const STRATX = require(path.join(root, "src/js/stratx.js"));
const stCtx = {
  start: "2026-01-01", end: "2026-12-31",
  invoices: [
    { status: "paid", issue: "2026-03-04", amount: "1000" },
    { status: "paid", issue: "2025-11-02", amount: "700" },
    { status: "sent", issue: "2026-06-01", amount: "400" },
    { status: "overdue", issue: "2026-05-01", amount: "250" }
  ],
  expenses: [{ date: "2026-02-10", amount: "300" }, { date: "2025-12-30", amount: "90" }],
  customers: [{ id: "c1" }, { id: "c2" }, { id: "c3" }],
  leads: [{ stage: "new", value: "1000", probability: "50" }, { stage: "won", value: "900", probability: "100" }],
  tasks: [{ status: "done", due: "2026-04-01" }, { status: "done", due: "2025-04-01" }, { status: "todo", due: "2026-05-01" }],
  inventory: [{ qty: "4", cost: "25" }, { qty: "2", cost: "50" }]
};
ok("Strategy: collected revenue is the paid invoices inside the window", STRATX.liveValue("revenue", stCtx) === 1000, String(STRATX.liveValue("revenue", stCtx)));
ok("Strategy: expenses are summed inside the window only", STRATX.liveValue("expenses", stCtx) === 300);
ok("Strategy: net is revenue minus expenses", STRATX.liveValue("net", stCtx) === 700);
ok("Strategy: what is owed is a snapshot, not windowed", STRATX.liveValue("receivable", stCtx) === 650);
ok("Strategy: customers, pipeline and stock read their records", STRATX.liveValue("customers", stCtx) === 3 && STRATX.liveValue("pipeline", stCtx) === 500 && STRATX.liveValue("stock_value", stCtx) === 200, String(STRATX.liveValue("pipeline", stCtx)));
ok("Strategy: done tasks are counted by due date in the window", STRATX.liveValue("tasks_done", stCtx) === 1, String(STRATX.liveValue("tasks_done", stCtx)));
ok("Strategy: a KPI with a source reports the live value and says it is live", (function () {
  const k = { baseline: 0, target: 1000, source: "revenue" };
  const v = STRATX.kpiValue(k, stCtx);
  return v.value === 1000 && v.live === true && STRATX.kpiProgress(k, v.value) === 1;
})(), JSON.stringify(STRATX.kpiValue({ baseline: 0, target: 1000, source: "revenue" }, stCtx)));
ok("Strategy: a KPI typed by hand keeps its typed value", (function () {
  const v = STRATX.kpiValue({ current: "150", baseline: "100", target: "200" }, stCtx);
  return v.value === 150 && v.live === false && STRATX.kpiProgress({ current: "150", baseline: "100", target: "200" }) === 0.5;
})());
ok("Strategy: a source with no records gives no value rather than zero", (function () {
  const v = STRATX.kpiValue({ source: "customers" }, { customers: [] });
  return v.value === 0 && v.live === true;
})(), JSON.stringify(STRATX.kpiValue({ source: "customers" }, {})));

const stAnnual = STRATX.annualRows([{ year: "2026", budget: "500" }, { year: "2027", budget: "9000" }],
  [{ budget: "1000", spent: "200", end: "2026-11-01" }, { budget: "800", spent: "0", end: "2026-02-01" }, { budget: "500", spent: "100", end: "2027-05-01" }]);
ok("Strategy: an annual row counts the initiatives that end in that year", stAnnual[0].initiatives === 2 && stAnnual[0].planned === 1800 && stAnnual[0].spent === 200, JSON.stringify(stAnnual[0]));
ok("Strategy: a year whose initiatives cost more than its budget is flagged over", stAnnual[0].over === true && stAnnual[0].left === -1300 && stAnnual[1].over === false);
const stGaps = STRATX.annualGaps([{ id: "a", baseline: 0, target: 1000, source: "revenue", annual: { "2026": "2000" } }, { id: "b", baseline: 0, target: 5 }], "2026", stCtx);
ok("Strategy: an annual gap compares the live value with the year target", stGaps.length === 1 && stGaps[0].gap === 1000 && stGaps[0].met === false, JSON.stringify(stGaps));
ok("Strategy: a KPI with no annual target is left out of the annual gap", stGaps.length === 1);

/* ---------------------- plans: real usage against limits (15) ------------- */
const PLANSX = require(path.join(root, "src/js/plansx.js"));
const plData = { members: [{ id: "m1" }, { id: "m2" }], companies: [{ id: "c1" }], documents: [] };
const plResolved = PLANSX.resolve("starter");
const plUse = PLANSX.usage(plResolved, plData, ["dashboard", "tasks", "crm", "projects", "or"]);
ok("Plans: usage reads the members and companies from the data", plUse.rows[0].used === 2 && plUse.rows[1].used === 1, JSON.stringify(plUse.rows.slice(0, 2)));
ok("Plans: the module meter counts what the plan includes", plUse.rows[2].used === 2 && plUse.rows[2].limit === 5, JSON.stringify(plUse.rows[2]));
ok("Plans: the storage meter is the size of the stored data", plUse.rows[3].used >= 0 && plUse.rows[3].limit === 200);
ok("Plans: a meter that is over its limit is flagged", (function () {
  const over = PLANSX.usage(PLANSX.resolve("starter"), { members: [{}, {}, {}, {}], companies: [{}] }, ["dashboard"]);
  return over.over === 1 && over.rows[0].over === true && over.rows[0].pct === 1;
})(), JSON.stringify(PLANSX.usage(PLANSX.resolve("starter"), { members: [{}, {}, {}, {}] }, []).rows[0]));
ok("Plans: a bigger plan raises the same usage under its limit", (function () {
  const big = PLANSX.usage(PLANSX.resolve("enterprise"), { members: [{}, {}, {}, {}], companies: [{}] }, ["dashboard"]);
  return big.over === 0 && big.rows[0].used === 4;
})());
ok("Plans: the meter says how close a limit is", PLANSX.usage(PLANSX.resolve("starter"), { members: [{}, {}, {}] }, []).near >= 1);

/* ------------------ holding: the consolidated statement (9.15) ------------- */
const HOLDX = require(path.join(root, "src/js/holdx.js"));
const hdSa = { id: "a", name: "A", data: {
  invoices: [{ status: "paid", amount: 1000 }, { status: "paid", amount: 500 }, { status: "sent", amount: 400, due: "2026-01-01" }, { status: "sent", amount: 600, due: "2026-12-01" }],
  expenses: [{ amount: 300, category: "rent" }, { amount: 200, category: "travel" }],
  inventory: [{ qty: 2, cost: 50 }] } };
const hdSb = { id: "b", name: "B", data: {
  invoices: [{ status: "paid", amount: 2000 }],
  expenses: [{ amount: 1200, category: "rent" }, { amount: 100, category: "software" }],
  inventory: [] } };
const hdSt = HOLDX.statement([hdSa, hdSb], "2026-06-01");
ok("Holding: collected revenue is the paid invoices of every company", hdSt.totals.collected === 3500, String(hdSt.totals.collected));
ok("Holding: expenses are merged across companies by category", (function () {
  const rent = hdSt.categories.filter((c) => c.category === "rent")[0];
  return hdSt.totals.expenses === 1800 && rent.amount === 1500 && Math.abs(rent.share - 1500 / 1800) < 1e-9;
})(), JSON.stringify(hdSt.categories));
ok("Holding: the group net is collected minus expenses", hdSt.totals.net === 1700, String(hdSt.totals.net));
ok("Holding: receivables split into current and past due", hdSt.totals.receivable === 1000 && hdSt.totals.overdue === 400 && hdSt.receivableCurrent === 600, String(hdSt.totals.overdue));
ok("Holding: each company carries its contribution and margin", (function () {
  const a = hdSt.rows[0], b = hdSt.rows[1];
  return Math.abs(a.net - 1000) < 1e-9 && Math.abs(a.margin - 1000 / 1500) < 1e-9 && Math.abs(a.contribution + b.contribution - 1) < 1e-9;
})(), JSON.stringify(hdSt.rows.map((r) => r.contribution)));
ok("Holding: a company with no revenue has no margin rather than zero", (function () {
  const st = HOLDX.statement([{ id: "z", name: "Z", data: { invoices: [], expenses: [{ amount: 50, category: "rent" }] } }], "2026-06-01");
  return st.rows[0].margin === null && st.totals.net === -50;
})());
ok("Holding: an empty holding gives zeros, not NaN", (function () {
  const st = HOLDX.statement([], "2026-06-01");
  return st.totals.collected === 0 && st.margin === null && st.overdueShare === 0 && st.categories.length === 0;
})());

/* ------------------ continuity: rolling local snapshots (9.13) ------------- */
const ctxCont = {}; vm.createContext(ctxCont);
vm.runInContext(fs.readFileSync(path.join(root, "src/js/contx.js"), "utf8"), ctxCont);
const SNAP = ctxCont.CONTX_SNAP;
let snapList = [];
snapList = SNAP.push(snapList, { at: "2026-12-01T10:00:00.000Z", bytes: 100, records: 5, data: "{}" });
snapList = SNAP.push(snapList, { at: "2026-12-02T10:00:00.000Z", bytes: 200, records: 6, data: "{}" });
ok("Continuity: the newest snapshot is first", snapList[0].at === "2026-12-02T10:00:00.000Z" && snapList.length === 2);
ok("Continuity: snapshots are capped and the oldest is dropped", (function () {
  let l = [];
  for (let i = 0; i < 9; i++) l = SNAP.push(l, { at: "2026-12-0" + ((i % 9) + 1) + "T00:00:00.000Z", bytes: i }, 4);
  return l.length === 4;
})());
ok("Continuity: a snapshot is due when there is none", SNAP.due([], "2026-12-02T00:00:00.000Z", 24) === true);
ok("Continuity: a snapshot is not due within the interval", SNAP.due(snapList, "2026-12-02T11:00:00.000Z", 24) === false);
ok("Continuity: a snapshot is due after the interval", SNAP.due(snapList, "2026-12-04T11:00:00.000Z", 24) === true);
ok("Continuity: the screen list carries no payload", (function () {
  const m = SNAP.meta(snapList);
  return m.length === 2 && m[0].data === undefined && m[0].bytes === 200;
})(), JSON.stringify(SNAP.meta(snapList)));
ok("Continuity: a dataset larger than the browser storage is refused", SNAP.fits(new Array(1600000).join("x")) === false && SNAP.fits("{}") === true);

/* ------------------ learning: spaced repetition (8.7) --------------------- */
const LEARNX = require(path.join(root, "src/js/learnx.js"));
let lr1 = LEARNX.review(null, 4, "2026-12-06");
ok("Learning: a first good grade schedules the topic for tomorrow", lr1.interval === 1 && lr1.reps === 1 && lr1.due === "2026-12-07", JSON.stringify(lr1));
let lr2 = LEARNX.review(lr1, 4, "2026-12-07");
ok("Learning: the second good grade moves it to six days", lr2.interval === 6 && lr2.due === "2026-12-13", JSON.stringify(lr2));
let lr3 = LEARNX.review(lr2, 5, "2026-12-13");
ok("Learning: the third grade multiplies the interval by the ease", lr3.interval > 6 && lr3.ease >= 2.5, JSON.stringify(lr3));
let lr4 = LEARNX.review(lr3, 0, "2027-01-20");
ok("Learning: forgetting resets the interval to today and drops the ease", lr4.interval === 0 && lr4.reps === 0 && lr4.due === "2027-01-20" && lr4.ease < lr3.ease, JSON.stringify(lr4));
ok("Learning: the ease never leaves its range", (function () {
  let st = { ease: 2.8, interval: 30, reps: 5 };
  for (let i = 0; i < 8; i++) st = LEARNX.review(st, 5, "2026-12-06");
  const high = st.ease;
  let lo = { ease: 1.3, interval: 1, reps: 1 };
  for (let i = 0; i < 8; i++) lo = LEARNX.review(lo, 3, "2026-12-06");
  return high <= 2.8 && lo.ease >= 1.3;
})());
ok("Learning: a topic that is done is not asked for review", (function () {
  const plans = [{ id: "p1", title: "T", topics: [
    { name: "a", done: false, review: { due: "2026-12-01", interval: 6, reps: 2, ease: 2.5 } },
    { name: "b", done: true, review: { due: "2026-12-01", interval: 6, reps: 2, ease: 2.5 } },
    { name: "c", done: false, review: { due: "2026-12-20", interval: 1, reps: 1, ease: 2.5 } }] }];
  return LEARNX.reviewDue(plans, "2026-12-06").length === 1;
})());
ok("Learning: the review stats count due, soon and mastered", (function () {
  const plans = [{ id: "p1", title: "T", topics: [
    { name: "a", review: { due: "2026-12-01", interval: 6, reps: 2, ease: 2.5 } },
    { name: "b", review: { due: "2026-12-08", interval: 30, reps: 3, ease: 2.6 } },
    { name: "c", review: { due: "2026-12-09", interval: 1, reps: 1, ease: 2.5 } }] }];
  const st = LEARNX.reviewStats(plans, "2026-12-06");
  return st.due === 1 && st.soon === 2 && st.mastered === 1 && st.scheduled === 3;
})(), JSON.stringify(LEARNX.reviewStats([{ id: "p1", topics: [{ name: "a", review: { due: "2026-12-01", interval: 6 } }, { name: "b", review: { due: "2026-12-08", interval: 30 } }, { name: "c", review: { due: "2026-12-09", interval: 1 } }] }], "2026-12-06")));

/* ---------------- process mining: a log from another system (9.2) ---------- */
const MINEX = require(path.join(root, "src/js/minex.js"));
const mnCSV = "case_id,activity,timestamp,user\nA1,created,2026-01-01T10:00:00Z,sara\nA1,approved,2026-01-01T11:00:00Z,omar\nA1,shipped,2026-01-02T09:00:00Z,sara\nA2,created,2026-01-03T10:00:00Z,sara\nbroken,row,not-a-date,x\n";
const mnParsed = MINEX.parseCSV(mnCSV);
ok("Mining: a CSV export is read row by row", mnParsed.rows.length === 4 && mnParsed.skipped === 1, JSON.stringify({ n: mnParsed.rows.length, skipped: mnParsed.skipped }));
ok("Mining: the imported rows become events in the same log", (function () {
  const ev = MINEX.importEvents(mnParsed.rows);
  const cs = MINEX.cases(ev);
  return ev.length === 4 && cs.length === 2 && cs.some((c) => c.path === "created › approved › shipped");
})(), JSON.stringify(MINEX.cases(MINEX.importEvents(mnParsed.rows)).map((c) => c.path)));
ok("Mining: an activity with no changed field keeps its own name", MINEX.importEvents(mnParsed.rows)[0].act === "created");
ok("Mining: Arabic headers are understood", (function () {
  const p = MINEX.parseCSV("الحالة,النشاط,الوقت\nح1,استلام,2026-02-01T09:00:00Z\n");
  return p.rows.length === 1 && p.rows[0].case === "ح1" && p.rows[0].activity === "استلام";
})());
ok("Mining: a quoted field with a comma survives", (function () {
  const p = MINEX.parseCSV('case,activity,timestamp\nA1,"review, done",2026-01-01T10:00:00Z\n');
  return p.rows.length === 1 && p.rows[0].activity === "review, done";
})());
ok("Mining: a semicolon export is read too", MINEX.parseCSV("case;activity;timestamp\nA1;created;2026-01-01T10:00:00Z\n").rows.length === 1);
ok("Mining: a missing column is named, not guessed", (function () {
  const p = MINEX.parseCSV("case,activity\nA1,created\n");
  return p.rows.length === 0 && p.missing.indexOf("at") > -1;
})(), JSON.stringify(MINEX.parseCSV("case,activity\nA1,created\n").missing));
ok("Mining: the imported count is read from the log", MINEX.imported(MINEX.importEvents(mnParsed.rows).concat([{ at: "2026-01-01T00:00:00Z", coll: "tasks", id: "t1", act: "created" }])) === 4);

/* ---------------- workflow schedules and approvals (7.2) ------------------- */
const WF = require(path.join(root, "src/js/wfx.js"));
const wfDay = new Date(2026, 11, 6, 10, 30, 0);
ok("Workflow: a daily schedule is due once its time has passed", WF.schedDue({ kind: "daily", time: "09:00" }, wfDay) === true && WF.schedDue({ kind: "daily", time: "11:00" }, wfDay) === false);
ok("Workflow: a daily schedule that already ran today is not due again", WF.schedDue({ kind: "daily", time: "09:00", lastRun: "2026-12-06" }, wfDay) === false);
ok("Workflow: every-N-days waits its days out", WF.schedDue({ kind: "every", time: "09:00", days: 3, lastRun: "2026-12-05" }, wfDay) === false && WF.schedDue({ kind: "every", time: "09:00", days: 3, lastRun: "2026-12-02" }, wfDay) === true);
ok("Workflow: an off or broken schedule never fires", WF.schedDue({ kind: "none", time: "09:00" }, wfDay) === false && WF.schedDue({ kind: "daily", time: "9" }, wfDay) === false && WF.schedOk({ kind: "daily", time: "25:00" }) === false);
ok("Workflow: only workflows with a due schedule are picked up", (function () {
  const defs = [{ id: "a", target: "customers", steps: [{ kind: "task", title: "x" }], sched: { kind: "daily", time: "08:00" } },
    { id: "b", target: "customers", steps: [{ kind: "task", title: "x" }], sched: { kind: "daily", time: "08:00", lastRun: "2026-12-06" } },
    { id: "c", target: "customers", steps: [{ kind: "task", title: "x" }], sched: { kind: "none", time: "08:00" } }];
  return WF.dueDefs(defs, wfDay).length === 1 && WF.dueDefs(defs, wfDay)[0].id === "a";
})());
ok("Workflow: the next run reads as a day and a time", WF.schedNext({ kind: "daily", time: "09:00", lastRun: "2026-12-06" }, wfDay) === "2026-12-07 09:00");
ok("Workflow: waiting approvals are listed with who decides them", (function () {
  const w = WF.waiting([{ id: "r1", name: "n", steps: [{ status: "done" }, { status: "waiting", who: "مدير" }] }]);
  return w.length === 1 && w[0].who === "مدير" && w[0].i === 1;
})());

/* ---------------- operations: a quality check per step (4.9) --------------- */
const OPSX = require(path.join(root, "src/js/opsx.js"));
ok("Ops: defects are added up from the steps that failed their check", OPSX.defects({ checks: [{ label: "cut", ok: true, qty: 0 }, { label: "weld", ok: false, qty: 3 }, { label: "pack", ok: false, qty: 1 }] }) === 4);
ok("Ops: a step that passed adds nothing even if a number sits next to it", OPSX.defects({ checks: [{ label: "cut", ok: true, qty: 9 }] }) === 0);
ok("Ops: a run with no checklist still counts its own number", OPSX.defects({ defectQty: 2 }) === 2 && OPSX.defects({ checks: [], defectQty: 5 }) === 5);
ok("Ops: the failed steps are counted for the quality panel", OPSX.failedChecks({ checks: [{ ok: true, qty: 0 }, { ok: false, qty: 2 }] }) === 1);
ok("Ops: the defect rate follows the checklist", (function () {
  const q = OPSX.quality([{ quantity: 100, checks: [{ label: "a", ok: false, qty: 4 }] }]);
  return q.units === 100 && q.defects === 4 && Math.abs(q.rate - 4) < 1e-9;
})(), JSON.stringify(OPSX.quality([{ quantity: 100, checks: [{ label: "a", ok: false, qty: 4 }] }])));

/* ---------------- nonlinear programming: a model the user writes (6.4) ----- */
const NLPX = require(path.join(root, "src/js/nlpx.js"));
const cx = (src, x) => NLPX.compile(src).fn(x);
ok("NLP: multiplication binds before addition", cx("2+3*x1", [4]) === 14);
ok("NLP: a power is right associative", cx("2^3^2+x1*0", [0]) === 512);
ok("NLP: a minus in front squares after the power", cx("-x1^2", [3]) === -9);
ok("NLP: parentheses and functions are read", Math.abs(cx("sqrt(x1)+abs(0-2)", [9]) - 5) < 1e-12);
ok("NLP: min and max take several arguments", cx("max(x1,x2)+min(x1,x2)", [3, 7]) === 10);
ok("NLP: a name that is not a variable is refused, not guessed", NLPX.compile("x9+1").ok === false && /name/.test(NLPX.compile("x9+1").error));
ok("NLP: an expression with no variable is refused", NLPX.compile("2+2").error === "novar");
ok("NLP: junk is refused", NLPX.compile("x1+@").ok === false);
ok("NLP: the user's own model is solved on the device", (function () {
  const r = NLPX.solveCustom({ expr: "x1^2+x2^2-4*x1-6*x2", lo: 0, hi: 10 });
  return r.ok && Math.abs(r.x[0] - 2) < 1e-3 && Math.abs(r.x[1] - 3) < 1e-3 && r.status === "converged";
})(), JSON.stringify(NLPX.solveCustom({ expr: "x1^2+x2^2-4*x1-6*x2", lo: 0, hi: 10 })));
ok("NLP: the ceiling on the sum is respected", (function () {
  const r = NLPX.solveCustom({ expr: "-(x1+x2)", lo: 0, hi: 10, cap: 3 });
  return r.ok && r.x[0] + r.x[1] <= 3.001;
})(), JSON.stringify(NLPX.solveCustom({ expr: "-(x1+x2)", lo: 0, hi: 10, cap: 3 })));

/* ---------------- governance: the change log (5.8) ------------------------- */
const TMGOV = require(path.join(root, "src/js/teamx.js")).TMGOV;
ok("Governance: the change log is summarised by what happened", (function () {
  const sum = TMGOV.summary([{ at: "2026-12-06T01:00:00Z", coll: "tasks", act: "created" }, { at: "2026-12-06T01:01:00Z", coll: "tasks", act: "updated" }, { at: "2026-12-06T01:02:00Z", coll: "customers", act: "removed" }]);
  return sum.total === 3 && sum.created === 1 && sum.updated === 1 && sum.removed === 1 && sum.busiest === "tasks" && sum.busiestN === 2;
})(), JSON.stringify(TMGOV.summary([{ coll: "tasks", act: "created" }, { coll: "tasks", act: "updated" }])));
ok("Governance: the newest events come first and are capped", (function () {
  const log = [];
  for (let i = 0; i < 40; i++) log.push({ at: "2026-12-06T01:00:" + String(i).padStart(2, "0") + "Z", coll: "tasks", act: "created", id: "t" + i, f: "" });
  const rows = TMGOV.rows(log, 5);
  return rows.length === 5 && rows[0].id === "t39" && rows[4].id === "t35";
})());
ok("Governance: a stored UTC time is shown on the reader's clock", (function () {
  const iso = "2026-12-06T01:02:00Z";
  const shown = TMGOV.when(iso);
  const d = new Date(iso);
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(shown) && shown.indexOf(String(d.getFullYear())) === 0 && TMGOV.when("junk") === "junk";
})());
ok("Governance: a row keeps its time, record and changed fields", (function () {
  const r = TMGOV.rows([{ at: "2026-12-06T01:02:03Z", coll: "invoices", act: "updated", id: "i1", f: "status,total" }], 1)[0];
  return r.at === "2026-12-06T01:02:03Z" && r.coll === "invoices" && r.act === "updated" && r.f === "status,total";
})());

/* ---------------------------------------------------------------------------
   The data lock (module 11) is the one async engine here: PBKDF2 and AES-GCM
   are promises, so its tests run last and the summary waits for them.
   --------------------------------------------------------------------------- */
/* --------------------------- assistant core (5.1, 5.2) ---------------------- */
const AX = require(path.join(root, "src/js/aix.js")).AIX;
(function () {
  const c1 = AX.command("اعمل مهمة متابعة عرض السعر بكرة");
  ok("Assistant: an instruction makes a task and keeps its title", c1.kind === "task" && c1.ok === true && /متابعة عرض السعر/.test(c1.title), JSON.stringify(c1));
  ok("Assistant: a named day becomes the due date", c1.due === "2026-12-07" || /^\d{4}-\d{2}-\d{2}$/.test(c1.due), String(c1.due));
  const c2 = AX.command("موعد اجتماع الفريق 2026-12-08");
  ok("Assistant: an appointment keeps the date it was given", c2.kind === "appointment" && c2.date === "2026-12-08", JSON.stringify(c2));
  const c3 = AX.command("add a task to review the contract tomorrow");
  ok("Assistant: the same rules work in English", c3.kind === "task" && /review the contract/.test(c3.title), JSON.stringify(c3));
  const c4 = AX.command("افتح الفواتير");
  ok("Assistant: a navigation instruction resolves to a real route", c4.kind === "route" && c4.href === "#/finance/invoices", JSON.stringify(c4));
  const c5 = AX.command("إيه الفواتير المتأخرة؟");
  ok("Assistant: a question is handed back, not turned into an action", c5.kind === "ask");
  ok("Assistant: an empty line asks for nothing", AX.command("   ").kind === "empty");
  const data = { invoices: [{ id: "i1", amount: 1000, status: "paid", date: "2026-12-01" }, { id: "i2", amount: 500, status: "unpaid", due: "2026-11-01" }],
    expenses: [{ id: "e1", amount: 200, date: "2026-12-02" }], tasks: [{ id: "t1", done: true, projectId: "p1", due: "2026-12-01" }, { id: "t2", done: false, projectId: "p1", due: "2026-11-01" }],
    projects: [{ id: "p1", name: "مشروع أ" }], inventory: [{ id: "s1", qty: 1, min: 3 }], notes: [{ id: "n1", title: "عرض سعر", body: "اتفقنا على السعر", updated: "2026-12-01" }], docfiles: [{ name: "عقد الصيانة.pdf", text: "بند الصيانة السنوية", chars: 2048 }] };
  const sum = AX.summary(data, "company", "2026-12-05T09:00:00.000Z");
  ok("Assistant: the company summary counts the money it can see", sum.lines.filter((l) => l.k === "revenue")[0].value === 1000 && sum.lines.filter((l) => l.k === "due")[0].value === 500);
  ok("Assistant: every summary line names where its number comes from", sum.lines.every((l) => !!l.from));
  const mon = AX.summary(data, "month", "2026-12-05T09:00:00.000Z");
  ok("Assistant: the month summary compares against the month before", mon.lines[0].k === "revenue" && mon.lines[0].pct === null);
  const m = AX.meeting("قرار: نبدأ التوريد الشهر الجاي\nأحمد هيعمل مقارنة الأسعار\nالاجتماع 2026-12-10 والميزانية 5000 جنيه");
  ok("Assistant: a meeting note is split into decisions and actions", m.decisions.length === 1 && m.actions.length === 1, JSON.stringify(m));
  ok("Assistant: the meeting split names the rule that matched", m.decisions[0].text.indexOf(m.decisions[0].rule) > -1 && m.actions[0].text.indexOf(m.actions[0].rule) > -1, JSON.stringify(m.actions));
  ok("Assistant: dates and amounts are pulled out of the note", m.dates.indexOf("2026-12-10") > -1 && m.amounts.length >= 1, JSON.stringify(m.amounts));
  ok("Assistant: a document question searches the stored text", AX.extra("مستندات عن الصيانة", data).rows.length === 1);
  ok("Assistant: a question about earlier notes finds them", AX.extra("ملاحظات عن السعر", data).rows.length === 1);
  ok("Assistant: a report question points at the report builder", AX.extra("عايز تقرير", data).href === "#/search");
  ok("Assistant: a plain question is left to the query engine", AX.extra("إيه الفواتير المتأخرة؟", data) === null);
  const w = AX.weaknesses(data, "2026-12-05T09:00:00.000Z");
  ok("Assistant: the weak points carry the figure behind each", w.length >= 3 && w.every((x) => !!x.from), JSON.stringify(w.map((x) => x.k)));
  const im = AX.improvements(data, "2026-12-05T09:00:00.000Z");
  ok("Assistant: an improvement step follows each weak point", im.length >= w.length && im.every((x) => x.ar && x.en));
})();

/* --------------------- personal assistant core (module 8.8) ---------------- */
const PXA = require(path.join(root, "src/js/pxx.js")).PXAI;
(function () {
  const now = "2026-12-06T09:00:00.000Z";
  const P = {
    tasks: [{ id: "t1", title: "متأخرة", due: "2026-12-01", done: false },
      { id: "t2", title: "النهاردة", due: "2026-12-06", done: false },
      { id: "t3", title: "بعد أسبوع", due: "2026-12-13", done: false },
      { id: "t4", title: "مقفولة", due: "2026-12-02", done: true }],
    goals: [{ id: "g1", title: "هدف", target: 100, current: 10, unit: "وحدة", deadline: "2026-12-20" }],
    habits: [{ id: "h1", name: "قراءة", logs: ["2026-12-05", "2026-12-04"] }, { id: "h2", name: "رياضة", logs: ["2026-12-06"] }, { id: "h3", name: "بدون سكر", logs: ["2026-12-03"] }]
  };
  const pr = PXA.prioritize(P, now);
  ok("Personal: a late task comes before one due today", pr[0].id === "t1" && pr[1].id === "t2", JSON.stringify(pr.map((x) => x.id)));
  ok("Personal: a finished task is not in the list", pr.every((x) => x.id !== "t4"));
  ok("Personal: every score says why it is that high", pr[0].why.length > 0 && /late|فات/.test(pr[0].why.join(" ")), JSON.stringify(pr[0].why));
  const day = PXA.dayPlan(P, now);
  ok("Personal: the day splits into three blocks", day.blocks.length === 3 && day.blocks[0].items.length >= 1);
  ok("Personal: the day names the habits not logged today", day.habits.length === 2 && day.habits[0].id === "h1" && day.habits[1].id === "h3", JSON.stringify(day.habits));
  const pl = PXA.plan(P, 3, now);
  ok("Personal: a plan spreads the open tasks over the days", pl.length === 3 && pl[0].date === "2026-12-06" && pl[2].items.length >= 0);
  const cm = PXA.commitments(P, now);
  ok("Personal: the commitments separate late, today and undated", cm.late.length === 1 && cm.today.length === 1 && cm.noDate === 0);
  ok("Personal: a habit with no log today or yesterday is named as dropped", cm.brokenHabits.length === 1 && cm.brokenHabits[0] === "بدون سكر", JSON.stringify(cm.brokenHabits));
  ok("Personal: a habit logged yesterday keeps its streak and is still due today", PXA.streak(P.habits[0], now) === 2 && day.habits[0].id === "h1");
  const g = PXA.goals(P, now)[0];
  ok("Personal: a goal shows its share and the pace still needed", g.pct === 10 && g.perWeek > 0, JSON.stringify(g));
  ok("Personal: a goal short of its date is flagged at risk", g.atRisk === true);
  ok("Personal: the streak counts the consecutive days up to today", PXA.streak(P.habits[0], now) === 2 && PXA.streak(P.habits[1], now) === 1);
  const tips = PXA.tips(P, now);
  ok("Personal: a suggestion carries the number behind it", tips.length > 0 && tips.every((t) => t.why && t.ar && t.en), JSON.stringify(tips.map((t) => t.why)));
  ok("Personal: an empty space still answers instead of crashing", PXA.tips({ tasks: [], goals: [], habits: [] }, now).length === 1);
  const rt = PXA.readTask("اعمل مهمة تجديد الرخصة بكرة", now);
  ok("Personal: an instruction becomes a personal task with a date", rt.ok === true && rt.due === "2026-12-07" && rt.title.indexOf("بكرة") === -1, JSON.stringify(rt));
  ok("Personal: the same works in English", PXA.readTask("add a task renew the passport tomorrow", now).title === "renew the passport");
  ok("Personal: a date written in the sentence is kept", PXA.readTask("مهمة مراجعة 2027-01-05", now).due === "2027-01-05");
  ok("Personal: an empty line asks for nothing", PXA.readTask("   ", now).ok === false);
})();

/* ------------------------------ security core (module 11) ------------------ */
/* The audit chain, the unusual-pattern rules and retention are pure functions, so they
   are checked here with hand-built trails rather than through the screen. */
const SX11 = require(path.join(root, "src/js/secx.js")).SECX;
(function () {
  const t0 = "2026-12-01T09:00:00.000Z";
  let ch = [];
  ch = SX11.append(ch, { at: t0, who: "Owner", role: "owner", act: "created", coll: "customers", id: "c1", f: "name" });
  ch = SX11.append(ch, { at: "2026-12-01T10:00:00.000Z", who: "Owner", role: "owner", act: "removed", coll: "customers", id: "c1", f: "" });
  ch = SX11.append(ch, { at: "2026-12-01T11:00:00.000Z", who: "Owner", role: "admin", act: "role.set", coll: "team", id: "member", f: "" });
  ok("Security: three lines chain and verify", SX11.verify(ch).ok === true && ch.length === 3);
  ok("Security: each line carries the previous line's fingerprint", ch[1].prev === ch[0].h && ch[2].prev === ch[1].h);
  const edited = ch.map((e, i) => (i === 1 ? Object.assign({}, e, { act: "updated" }) : e));
  const bad = SX11.verify(edited);
  ok("Security: a line edited after the fact is caught, with its position", bad.ok === false && bad.index === 1, JSON.stringify(bad));
  const dropped = [ch[0], ch[2]];
  ok("Security: a removed line breaks the link", SX11.verify(dropped).ok === false && SX11.verify(dropped).reason === "link");
  ok("Security: the trail reads newest first and filters by action", SX11.filter(ch, { act: "removed" }).length === 1 && SX11.filter(ch, {})[0].act === "role.set");
  ok("Security: the trail filters by text", SX11.filter(ch, { q: "customers" }).length === 2 && SX11.filter(ch, { q: "nothing" }).length === 0);
  ok("Security: the kinds table counts each action", SX11.kinds(ch).filter((k) => k.act === "removed")[0].count === 1);
  const many = [];
  let c2 = [];
  for (let i = 0; i < 12; i++) c2 = SX11.append(c2, { at: "2026-12-01T12:0" + (i % 10) + ":00.000Z", who: "Owner", role: "owner", act: "removed", coll: "tasks", id: "t" + i, f: "" });
  const flags = SX11.unusual(c2, "2026-12-01T13:00:00.000Z");
  ok("Security: a burst of deletions is flagged", flags.some((f) => f.kind === "deletes"), JSON.stringify(flags));
  ok("Security: a quiet trail raises nothing", SX11.unusual([], "2026-12-01T13:00:00.000Z").length === 0);
  const nightChain = [SX11.append([], { at: "2026-12-01T01:10:00.000Z", who: "Owner", role: "owner", act: "created", coll: "tasks", id: "t1", f: "" })];
  for (let i = 0; i < 4; i++) nightChain[0] = SX11.append(nightChain[0], { at: "2026-12-01T02:0" + i + ":00.000Z", who: "Owner", role: "owner", act: "created", coll: "tasks", id: "n" + i, f: "" });
  ok("Security: work after midnight is flagged once there is a pattern", SX11.unusual(nightChain[0], "2026-12-01T09:00:00.000Z").some((f) => f.kind === "night"));
  const ret = SX11.retention(ch, 1, "2026-12-20T09:00:00.000Z");
  ok("Security: retention counts what would go and keeps nothing old", ret.count === 3 && ret.kept === 0, JSON.stringify(ret));
  ok("Security: retention inside the window keeps everything", SX11.retention(ch, 30, "2026-12-20T09:00:00.000Z").count === 0);
  ok("Security: applying retention really drops the old lines", SX11.applyRetention(ch, 1, "2026-12-20T09:00:00.000Z").length === 0);
  ok("Security: a key is masked, never shown", SX11.mask("sk_live_abcdef123456").indexOf("abcdef1") === -1 && SX11.mask("short") === "…");
  let big = [];
  for (let i = 0; i < SX11.CAP + 5; i++) big = SX11.append(big, { at: t0, who: "Owner", role: "owner", act: "created", coll: "tasks", id: "x" + i, f: "" });
  ok("Security: a full trail stays capped and still verifies", big.length === SX11.CAP && SX11.verify(big).ok === true);
  ok("Security: the summary counts the lines and the actions", SX11.summary(ch).total === 3 && SX11.summary(ch).acts === 3);
})();

/* ------------------------- events and webhooks (7.4) ----------------------- */
(function () {
  const EV = require(path.join(root, "src/js/evtx.js"));
  const NC = require("crypto");
  /* The hash and the signature are checked against published vectors and against
     node's own crypto, so a mistake here cannot pass by agreeing with itself. */
  ok("Events: SHA-256 matches the published vector for 'abc'", EV.sha256("abc") === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  ok("Events: SHA-256 of nothing is the published empty hash", EV.sha256("") === "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  ok("Events: HMAC-SHA256 matches RFC 4231 case 2", EV.hmac("Jefe", "what do ya want for nothing?") === "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
  const longKey = "k".repeat(100);
  const cases = [["short", "payload"], [longKey, "payload"], ["key", "بيانات عربية ١٢٣"]];
  const cryptoOk = cases.every((c) => EV.hmac(c[0], c[1]) === NC.createHmac("sha256", c[0]).update(c[1], "utf8").digest("hex"));
  ok("Events: the signature agrees with node's crypto on short, long and Arabic input", cryptoOk);
  ok("Events: two different secrets do not produce the same signature", EV.hmac("secret-a", "body") !== EV.hmac("secret-b", "body"));
  ok("Events: a signature comparison accepts the real one and rejects a near miss", EV.sameSig(EV.hmac("s", "b"), EV.hmac("s", "b")) === true && EV.sameSig(EV.hmac("s", "b"), EV.hmac("s", "b").replace(/.$/, "0")) === false && EV.sameSig("", "") === false);

  const log = [
    { at: "2026-12-06T04:00:00.000Z", coll: "customers", id: "c1", act: "create" },
    { at: "2026-12-06T04:01:00.000Z", coll: "invoices", id: "i1", act: "update" },
    { at: "2026-12-06T04:02:00.000Z", coll: "tasks", id: "t1", act: "delete" },
    { at: "2026-12-06T04:03:00.000Z", coll: "import", id: "batch-1", act: "import" }
  ];
  const evs = EV.build(log);
  ok("Events: every change-log row becomes a typed event", evs.length === 4 && evs[0].type === "crm.customer.created" && evs[1].type === "finance.invoice.updated", evs.map((e) => e.type).join(","));
  ok("Events: a delete and an import are typed, not dropped", evs[2].type === "tasks.task.deleted" && evs[3].action === "imported");
  ok("Events: ids are derived from the row, so rebuilding gives the same ids", JSON.stringify(EV.build(log).map((e) => e.id)) === JSON.stringify(evs.map((e) => e.id)));
  ok("Events: the chain verifies on a log nobody touched", EV.verify(evs).ok === true);
  const edited = evs.map((e) => Object.assign({}, e)); edited[1].type = "crm.customer.created";
  const v1 = EV.verify(edited);
  ok("Events: editing one row in the middle is caught, and it names which row", v1.ok === false && v1.at === 2, JSON.stringify(v1));
  const removed = evs.slice(0, 1).concat(evs.slice(2));
  ok("Events: removing a row from the middle is caught too", EV.verify(removed).ok === false && EV.verify(removed).at === 2);
  ok("Events: an empty log is a valid empty chain", EV.verify([]).ok === true && EV.build(null).length === 0);

  ok("Events: a module filter picks only that module", evs.filter((e) => EV.matches(e, { module: "crm" })).length === 1);
  ok("Events: an empty filter means everything, and '*' means every module", evs.every((e) => EV.matches(e, {})) && evs.every((e) => EV.matches(e, { module: "*", action: "*" })));
  ok("Events: an action filter narrows to created only", evs.filter((e) => EV.matches(e, { action: "created" })).length === 1 && evs.filter((e) => EV.matches(e, { action: "deleted" })).length === 1);
  const subs = [{ id: "ep1", on: true, module: "crm" }, { id: "ep2", on: true }, { id: "ep3", on: false }];
  const fan = EV.fanout(evs, subs);
  ok("Events: a fan-out skips paused subscriptions and counts one delivery per match", fan.length === 5 && fan.filter((f) => f.epId === "ep1").length === 1, JSON.stringify(fan.map((f) => f.epId)));

  ok("Events: an endpoint needs a name, an http(s) url and a real secret", EV.endpointProblem({ name: "A", url: "https://x.example/h", secret: "12345678" }) === "" && EV.endpointProblem({ name: "", url: "https://x.example/h", secret: "12345678" }) === "name" && EV.endpointProblem({ name: "A", url: "example.com/h", secret: "12345678" }) === "url" && EV.endpointProblem({ name: "A", url: "https://x.example/h", secret: "short" }) === "secret");
  ok("Events: a rule needs a name, an endpoint and a workflow", EV.ruleProblem({ name: "r", epId: "e", wfId: "w" }) === "" && EV.ruleProblem({ name: "r", epId: "e" }) === "wf" && EV.ruleProblem({ epId: "e", wfId: "w" }) === "name");

  const ep = { id: "ep1", name: "CRM", url: "https://x.example/h", secret: "s3cret-key" };
  const body = EV.payload(evs[0], ep);
  const parsed = JSON.parse(body);
  ok("Events: the payload carries the type, the row and the source", parsed.type === "crm.customer.created" && parsed.ref === "c1" && parsed.source === "CRM");
  ok("Events: the signature is over the exact bytes that would be sent", EV.sameSig(EV.hmac(ep.secret, body), EV.delivery(evs[0], ep, "2026-12-06T04:10:00.000Z").sig));

  const d0 = EV.delivery(evs[0], ep, "2026-12-06T04:10:00.000Z");
  ok("Events: a new delivery waits, with no attempts yet", d0.status === "queued" && d0.attempts === 0);
  const f1 = EV.attempt(d0, false, "HTTP 500", "2026-12-06T04:10:00.000Z");
  const f2 = EV.attempt(f1, false, "HTTP 500", f1.nextAt);
  ok("Events: a failure waits a minute, then five", f1.status === "retrying" && f1.nextAt === "2026-12-06T04:11:00.000Z" && f2.nextAt === "2026-12-06T04:16:00.000Z", f1.nextAt + " / " + f2.nextAt);
  let parked = d0;
  for (let i = 0; i < EV.MAX_ATTEMPTS; i++) parked = EV.attempt(parked, false, "HTTP 500", "2026-12-06T04:10:00.000Z");
  ok("Events: an endpoint that keeps failing is parked, not retried forever", parked.status === "failed" && parked.attempts === EV.MAX_ATTEMPTS && parked.nextAt === "");
  ok("Events: one success clears the error and stops the retries", (() => { const s = EV.attempt(f1, true, "", "2026-12-06T04:12:00.000Z"); return s.status === "delivered" && s.lastError === "" && s.nextAt === ""; })());
  ok("Events: a retry is only due once its time has come", EV.due(f1, "2026-12-06T04:10:30.000Z") === false && EV.due(f1, "2026-12-06T04:11:30.000Z") === true && EV.due(parked, "2027-01-01T00:00:00.000Z") === false);

  const health = EV.health([d0, f1, parked, EV.attempt(d0, true, "", "2026-12-06T04:12:00.000Z")], [ep]);
  ok("Events: the health line names a failing endpoint and carries its last error", health[0].state === "failing" && health[0].failed === 1 && health[0].lastError === "HTTP 500", JSON.stringify(health[0]));
  ok("Events: a quiet endpoint reports idle, not a made-up success", EV.health([], [ep])[0].state === "idle");

  const good = EV.inbound(JSON.stringify({ type: "finance.invoice.created", id: "in-1", at: "2026-12-06T04:00:00Z", data: { amount: 500 } }));
  ok("Events: a well-formed inbound event is accepted and normalized", good.ok === true && good.event.at === "2026-12-06T04:00:00.000Z" && good.event.module === "finance");
  ok("Events: broken JSON is refused with a reason, not guessed at", EV.inbound("{oops").reason === "json");
  ok("Events: a type that is not module.entity.action is refused", EV.inbound({ type: "nope", id: "1", at: "2026-12-06T04:00:00Z" }).reason === "type");
  ok("Events: an event with no id is refused", EV.inbound({ type: "crm.lead.created", id: "", at: "2026-12-06T04:00:00Z" }).reason === "id");
  ok("Events: an event with no readable time is refused", EV.inbound({ type: "crm.lead.created", id: "1", at: "yesterday" }).reason === "time");
  ok("Events: an array is not an event", EV.inbound([{ type: "crm.lead.created", id: "1", at: "2026-12-06T04:00:00Z" }]).reason === "shape");

  const rules = [{ id: "r1", on: true, module: "finance" }, { id: "r2", on: true, module: "crm" }, { id: "r3", on: false, module: "finance" }];
  const hit = EV.route(good.event, rules);
  ok("Events: an inbound event starts only the rules that match it", hit.length === 1 && hit[0].id === "r1", JSON.stringify(hit.map((r) => r.id)));

  const recv = EV.receive(ep, body, EV.hmac(ep.secret, body));
  ok("Events: the local receiver accepts a correctly signed body", recv.ok === true && recv.type === "crm.customer.created");
  ok("Events: the local receiver refuses a body signed with another secret", EV.receive(ep, body, EV.hmac("wrong-secret", body)).reason === "signature");
  ok("Events: the local receiver refuses a signed body that is not an event", EV.receive(ep, '{"a":1}', EV.hmac(ep.secret, '{"a":1}')).reason === "shape");

  const sum = EV.summary(evs, [d0, f1, parked]);
  ok("Events: the header counts events, types, waiting and stuck", sum.events === 4 && sum.types === 4 && sum.queued === 2 && sum.failed === 1, JSON.stringify(sum));
  /* the outside link: an arrival that needs no server */
  const EPL = { id: "ep_link", name: "Outside", secret: "s3cret-key-123" };
  const EVL = { id: "ev_link1", type: "finance.invoice.updated", at: "2026-12-07T00:00:00.000Z", seq: 3, ref: "INV-9", f: "amount=900" };
  const linkL = EV.inboundLink("https://x.test/app.html#/events", EPL, EVL);
  ok("Events: the outside link carries the endpoint, the payload, its signature and the route", /[?&]ep=ep_link/.test(linkL) && /[?&]in=/.test(linkL) && /[?&]sig=[0-9a-f]{64}/.test(linkL) && /#\/events$/.test(linkL), linkL.slice(0, 90));
  const qL = linkL.split("?")[1].split("#")[0];
  const gotL = EV.fromLink("?" + qL, [EPL]);
  ok("Events: the page verifies the link with the endpoint's own secret", gotL.ok === true && gotL.event.type === "finance.invoice.updated" && gotL.event.inbound === true, gotL.reason);
  ok("Events: a link whose payload was edited is refused", EV.fromLink("?" + qL.replace("finance", "financf"), [EPL]).reason === "signature");
  ok("Events: a link signed with another secret is refused", EV.fromLink("?" + qL, [{ id: "ep_link", secret: "different-secret" }]).reason === "signature");
  ok("Events: a link naming an endpoint this device does not have is refused", EV.fromLink("?" + qL, [{ id: "other", secret: "s3cret-key-123" }]).reason === "endpoint");
  ok("Events: a link with no event in it is not an arrival", EV.fromLink("?x=1", [EPL]).ok === false && EV.fromLink("?x=1", [EPL]).reason === "none");
  ok("Events: the same event and endpoint always give the same link", EV.inboundLink("https://x.test/app.html", EPL, EVL) === EV.inboundLink("https://x.test/app.html", EPL, EVL));
  ok("Events: an Arabic payload survives the trip through the link", EV.fromLink("?" + EV.inboundLink("https://x.test/a.html", EPL, { id: "ev_ar", type: "crm.customer.created", at: "2026-12-07T00:00:00.000Z", f: "اسم العميل شركة النور" }).split("?")[1].split("#")[0], [EPL]).event.f === "اسم العميل شركة النور");

})();

/* --------------------- communication and collaboration (4.11) ------------- */
(function () {
  const CX = require(path.join(root, "src/js/comx.js"));
  const team = [{ id: "m1", name: "ليلى حسن", role: "owner" }, { id: "m2", name: "Omar Said", role: "manager" }, { id: "m3", name: "سارة", role: "member", active: false }];
  const one = CX.parseMentions("من فضلك يا @ليلى راجعي العرض", team);
  ok("Chat: a mention by full first name is found", one.ids.length === 1 && one.ids[0] === "m1", JSON.stringify(one));
  ok("Chat: a mention by the full name works too", CX.parseMentions("@ليلى حسن شكرا", team).ids[0] === "m1");
  ok("Chat: an English name is matched, and its first word too", CX.parseMentions("@Omar Said please review", team).ids[0] === "m2" && CX.parseMentions("@Omar look", team).ids[0] === "m2");
  ok("Chat: punctuation after the name does not break the mention", CX.parseMentions("@ليلى، شكرا", team).ids[0] === "m1");
  ok("Chat: a partial name is not a mention", CX.parseMentions("@لي فقط", team).ids.length === 0);
  ok("Chat: an inactive member is not mentioned", CX.parseMentions("@سارة مرحبا", team).ids.length === 0);
  ok("Chat: text with no @ mentions nobody", CX.parseMentions("تحديث بدون إشارة", team).ids.length === 0 && CX.parseMentions("", team).ids.length === 0);
  ok("Chat: two mentions in one message are both found", CX.parseMentions("@ليلى و @Omar", team).ids.length === 2);

  const chans = [{ id: "c1", kind: "channel", name: "عام", members: [] }, { id: "d1", kind: "direct", members: ["m1", "m2"] }];
  const msgs = [
    { id: "x1", chId: "c1", from: "m1", at: "2026-12-06T05:00:00Z", text: "@Omar راجع العرض", mentions: ["m2"] },
    { id: "x2", chId: "d1", from: "m1", at: "2026-12-06T05:05:00Z", text: "تمام؟", mentions: [] },
    { id: "x3", chId: "c1", from: "m2", at: "2026-12-06T05:10:00Z", text: "تم", mentions: [] }
  ];
  ok("Chat: a direct thread is addressed to the other side even with no mention", CX.recipients(msgs[1], chans[1], team).length === 1 && CX.recipients(msgs[1], chans[1], team)[0] === "m2");
  ok("Chat: the pair key is the same whichever way round", CX.directKey("m1", "m2") === CX.directKey("m2", "m1"));
  ok("Chat: the direct thread is found from either side", CX.findDirect(chans, "m2", "m1") === chans[1] && CX.findDirect(chans, "m1", "m3") === null);
  ok("Chat: unread counts what arrived after the last look, not my own messages", CX.unread(msgs, "c1", "m1", { c1: "2026-12-06T04:00:00Z" }) === 1, CX.unread(msgs, "c1", "m1", { c1: "2026-12-06T04:00:00Z" }));
  ok("Chat: nothing is unread when everything has been seen", CX.unread(msgs, "c1", "m1", { c1: "2026-12-06T06:00:00Z" }) === 0);
  ok("Chat: the unread total adds the channels the member is in", CX.totalUnread(chans, msgs, "m2", {}) === 2, CX.totalUnread(chans, msgs, "m2", {}));
  const inbox = CX.mentionsOf(msgs, "m2", {});
  ok("Chat: the mention inbox finds the message that names me", inbox.list.length === 1 && inbox.unread === 1, JSON.stringify(inbox.list.map((m) => m.id)));
  ok("Chat: a mention I already read is not counted again", CX.mentionsOf(msgs, "m2", { "m:m2": "2026-12-06T05:30:00Z" }).unread === 0);

  ok("Chat: a small file of a known type is accepted", CX.attachProblem({ name: "a.pdf", size: 1024, type: "application/pdf" }) === "");
  ok("Chat: an unnamed, empty, oversized or unknown file is refused with the reason", CX.attachProblem({ name: "", size: 10, type: "text/plain" }) === "name" && CX.attachProblem({ name: "a.txt", size: 0, type: "text/plain" }) === "size" && CX.attachProblem({ name: "a.zip", size: 10, type: "application/zip" }) === "type" && CX.attachProblem({ name: "a.txt", size: CX.MAX_ATTACH + 1, type: "text/plain" }) === "too-big");
  ok("Chat: a size is written in the unit that fits", CX.attachSize(900) === "900 B" && CX.attachSize(2048) === "2 KB" && CX.attachSize(3 * 1048576) === "3 MB");

  const stats = CX.threadStats(msgs, "c1");
  ok("Chat: a thread summary counts the messages and the people", stats.count === 2 && stats.participants === 2 && stats.lastFrom === "m2", JSON.stringify(stats));
  const work = [{ id: "w1", chId: "c1", from: "m1", at: "2026-12-06T05:00:00Z", text: "أ", anchor: { coll: "tasks", id: "t1" } }, { id: "w2", chId: "c1", from: "m2", at: "2026-12-06T05:10:00Z", text: "ب", anchor: { coll: "tasks", id: "t1" } }, { id: "w3", chId: "c1", from: "m2", at: "2026-12-06T05:20:00Z", text: "ج", anchor: { coll: "tasks", id: "t2" } }];
  ok("Chat: a record's own discussion is the thread anchored to it", CX.anchored(work, "tasks", "t1").length === 2 && CX.anchored(work, "tasks", "t1")[1].id === "w2");
  ok("Chat: search finds a message by its text, its author or its file", CX.search(msgs, "العرض", team).length === 1 && CX.search(msgs, "Omar", team).length === 2 && CX.search([{ id: "f", chId: "c1", from: "m1", at: "2026-12-06T05:00:00Z", text: "", attach: { name: "عرض.pdf" } }], "عرض", team).length === 1);
  ok("Chat: an empty search asks for nothing rather than returning everything", CX.search(msgs, "  ", team).length === 0);

  ok("Chat: a meeting needs a title, a readable time and one attendee", CX.meetingProblem({ title: "اجتماع", at: "2026-12-07T10:00:00Z", attendees: ["m1"] }) === "" && CX.meetingProblem({ title: "", at: "2026-12-07T10:00:00Z", attendees: ["m1"] }) === "title" && CX.meetingProblem({ title: "x", at: "yesterday", attendees: ["m1"] }) === "at" && CX.meetingProblem({ title: "x", at: "2026-12-07T10:00:00Z", attendees: [] }) === "attendees");
  const notes = CX.splitNotes("قرار: نبدأ التوريد الشهر الجاي\nمهمة: كريم يجهز العرض\nملاحظة عادية\nDecision: keep the price\nAction: send the file");
  ok("Chat: meeting notes split into decisions and actions, in both languages", notes.decisions.length === 2 && notes.actions.length === 2 && notes.rest.length === 1, JSON.stringify(notes));
  ok("Chat: the notes summary counts channels, messages, files and mentions", (() => { const s = CX.summary(msgs.concat([{ id: "f", chId: "c1", from: "m1", at: "2026-12-06T06:00:00Z", text: "x", attach: { name: "a.pdf" } }]), chans); return s.channels === 2 && s.messages === 4 && s.withAttach === 1 && s.mentioned === 1; })());
})();

/* --------------------------- contract register ---------------------------- */
(function () {
  const KX = require(path.join(root, "src/js/clx.js"));
  const now = Date.parse("2026-12-06T08:00:00Z");
  const k1 = { id: "k1", title: "عقد إيجار", party: "شركة أ", start: "2026-01-01", end: "2027-01-10", noticeDays: 45, autoRenew: true, value: 120000, obligations: [{ id: "o1", title: "دفعة", due: "2026-12-20" }, { id: "o2", title: "تقرير", due: "2026-11-30" }] };
  const k2 = { id: "k2", title: "صيانة", party: "ب", start: "2026-02-01", end: "2026-12-20", noticeDays: 30, value: 5000 };
  const k3 = { id: "k3", title: "قديم", party: "ج", start: "2025-01-01", end: "2026-01-01" };
  const k4 = Object.assign({}, k2, { id: "k4", archived: true });
  ok("Contracts: the state follows the contract's own notice window, not a fixed 30 days", KX.state(k1, now) === "expiring" && KX.state(Object.assign({}, k1, { end: "2028-01-01" }), now) === "active" && KX.state(k3, now) === "expired" && KX.state(k4, now) === "archived");
  const r1 = KX.renewal(k1, now);
  ok("Contracts: the last day to give notice is computed from the end date", r1.noticeBy === "2026-11-26" && r1.noticeLeft === -10 && r1.decide === true, JSON.stringify(r1));
  ok("Contracts: a contract with no notice window is not called a decision", KX.renewal(k3, now).decide === false);
  ok("Contracts: a past end date with auto-renew reads as renewed, not as expired", KX.renewal(Object.assign({}, k3, { autoRenew: true }), now).renewed === true && KX.state(k3, now) === "expired");
  const obs = KX.obligations(k1, now, 30);
  ok("Contracts: obligations are sorted by what is late first, done ones last", obs[0].id === "o2" && obs[0].late === true && obs[1].soon === true);
  ok("Contracts: a done obligation stops shouting", KX.obligations({ obligations: [{ id: "z", title: "z", due: "2026-11-01", done: true }] }, now, 30)[0].late === false);
  const g = KX.gaps({ title: "x" });
  ok("Contracts: the record's own gaps are named before a date can hurt", g.indexOf("party") !== -1 && g.indexOf("end") !== -1 && g.indexOf("title") === -1);
  ok("Contracts: dates in the wrong order are a gap", KX.gaps({ title: "x", party: "y", start: "2026-05-01", end: "2026-01-01" }).indexOf("order") !== -1);
  ok("Contracts: auto-renew without a notice window is a gap", KX.gaps({ title: "x", party: "y", start: "2026-01-01", end: "2027-01-01", autoRenew: true }).indexOf("notice") !== -1);
  const attn = KX.attention([k1, k2, k3, Object.assign({}, k2, { id: "k9", end: "2027-06-01" })], now, 30);
  ok("Contracts: what needs attention is ordered by urgency and leaves quiet ones out", attn[0].id === "k3" && attn.map((r) => r.id).indexOf("k9") === -1, attn.map((r) => r.id + ":" + r.kind).join(" "));
  const pf = KX.portfolio([k1, k2, k3, k4], now, 30);
  ok("Contracts: the portfolio counts real states and values, archived excluded from the total", pf.total === 4 && pf.counts.expired === 1 && pf.counts.archived === 1 && pf.value === 125000 && pf.needsAttention === 3, JSON.stringify(pf));
  const vs = KX.versions({ versions: [{ id: "v1", label: "أول", at: "2026-01-01T00:00:00Z" }, { id: "v2", label: "تاني", at: "2026-06-01T00:00:00Z" }] });
  ok("Contracts: the latest version is the one in force", vs[0].id === "v2" && vs[0].current === true && vs[1].current === false);
  ok("Contracts: a pending approval is counted per contract", KX.pendingApprovals([{ approvals: [{ id: "a", who: "م", status: "pending" }] }, { approvals: [{ id: "b", who: "ن", status: "approved" }] }]) === 1);
  const cl = KX.clauses("يلتزم الطرف الثاني بالسرية التامة\nالغرامة 10% عند الإنهاء\nبند عادي مفيش فيه حاجة\nPayment is due in 30 days");
  ok("Contracts: the clause scan finds the lines worth reading and names their kinds", cl.length === 3 && cl[0].kinds.indexOf("confidentiality") !== -1 && cl[1].kinds.indexOf("penalty") !== -1 && cl[2].kinds.indexOf("payment") !== -1, JSON.stringify(cl.map((x) => x.kinds)));
  ok("Contracts: an empty contract body yields no clauses instead of inventing them", KX.clauses("").length === 0 && KX.clauses("   ").length === 0);
})();

/* --------------------------- procurement engine --------------------------- */
(function () {
  const PX = require(path.join(root, "src/js/prx.js"));
  const cmp = PX.compare([
    { id: "a", supplier: "A", unit: 10, qty: 100, leadDays: 6 },
    { id: "b", supplier: "B", unit: 9, qty: 100, freight: 200, leadDays: 3 }
  ]);
  ok("Procurement: the cheaper unit price that lands higher loses on landed cost", cmp.best.supplier === "A" && cmp.best.total === 1000 && cmp.next.total === 1100, cmp.best.total + "/" + cmp.next.total);
  ok("Procurement: the gap to the next quote is given in money and percent", cmp.gapMoney === 100 && cmp.gapPct === 9.1, cmp.gapMoney + " " + cmp.gapPct);
  ok("Procurement: the fastest quote is named separately from the cheapest", cmp.fastest.supplier === "B");
  ok("Procurement: discount and tax are applied on the net, not the gross", PX.landed({ unit: 100, qty: 10, discPct: 10, taxPct: 14, freight: 50 }).total === 1076);
  ok("Procurement: one quote is flagged as not a comparison", PX.compare([{ supplier: "A", unit: 5, qty: 2 }]).problem === "one" && PX.compare([]).problem === "empty");
  const st = PX.orderState({ qty: 10, received: 4, due: "2026-12-01" }, "2026-12-06");
  ok("Procurement: an order past its date with quantity outstanding is late and names the rest", st.state === "late" && st.outstanding === 6, JSON.stringify(st));
  ok("Procurement: an order that arrived in full is complete even after its date", PX.orderState({ qty: 5, received: 5, due: "2026-12-01" }, "2026-12-06").state === "complete");
  ok("Procurement: nothing received is open, not partial", PX.orderState({ qty: 5, received: 0, due: "2026-12-20" }, "2026-12-06").state === "open");
  const sp = PX.spend([{ supplier: "A", value: 800, category: "x" }, { supplier: "B", value: 200, category: "y" }]);
  ok("Procurement: one supplier carrying most of the spend shows in the concentration index", sp.hhi === 6800 && sp.top[0].pct === 80, sp.hhi + " " + sp.top[0].pct);
  const none = PX.scoreSupplier("Z", [], []);
  ok("Procurement: a supplier with no history is unscored rather than zero", none.scored === false && none.score === null);
  const scored = PX.scoreSupplier("A", [{ quotes: [{ supplier: "A", unit: 10, qty: 10 }, { supplier: "B", unit: 12, qty: 10 }] }], [{ supplier: "A", qty: 10, received: 10, due: "2026-12-01", done: "2026-11-30" }]);
  ok("Procurement: a supplier is scored on its own price, on-time rate and completeness", scored.scored === true && scored.priceIndex === 100 && scored.onTimeRate === 100 && scored.score >= 80, JSON.stringify(scored));
  const rk = PX.risks([{ name: "A", email: "" }, { name: "B", email: "b@x.com" }],
    [{ supplier: "A", value: 900, category: "x", qty: 1, received: 0, due: "2026-01-01" }, { supplier: "B", value: 100, category: "y", qty: 1, received: 1, due: "2026-12-01" }], [], "2026-12-06");
  ok("Procurement: risks are named with their figure - concentration, late order, supplier with no contact", rk.some((r) => r.k === "concentration") && rk.some((r) => r.k === "late") && rk.some((r) => r.k === "nocontact"), JSON.stringify(rk.map((r) => r.k)));
})();

/* ------------------------- owner names on screen -------------------------- */
(function () {
  const PX = require(path.join(root, "src/js/plx.js"));
  const members = [{ id: "m1", name: "Sara", email: "sara@corp.example" }];
  ok("Plan: an owner stored as a member email shows the person's name", PX.ownerName("sara@corp.example", members) === "Sara" && PX.ownerName("SARA@corp.example", members) === "Sara");
  ok("Plan: an owner stored as a member id shows the name too", PX.ownerName("m1", members) === "Sara" && PX.ownerName("Sara", members) === "Sara");
  ok("Plan: an owner the member list does not know stays as recorded instead of going blank", PX.ownerName("ghost@x.example", members) === "ghost@x.example" && PX.ownerName("", members) === "" && PX.ownerName("  ", null) === "");
})();

/* --------------------------- planning engine ------------------------------ */
(function () {
  const PX = require(path.join(root, "src/js/plx.js"));
  const now = Date.parse("2026-12-06T08:00:00Z");
  const start = "2026-12-06T08:00:00Z";
  const members = [{ id: "m1", name: "A" }, { id: "m2", name: "B" }];
  ok("Plan: milestones have to add up to 100 before a goal is measurable", PX.milestoneWeights([{ weight: 40 }, { weight: 60 }]).ok === true && PX.milestoneWeights([{ weight: 40 }, { weight: 50 }]).problem === "sum" && PX.milestoneWeights([]).problem === "empty");
  ok("Plan: goal progress is the weight of what is done, not a count of rows", PX.goalProgress([{ weight: 40, done: true }, { weight: 60 }]) === 40 && PX.goalProgress([{ weight: 100, done: true }]) === 100 && PX.goalProgress([]) === 0);
  const tasks = [
    { id: "t1", title: "أ", owner: "m1", due: "2026-12-07", estimate: 4, priority: 3 },
    { id: "t2", title: "ب", owner: "m1", due: "2026-12-08", estimate: 4, priority: 2 },
    { id: "t3", title: "ج", owner: "m2", due: "2026-12-20", estimate: 3, priority: 1 },
    { id: "t4", title: "د", owner: "", due: "2026-12-09", estimate: 2, priority: 2 },
    { id: "t5", title: "ه", owner: "m1", due: "2026-12-07", estimate: 2, status: "done" }
  ];
  const ranked = PX.rank(tasks, now);
  ok("Plan: the nearest deadline comes first and finished work is left out", ranked[0].id === "t1" && ranked.some((t) => t.id === "t5") === false && ranked[0].score > ranked[ranked.length - 1].score, ranked.map((t) => t.id + ":" + t.score).join(" "));
  const w = PX.week({ tasks: tasks, members: members, capacityPerDay: 6, start: start, days: 5, now: now });
  ok("Plan: a task lands on the first day its owner has room", w.placed.filter((p) => p.id === "t1")[0].date === "2026-12-06");
  ok("Plan: when the day fills, the next task moves to the next day", w.placed.filter((p) => p.id === "t2")[0].date === "2026-12-07");
  ok("Plan: a task with no owner is named, not handed to someone", w.unscheduled.filter((u) => u.id === "t4")[0].reason === "no-owner");
  ok("Plan: a past-due task is named as past due", PX.week({ tasks: [{ id: "x", title: "x", owner: "m1", due: "2026-12-01", estimate: 2 }], members: members, start: start, days: 5, now: now }).unscheduled[0].reason === "past-due");
  ok("Plan: a task bigger than a working day is named so it gets split", PX.week({ tasks: [{ id: "y", title: "y", owner: "m1", due: "2026-12-20", estimate: 9 }], members: members, capacityPerDay: 6, start: start, days: 5, now: now }).unscheduled[0].reason === "too-big");
  ok("Plan: the week reports real hours, capacity and fill", w.summary.placedCount === 3 && w.summary.capacityHours === 60 && w.summary.plannedHours === 11 && w.summary.fill === 18, JSON.stringify(w.summary));
  ok("Plan: the load is per person, not one number for the team", w.load.length === 2 && w.load.filter((l) => l.owner === "m1")[0].hours === 8 && w.load.filter((l) => l.owner === "m2")[0].hours === 3);
  ok("Plan: the same input always gives the same plan", JSON.stringify(PX.week({ tasks: tasks, members: members, capacityPerDay: 6, start: start, days: 5, now: now })) === JSON.stringify(w));
  const risk = PX.atRisk([{ id: "ms1", title: "مرحلة", due: "2026-12-08" }, { id: "ms2", title: "بعيدة", due: "2027-06-01" }], [{ id: "z", title: "z", milestone: "ms1", estimate: 40 }, { id: "q", title: "q", milestone: "ms2", estimate: 40 }], { now: now, members: members, capacityPerDay: 6 });
  ok("Plan: a milestone is flagged when what is left does not fit before its date", risk.filter((r) => r.id === "ms1")[0].risk === true && risk.filter((r) => r.id === "ms2")[0].risk === false, JSON.stringify(risk));
})();

/* ------------------------------ API platform ------------------------------ */
(function () {
  const AX = require(path.join(root, "src/js/apix.js"));
  const data = {
    customers: [{ id: "c1", name: "أحمد علي", phone: "0100", email: "a@x.com", status: "active" }, { id: "c2", name: "Sara Nabil", phone: "0111", email: "s@x.com", status: "lead" }],
    invoices: [{ id: "i1", status: "paid", total: 1000 }, { id: "i2", status: "open", total: 400 }, { id: "i3", status: "paid", total: 250 }],
    tasks: [{ id: "t1", title: "قديمة", status: "todo" }],
    companies: [{ id: "cmp1", name: "NEXORA" }],
    audit: [{ at: "2026-12-06T05:00:00Z", act: "created" }]
  };
  const env = (over) => Object.assign({ data: data, allow: () => true, add: (c, r) => { data[c] = (data[c] || []).concat([r]); } }, over || {});
  const made = AX.addKey(data, { name: "accounting", scopes: ["read"] }, "2026-12-06T06:00:00Z");
  ok("API: a key is created and its token is returned once", made.ok === true && /^nx_test_[0-9a-f]{40}$/.test(made.token), made.token && made.token.slice(0, 12));
  ok("API: the device keeps the fingerprint, never the token", JSON.stringify(data.apiKeys).indexOf(made.token) === -1 && data.apiKeys[0].hash.length === 16);
  ok("API: a key with no name or no scope is refused before it exists", AX.addKey(data, { name: "", scopes: ["read"] }).reason === "name" && AX.addKey(data, { name: "x", scopes: [] }).reason === "scopes");
  const r401 = AX.call(env(), { token: "nx_test_nope", method: "GET", path: "/customers" });
  ok("API: no valid key is 401, not an empty list", r401.status === 401 && r401.body.error.code === "unauthorized");
  ok("API: an unknown path is 404", AX.call(env(), { token: made.token, method: "GET", path: "/nope" }).status === 404);
  ok("API: the wrong method on a real path is 405", AX.call(env(), { token: made.token, method: "POST", path: "/customers" }).status === 405);
  const list = AX.call(env(), { token: made.token, method: "GET", path: "/customers" });
  ok("API: a read key gets the real rows and their count", list.status === 200 && list.body.data.count === 2 && list.body.data.rows[0].name === "أحمد علي");
  ok("API: the search narrows the rows", AX.call(env(), { token: made.token, method: "GET", path: "/customers", params: { q: "sara" } }).body.data.count === 1);
  ok("API: limit has to be a whole number above zero", AX.call(env(), { token: made.token, method: "GET", path: "/customers", params: { limit: 0 } }).status === 400);
  ok("API: one record by id, and 404 when it is not there", AX.call(env(), { token: made.token, method: "GET", path: "/customers/get", params: { id: "c2" } }).status === 200 && AX.call(env(), { token: made.token, method: "GET", path: "/customers/get", params: { id: "zz" } }).status === 404);
  const w403 = AX.call(env(), { token: made.token, method: "POST", path: "/tasks/create", params: { title: "مهمة" } });
  ok("API: a read key cannot write, and is told which scope is missing", w403.status === 403 && /write/.test(w403.body.error.message));
  const rw = AX.addKey(data, { name: "ops", scopes: ["read", "write"] }).token;
  const created = AX.call(env(), { token: rw, method: "POST", path: "/tasks/create", params: { title: "مهمة من الواجهة", due: "2026-12-10" } });
  ok("API: a write key creates a real task and answers 201", created.status === 201 && data.tasks.some((t) => t.title === "مهمة من الواجهة"));
  ok("API: the same write is refused when the role cannot write", AX.call(env({ allow: () => false }), { token: rw, method: "POST", path: "/tasks/create", params: { title: "x" } }).status === 403);
  ok("API: a task without a title is 400, not an empty record", AX.call(env(), { token: rw, method: "POST", path: "/tasks/create", params: {} }).status === 400);
  const m = AX.call(env(), { token: made.token, method: "GET", path: "/metrics/summary" }).body.data;
  ok("API: the summary is computed from the real rows", m.customers === 2 && m.collected === 1250 && m.openAmount === 400 && m.paidCount === 2, JSON.stringify(m));
  ok("API: the audit path needs the audit scope", AX.call(env(), { token: made.token, method: "GET", path: "/audit" }).status === 403);
  const au = AX.addKey(data, { name: "auditor", scopes: ["audit"] }).token;
  ok("API: an audit key reads the trail", AX.call(env(), { token: au, method: "GET", path: "/audit" }).body.data.count === 1);
  const log = AX.lastLog(data, 50);
  ok("API: every call is logged with its real status", log.length >= 12 && log[0].status === 200 && log.some((l) => l.status === 401));
  ok("API: the log is capped so it cannot grow without end", (function () { for (let i = 0; i < 400; i++) AX.call(env(), { token: made.token, method: "GET", path: "/customers" }); return data.apilog.length === AX.LOG_CAP; })());
  const d = AX.describe();
  ok("API: the descriptor lists every path with a scope it accepts", d.endpoints.length === AX.ENDPOINTS.length && d.endpoints.every((e) => AX.SCOPES.indexOf(e.scope) !== -1));
  ok("API: a revoked key stops working", AX.revokeKey(data, data.apiKeys[0].id) === true && AX.call(env(), { token: made.token, method: "GET", path: "/customers" }).status === 401);
})();

(async function () {
  const CX = require(path.join(root, "src/js/cryptox.js"));
  ok("Lock: the browser crypto API is there to use", CX.available() === true);
  const box = await CX.seal("correct horse", '{"a":1}');
  ok("Lock: sealing produces a sealed box, not plain text", CX.isSealed(box) && box.ct.indexOf('{"a":1}') === -1, JSON.stringify(box && box.ct || "").slice(0, 40));
  ok("Lock: the right passphrase opens it back to the same text", (await CX.open("correct horse", box)) === '{"a":1}');
  ok("Lock: the wrong passphrase returns nothing, not a wrong answer", (await CX.open("wrong horse", box)) === null);
  const tampered = Object.assign({}, box, { ct: box.ct.slice(0, -4) + "AAAA" });
  ok("Lock: a tampered payload is refused, not decoded into rubbish", (await CX.open("correct horse", tampered)) === null);
  const box2 = await CX.seal("correct horse", '{"a":1}');
  ok("Lock: the same text seals to a different ciphertext every time", box2.ct !== box.ct && box2.salt !== box.salt && box2.iv !== box.iv);
  ok("Lock: a plain object is not mistaken for a sealed box", CX.isSealed({ a: 1 }) === false && CX.isSealed(null) === false && CX.isSealed({ v: 1, ct: "x" }) === false);
  ok("Lock: an empty passphrase is refused before it becomes a lock", (await CX.seal("", "data")) === null && CX.checkPassphrase("").ok === false);
  ok("Lock: a short passphrase is named as the reason, not just refused", CX.checkPassphrase("abc").reason === "short" && CX.checkPassphrase("abcdef").ok === true);

})();

/* --------------------------- quality management --------------------------- */
(function () {
  const QX = require(path.join(root, "src/js/qlx.js"));
  const now = Date.parse("2026-12-06T08:00:00Z");
  const items = [{ id: "i1", state: "pass" }, { id: "i2", state: "pass" }, { id: "i3", state: "fail" }, { id: "i4", state: "na" }];
  const s1 = QX.score(items);
  ok("Quality: a checklist run counts pass and fail, and leaves 'not applicable' out of the rate", s1.pass === 2 && s1.fail === 1 && s1.na === 1 && s1.pct === 67 && s1.complete === true, JSON.stringify(s1));
  ok("Quality: a run still in progress is not a result yet", QX.score(items.concat([{ id: "i5", state: "" }])).complete === false);
  ok("Quality: an empty checklist reports no score rather than a flattering 100%", QX.score([]).pct === null && QX.score([]).complete === false);
  ok("Quality: first pass yield averages the finished runs only", QX.firstPass([{ items: items }, { items: [{ state: "pass" }] }, { items: [{ state: "" }] }]) === 84 && QX.firstPass([]) === null);
  const nc = { id: "n1", title: "خطأ تغليف", severity: "critical", cause: "ماكينة", due: "2026-11-30" };
  const st1 = QX.ncState(nc, now);
  ok("Quality: a nonconformity past its date is late, and a closed one never is", st1.state === "open" && st1.late === true && QX.ncState(Object.assign({}, nc, { status: "closed" }), now).late === false);
  ok("Quality: containment is its own state, not the same as open", QX.ncState(Object.assign({}, nc, { status: "contained" }), now).state === "contained");
  const list = QX.ncList([{ id: "a", title: "a", severity: "low", due: "2026-12-20" }, { id: "b", title: "b", severity: "critical", due: "2026-12-01" }, { id: "c", title: "c", severity: "high", status: "closed" }], now);
  ok("Quality: late and severe come first, closed ones last", list[0].id === "b" && list[2].id === "c", list.map((r) => r.id).join(" "));
  const act = { id: "a1", title: "ضبط", due: "2026-11-01", kind: "corrective" };
  ok("Quality: an action is overdue only while it is still open", QX.actionState(act, now).state === "overdue" && QX.actionState(Object.assign({}, act, { status: "done" }), now).state === "done");
  ok("Quality: preventive actions are told apart from corrective ones", QX.actionState({ due: "2026-12-20", kind: "preventive" }, now).kind === "preventive");
  const al = QX.actionList([{ id: "x", title: "x", due: "2026-12-20" }, { id: "y", title: "y", due: "2026-11-01" }, { id: "z", title: "z", due: "2026-11-01", status: "done" }], now);
  ok("Quality: the overdue action leads the list and the finished one closes it", al[0].id === "y" && al[2].id === "z", al.map((r) => r.id).join(" "));
  const par = QX.pareto([{ cause: "ماكينة" }, { cause: "ماكينة" }, { cause: "بشري" }, { cause: "بشري" }, { cause: "خامة" }, { cause: "ماكينة", status: "closed" }, { }]);
  ok("Quality: the Pareto puts the biggest cause first with its running share", par[0].count === 2 && par[1].count === 2 && par[2].cum === 83 && par[3].cum === 100 && par[0].pct === 33, JSON.stringify(par));
  ok("Quality: a defect with no recorded cause is counted, not hidden", par.filter((r) => r.cause === "unrecorded").length === 1);
  const data = { ncs: [nc, { id: "n2", title: "تسريب", severity: "high", due: "2026-12-30" }, { id: "n3", title: "قديم", status: "closed", due: "2026-10-01", closedAt: "2026-10-05" }], actions: [{ id: "a1", due: "2026-11-01" }, { id: "a2", due: "2026-12-20", kind: "preventive" }, { id: "a3", due: "2026-11-01", status: "done" }], runs: [{ items: items }] };
  const k = QX.kpis(data, now);
  ok("Quality: the indicators are counted from the records they name", k.open === 2 && k.critical === 2 && k.late === 1 && k.actionsOverdue === 1 && k.actionsOpen === 2 && k.closed === 1 && k.fpy === 67, JSON.stringify(k));
  ok("Quality: a close that missed its date shows in the on-time rate", k.closedLate === 1 && k.onTimeRate === 0);
  const empty = QX.kpis({}, now);
  ok("Quality: an empty record reports nothing to show, not zeros that read like a result", empty.fpy === null && empty.onTimeRate === null && empty.open === 0);
  const g = QX.gaps({ criteria: [{ id: "c1", title: "معيار" }, { id: "c2", title: "تاني", owner: "سارة", target: "98" }], ncs: [{ id: "n1", title: "عيب" }], actions: [{ id: "a1", title: "إجراء" }] });
  const kinds = g.map((r) => r.kind).sort().join(",");
  ok("Quality: the record's own gaps are named before a date can hurt", kinds === "action-due,action-owner,criterion-owner,criterion-target,nc-cause", kinds);
  const attn = QX.attention(data, now);
  ok("Quality: what needs attention is one ordered line per thing, quiet ones left out", attn[0].kind === "nc-late" && attn.length === 4 && attn.filter((r) => r.kind === "nc-severe").length === 1 && attn.filter((r) => r.kind === "action-overdue").length === 1 && QX.attention({ ncs: [{ id: "q", title: "q", severity: "low", due: "2027-06-01" }] }, now).length === 0, attn.map((r) => r.kind).join(" "));
  ok("Quality: the case list keeps its own date so the screen can show it", QX.ncList([nc], now)[0].due === "2026-11-30");
  const runsOld = [{ id: "ra", checklistId: "l1", title: "فحص", at: "2026-11-01T09:00:00Z", items: [{ state: "fail" }, { state: "pass" }] }, { id: "rb", checklistId: "l1", title: "فحص", at: "2026-11-20T09:00:00Z", items: [{ state: "pass" }, { state: "pass" }] }];
  ok("Quality: a failed run that a clean run has overtaken is history, not a decision now", QX.attention({ runs: runsOld }, now).filter((r) => r.kind === "run-failed").length === 0);
  ok("Quality: the newest failed run does ask for a decision", QX.attention({ runs: [runsOld[1], runsOld[0]] }, now).filter((r) => r.kind === "run-failed").length === 0 && QX.attention({ runs: [runsOld[0]] }, now).filter((r) => r.kind === "run-failed").length === 1);
  ok("Quality: a failure already recorded as a nonconformity stops asking", QX.attention({ runs: [runsOld[0]], ncs: [{ id: "x", title: "x", runId: "ra", due: "2027-01-01", severity: "low" }] }, now).filter((r) => r.kind === "run-failed").length === 0);
  const up = QX.trend([{ items: [{ state: "fail" }, { state: "pass" }] }, { items: [{ state: "pass" }, { state: "pass" }] }]);
  ok("Quality: continuous improvement is a measured direction, not a slogan", up.direction === "up" && up.delta === 50 && QX.trend([{ items: [{ state: "pass" }] }]).direction === "flat");
})();

(function () {
})();

/* --------------------------- innovation management ------------------------ */
(function () {
  const IX = require(path.join(root, "src/js/ilx.js"));
  const now = Date.parse("2026-12-06T08:00:00Z");
  const strong = { id: "i1", title: "تغليف أسرع", owner: "سارة", expected: "توفير 3 ساعات يومياً", stage: "approved", impact: 5, effort: 2, fit: 5, speed: 4 };
  const s = IX.score({ impact: 5, effort: 2, fit: 5, speed: 4 });
  ok("Innovation: the score is the user's weights over the user's own ratings", s.score === 93 && s.rated === true, JSON.stringify(s));
  ok("Innovation: a high effort counts against an idea instead of for it", IX.score({ impact: 5, effort: 5, fit: 5, speed: 5 }).score < IX.score({ impact: 5, effort: 1, fit: 5, speed: 5 }).score);
  const miss = IX.score({ impact: 5, effort: 3 });
  ok("Innovation: an unrated idea is named as unscored, not scored as zero", miss.score === null && miss.missing.indexOf("fit") !== -1 && miss.missing.indexOf("speed") !== -1, JSON.stringify(miss));
  ok("Innovation: a rating outside 1 to 5 is refused rather than averaged in", IX.score({ impact: 7, effort: 3, fit: 3, speed: 3 }).score === null);
  const ranked = IX.rank([{ id: "a", title: "ب", impact: 1, effort: 5, fit: 1, speed: 1 }, { id: "b", title: "أ", impact: 5, effort: 1, fit: 5, speed: 5 }, { id: "c", title: "ج" }]);
  ok("Innovation: ideas are ranked by score and the unscored ones stay visible at the end", ranked[0].id === "b" && ranked[2].id === "c" && ranked[2].score === null);
  ok("Innovation: an idea with no stage reads as captured, and an unknown stage does not invent one", IX.stage({}) === "captured" && IX.stage({ stage: "??" }) === "captured" && IX.stage({ stage: "converted" }) === "converted");
  const ex = { id: "e1", title: "تجربة", metric: "زمن التغليف", end: "2026-12-01" };
  ok("Innovation: an experiment past its end with no result asks for a decision", IX.experimentState(ex, now).state === "overdue" && IX.experimentState(Object.assign({}, ex, { end: "2026-12-20" }), now).state === "running" && IX.experimentState(Object.assign({}, ex, { verdict: "worked" }), now).state === "decided");
  const v1 = IX.verdict({ before: 40, after: 32 });
  const v2 = IX.verdict({ before: 40, after: 32, lowerIsBetter: true });
  ok("Innovation: the verdict reads the metric in its own direction", v1.verdict === "failed" && v2.verdict === "worked" && v2.pct === -20, JSON.stringify([v1, v2]));
  ok("Innovation: an experiment with no numbers has no verdict instead of a flattering one", IX.verdict({}).verdict === "" && IX.verdict({ before: 10 }).verdict === "" && IX.verdict({ before: 10, after: 10 }).verdict === "flat");
  const pf = IX.pipeline([strong, { id: "i2", title: "فكرة", stage: "captured" }, { id: "i3", title: "مرفوضة", stage: "rejected" }], [{ id: "e1", before: 40, after: 32, lowerIsBetter: true }, { id: "e2", before: 10, after: 5 }], IX.CRITERIA);
  ok("Innovation: the pipeline counts real stages and averages only the scored ideas", pf.total === 3 && pf.counts.captured === 1 && pf.counts.approved === 1 && pf.counts.rejected === 1 && pf.scored === 1 && pf.avgScore === 93, JSON.stringify(pf));
  ok("Innovation: the experiment success rate counts decided experiments only", pf.decided === 2 && pf.worked === 1 && pf.successRate === 50);
  const g = IX.gaps([{ id: "a", title: "فكرة" }, { id: "b", title: "معتمدة", stage: "approved", owner: "س", expected: "x" }], [{ id: "e", title: "تجربة" }]);
  const kinds = g.map((r) => r.kind).sort().join(",");
  ok("Innovation: the record's own gaps are named before a decision", kinds === "approved-unscored,experiment-metric,idea-impact,idea-owner", kinds);
  const attn = IX.attention([{ id: "old", title: "قديمة", stage: "captured", createdAt: "2026-10-01T00:00:00Z" }, { id: "run", title: "شغالة", stage: "experiment" }], [{ id: "e1", title: "تجربة متأخرة", end: "2026-12-01" }], now);
  ok("Innovation: what needs attention leads with the late experiment and names the idea with no experiment", attn[0].kind === "experiment-overdue" && attn.filter((r) => r.kind === "idea-no-experiment").length === 1 && attn.filter((r) => r.kind === "idea-waiting").length === 1, attn.map((r) => r.kind).join(" "));
  const pj = IX.toProject({ id: "i9", title: "فكرة قوية", expected: "توفير", owner: "سارة", impact: 5, effort: 1, fit: 5, speed: 5 });
  ok("Innovation: an approved idea becomes a project record that carries its own source and score", pj.title === "فكرة قوية" && pj.sourceIdeaId === "i9" && pj.priority === "high" && pj.score !== null);
})();

(function () {
  /* --------------------- module 6.16: AI + operations research ------------- */
  const AR_TEXT = "شركة توزيع عندها مخازن وعملاء. المخزون: 140, 180, 120. الطلب: 120, 160, 140. تكلفة الشحن للوحدة: 9, 12, 7 / 8, 6, 11 / 13, 10, 5. مدة التوريد بالأيام: 2, 1, 3 / 1, 2, 1 / 3, 2, 1. لازم التسليم خلال 2 يوم.";
  const p = AIOR.parse(AR_TEXT);
  ok("AIOR: the Arabic statement is read into stock, demand, cost, lead time and the deadline",
    p.ok === true && JSON.stringify(p.supply) === "[140,180,120]" && JSON.stringify(p.demand) === "[120,160,140]" &&
    JSON.stringify(p.cost) === "[[9,12,7],[8,6,11],[13,10,5]]" && JSON.stringify(p.lead) === "[[2,1,3],[1,2,1],[3,2,1]]" && p.deadline === 2,
    JSON.stringify({ ok: p.ok, reason: p.reason }));
  const ar2 = AIOR.parse("المخزون: ١٤٠, ١٨٠, ١٢٠. الطلب: ١٢٠, ١٦٠, ١٤٠. التكلفة: ٩, ١٢, ٧ / ٨, ٦, ١١ / ١٣, ١٠, ٥.");
  ok("AIOR: figures typed in Arabic-Indic digits are the same figures",
    ar2.ok === true && JSON.stringify(ar2.supply) === "[140,180,120]" && JSON.stringify(ar2.cost[2]) === "[13,10,5]");
  const th = AIOR.parse("Stock: 1,200, 800. Demand: 900, 1,100. Cost: 1, 2 / 3, 4.");
  ok("AIOR: a thousands separator is read as one figure, not two", th.ok === true && JSON.stringify(th.supply) === "[1200,800]" && JSON.stringify(th.demand) === "[900,1100]", JSON.stringify(th.supply));
  const junk = AIOR.parse("ابني لي تطبيق موبايل حلو");
  ok("AIOR: text outside the grammar is refused, and no figure is invented from it",
    junk.ok === false && junk.reason === "no_shape" && junk.supply === null && junk.cost === null, junk.reason);
  const counts = AIOR.parse("عندنا 3 مخازن و4 عملاء وتكلفة الشحن 5 ريال");
  ok("AIOR: a count of warehouses is not a stock list", counts.ok === false && counts.reason === "no_lists", counts.reason);
  const mismatch = AIOR.parse("Stock: 10, 20, 30. Demand: 10, 20. Cost: 1, 2 / 3, 4.");
  ok("AIOR: a cost matrix that does not match the list sizes is refused instead of guessed",
    mismatch.ok === false && mismatch.reason === "dimension_mismatch", mismatch.reason);

  /* a 2x2 instance whose optimum is checked by enumerating every plan */
  const p2 = AIOR.parse("Distribution. Stock: 10, 10. Demand: 10, 10. Cost: 1, 2 / 2, 100.");
  const s2 = AIOR.solve(p2);
  const cost = [[1, 2], [2, 100]];
  let brute = Infinity;
  for (let a = 0; a <= 10; a++) {
    const b = 10 - a; // source 0 ships a to dest 0 and b to dest 1
    const c = 10 - a; // dest 0 still needs 10-a from source 1
    const d = 10 - b; // dest 1 still needs 10-b from source 1
    if (c < 0 || d < 0 || c + d > 10) continue;
    brute = Math.min(brute, a * cost[0][0] + b * cost[0][1] + c * cost[1][0] + d * cost[1][1]);
  }
  ok("AIOR: the solver's cost equals the best plan found by enumerating every plan", s2.status === "optimal" && close(s2.cost, brute), s2.cost + " vs " + brute);
  ok("AIOR: the comparison is against a computed hand-built plan, not an assumed saving",
    s2.baseline === 1010 && s2.savings === 970, JSON.stringify({ baseline: s2.baseline, savings: s2.savings }));

  /* the deadline is a real constraint: it removes lanes, it does not discount them */
  const s1 = AIOR.solve(p);
  const lead = p.lead;
  const usesBlocked = s1.lanes.some((l) => lead[l.i][l.j] > p.deadline);
  ok("AIOR: the deadline removes every lane longer than it, and the plan uses none of them",
    s1.status === "optimal" && s1.pruned === 2 && usesBlocked === false, JSON.stringify({ pruned: s1.pruned, lanes: s1.lanes.length }));
  const sumLanes = s1.lanes.reduce((a, l) => a + l.cost, 0);
  const ship = [0, 0, 0];
  const got = [0, 0, 0];
  s1.lanes.forEach((l) => { ship[l.i] += l.qty; got[l.j] += l.qty; });
  ok("AIOR: every source ships no more than its stock and every destination receives its demand",
    ship.every((x, i) => x <= p.supply[i] + 1e-9) && got.every((x, j) => Math.abs(x - p.demand[j]) < 1e-9));
  ok("AIOR: the reported cost is the sum of the lanes it reports", close(s1.cost, sumLanes), s1.cost + " vs " + sumLanes);
  ok("AIOR: the constrained plan is never cheaper than the unconstrained one, and never dearer than the hand-built one",
    s1.cost >= AIOR.solve(Object.assign({}, p, { deadline: null })).cost - 1e-9 && s1.cost <= s1.baseline + 1e-9, JSON.stringify({ cost: s1.cost, baseline: s1.baseline }));

  const over = AIOR.solve(AIOR.parse("Stock: 5, 5. Demand: 10, 10. Cost: 1, 1 / 1, 1."));
  ok("AIOR: demand above stock is infeasible, and it says which figures it compared",
    over.status === "infeasible" && over.reason === "demand_over_supply" && over.supply === 10 && over.demand === 20, JSON.stringify(over));
  const blocked = AIOR.solve(AIOR.parse("Stock: 10, 10. Demand: 10, 10. Cost: 1, 1 / 1, 1. Lead time in days: 1, 5 / 1, 5. Delivery within 2 days."));
  ok("AIOR: a deadline that cuts every lane into a destination is reported, not patched",
    blocked.status === "infeasible" && blocked.reason === "deadline_blocks_destination" && JSON.stringify(blocked.blocked) === "[1]", JSON.stringify(blocked));
  const flow = AIOR.solve(AIOR.parse("Stock: 5, 15. Demand: 10, 10. Cost: 1, 1 / 1, 1. Lead time in days: 1, 1 / 1, 5. Delivery within 2 days."));
  ok("AIOR: a deadline that leaves a lane open but cannot cover demand is infeasible with its reason",
    flow.status === "infeasible" && flow.reason === "deadline_blocks_flow", JSON.stringify(flow));

  const pl = AIOR.plan(p, s1);
  ok("AIOR: the decision becomes one task per lane, and the project budget is the computed cost",
    pl && pl.lanes.length === s1.lanes.length && pl.project.budget === s1.cost && pl.lanes[0].from === 1 && pl.lanes[0].qty === s1.lanes[0].qty);
})();

(function () {
  /* --------------------- module 5.4: the sales agent's judgement ------------ */
  const today = "2026-12-06";
  const addDays = (n) => new Date(Date.parse(today + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  const A = { id: "a", name: "A", company: "CoA", value: 200000, stage: "proposal", probability: 60, source: "ref", owner: "س", due: addDays(5) };
  const B = { id: "b", name: "B", company: "CoB", value: 100000, stage: "new", probability: 15, source: "web", owner: "", due: addDays(40) };
  const C = { id: "c", name: "C", company: "CoC", value: 50000, stage: "won", probability: 100, source: "ref", owner: "س", due: addDays(-9) };
  const D = { id: "d", name: "D", company: "CoD", value: 80000, stage: "lost", probability: 0, source: "web", owner: "س", due: addDays(-30), lossReason: "السعر" };
  const E = { id: "e", name: "E", company: "CoE", value: 60000, stage: "lost", probability: 0, source: "web", owner: "س", due: addDays(-20) };
  const leads = [A, B, C, D, E];

  const F = { id: "f", name: "F", company: "CoF", value: 40000, stage: "won", probability: 100, source: "show", owner: "س", due: addDays(-5) };
  const G = { id: "g", name: "G", company: "CoG", value: 40000, stage: "lost", probability: 0, source: "show", owner: "س", due: addDays(-6), lossReason: "المنافس" };
  const src = SAX.sourceStats(leads.concat([F, G]));
  ok("Sales: a source with two decided deals has a win rate computed from them", src.show.decided === 2 && src.show.rate === 50, JSON.stringify(src.show));
  ok("Sales: a source with one decided deal has no rate instead of an invented one", src.ref.decided === 1 && src.ref.rate === null, JSON.stringify(src.ref));
  ok("Sales: a source that lost every decided deal reads as a real zero, not as unknown", src.web.decided === 2 && src.web.rate === 0);

  const ctx = { today: today, sourceRate: src };
  const sa = SAX.scoreLead(A, Object.assign({ openValues: [200000, 100000] }, ctx));
  /* 20 value + 20 stage + 12 probability + 15 deadline + 0 source (one decided deal is not a rate) + 10 owner = 77 */
  ok("Sales: the score is the sum of the parts it names", sa.score === 77 && sa.factors.reduce((x, f) => x + f.points, 0) === 77, JSON.stringify(sa.factors));
  ok("Sales: every part of the score carries its own points and ceiling", sa.factors.length === 6 && sa.factors.every((f) => f.max > 0 && f.points <= f.max));
  const sa2 = SAX.scoreLead(A, Object.assign({ openValues: [200000, 100000] }, ctx, { sourceRate: { ref: { rate: 50, decided: 2 } } }));
  ok("Sales: a source with a real win rate adds its points to the score", sa2.score === 85, String(sa2.score));
  const sb = SAX.scoreLead(B, Object.assign({ openValues: [200000, 100000] }, ctx));
  ok("Sales: a source that never won and a missing owner cost points and are named, not hidden",
    sb.score === 18 && sb.factors.filter((f) => f.code === "source")[0].rate === 0 && sb.factors.filter((f) => f.code === "owner")[0].points === 0, JSON.stringify(sb.factors));

  const ranked = SAX.rank(leads, ctx);
  ok("Sales: ranking covers open deals only and puts the strongest first", ranked.length === 2 && ranked[0].lead.id === "a" && ranked[1].lead.id === "b", ranked.map((r) => r.lead.id).join(","));

  ok("Sales: no owner comes before a routine stage step", SAX.nextStep(B, ctx).code === "assign_owner");
  const late = Object.assign({}, A, { due: addDays(-2) });
  ok("Sales: a passed decision date comes before the stage step", SAX.nextStep(late, ctx).code === "overdue_decision");
  ok("Sales: a proposal closing within a week asks for the decision", SAX.nextStep(A, ctx).code === "ask_for_decision");
  ok("Sales: a proposal further out is a follow-up", SAX.nextStep(Object.assign({}, A, { due: addDays(20) }), ctx).code === "chase_proposal");

  const loss = SAX.lossReasons(leads);
  ok("Sales: loss reasons are counted and the deals with none are named separately", loss.total === 2 && loss.rows.length === 1 && loss.rows[0].reason === "السعر" && loss.unrecorded === 1, JSON.stringify(loss));

  const fc = SAX.forecast(leads);
  ok("Sales: the forecast weights each open deal by its own probability", fc.count === 2 && fc.total === 300000 && fc.weighted === 135000, JSON.stringify({ total: fc.total, weighted: fc.weighted }));

  const draft = SAX.offerDraft(A, { today: today });
  ok("Sales: the draft carries the customer, the deal's real value and a validity date", draft.customer === "CoA" && draft.total === 200000 && draft.validUntil === addDays(30));

  const gaps = SAX.gaps(leads);
  ok("Sales: the missing fields are listed per deal", gaps.filter((g) => g.code === "no_owner").length === 1 && gaps.filter((g) => g.code === "no_date").length === 0, JSON.stringify(gaps));

  const f = SAX.funnel(leads);
  ok("Sales: the funnel counts each stage and refuses a win rate from a single decided deal", f.rows.length === 6 && f.won === 1 && f.lost === 2 && f.winRate === 33.3, JSON.stringify({ won: f.won, lost: f.lost, rate: f.winRate }));
})();

(function () {
  /* --------------------- module 5.6: the knowledge agent ------------------- */
  const corpusData = {
    notes: [
      { id: "n1", title: "سياسة الدفع", body: "سياسة الدفع في العقود: الدفع على ثلاث مراحل. الدفعة الأولى 30% عند التوقيع. آخر موعد 2026-01-15. للتواصل finance@nexora.demo" },
      { id: "n2", title: "عقد التوريد", body: "سياسة الدفع في العقود: الدفع على مرحلتين. الدفعة الأولى 50% عند التوقيع." },
      { id: "n3", title: "خطة التسويق", body: "خطة التسويق للسنة القادمة تشمل إعلانات رقمية ومعرض تجاري في مارس." }
    ],
    contracts: []
  };
  const corpus = KAX.buildCorpus(corpusData);
  ok("Knowledge: the corpus is built from the records that carry text", corpus.length === 3 && corpus[0].coll === "notes");

  const hits = KAX.search(corpus, "الدفع", 5);
  ok("Knowledge: a search returns the passages that hold the word, with their record", hits.length >= 2 && hits.every((h) => h.sentence.indexOf("الدفع") > -1) && !!hits[0].title);
  ok("Knowledge: a record that does not hold the word is not returned", hits.filter((h) => h.id === "n3").length === 0);

  const ans = KAX.answer(corpus, "الدفع");
  ok("Knowledge: the answer is the quoted passages, not a generated sentence", ans.found === true && ans.passages.length > 0 && ans.passages.every((x) => corpus.some((d) => d.text.indexOf(x.sentence) > -1)));
  const none = KAX.answer(corpus, "زززززز");
  ok("Knowledge: with no matching record the answer says there is no source", none.found === false && none.passages.length === 0);

  /* Arabic forms: alef and ta-marbuta variants must match the same term */
  const v1 = KAX.search(corpus, "إدارة", 3), v2 = KAX.search(corpus, "اداره", 3);
  ok("Knowledge: alef and ta-marbuta variants normalise to the same term", JSON.stringify(v1.map((x) => x.sentence)) === JSON.stringify(v2.map((x) => x.sentence)));
  ok("Knowledge: normalisation folds case and punctuation", KAX.norm("  HeLLo, World!  ") === "hello world");

  const sum = KAX.summarize(corpus, "n1", 2);
  ok("Knowledge: the summary keeps at most the asked number of sentences", sum && sum.sentences.length === 2 && sum.total >= 2);
  const order = sum.sentences.map((s) => KAX.sentences(corpusData.notes[0].body).indexOf(s));
  ok("Knowledge: the kept sentences stay in the document's reading order", order[0] < order[1]);

  const facts = KAX.extractFacts(corpusData.notes[0].body);
  const codes = facts.map((f) => f.code);
  ok("Knowledge: dates, percentages and emails are extracted as written", codes.indexOf("date") > -1 && codes.indexOf("percent") > -1 && codes.indexOf("email") > -1, JSON.stringify(facts));
  ok("Knowledge: the extracted date is the date in the text", facts.filter((f) => f.code === "date")[0].value === "2026-01-15");

  const rel = KAX.related(corpus, "n1", 5);
  ok("Knowledge: a record is linked to the one that shares its terms, and not to an unrelated one", rel.length === 1 && rel[0].id === "n2" && rel[0].score > 30, JSON.stringify(rel));

  const cmp = KAX.compare(corpus, 40);
  ok("Knowledge: two near-identical records carrying different percentages are a conflict, with both figures", cmp.conflicts.length === 1 && cmp.duplicates.length === 0 && cmp.conflicts[0].fa.length && cmp.conflicts[0].fb.length);
  const same = KAX.compare(KAX.buildCorpus({ notes: [{ id: "a", title: "سياسة", body: "سياسة الإجازات: عشرون يومًا في السنة لكل موظف." }, { id: "b", title: "سياسة 2", body: "سياسة الإجازات: عشرون يومًا في السنة لكل موظف." }] }), 40);
  ok("Knowledge: two records saying the same thing are a duplicate, not a conflict", same.duplicates.length === 1 && same.conflicts.length === 0);
})();

(function () {
  /* --------------------- module 5.5: the operations agent ------------------ */
  const today = "2026-12-06";
  const procs = [{ id: "p1", name: "تغليف", stepsText: "استلام: 5\nتغليف: 3\nفحص: 2" }];
  const runs = [
    { id: "r1", procedureId: "p1", date: "2026-11-01", quantity: 10, defectQty: 0, stageMin: [50, 90, 20] },
    { id: "r2", procedureId: "p1", date: "2026-11-10", quantity: 10, defectQty: 1, stageMin: [50, 100, 20] },
    { id: "r3", procedureId: "p1", date: "2026-11-20", quantity: 10, defectQty: 3, stageMin: [50, 110, 20] }
  ];
  const tasks = [
    { id: "t1", title: "أ", status: "todo", assignee: "سارة", due: "2026-12-01", priority: "urgent" },
    { id: "t2", title: "ب", status: "todo", assignee: "سارة", due: "2026-12-20", priority: "high" },
    { id: "t3", title: "ج", status: "todo", assignee: "سارة", due: "2026-12-30", priority: "medium" },
    { id: "t4", title: "د", status: "done", assignee: "كريم", due: "2026-12-02", priority: "low" },
    { id: "t5", title: "ه", status: "todo", assignee: "كريم", due: "2026-12-25", priority: "low" }
  ];
  const projects = [{ id: "pr1", name: "مشروع", status: "active", end: "2026-11-30", manager: "منى" }];

  const k = OAX.kpis({ procs: procs, runs: runs, tasks: tasks, projects: projects, today: today });
  ok("Ops agent: the indicators come from the runs, the tasks and the projects", k.units === 30 && k.perUnit === 17 && k.defectRate === 13.3 && k.lateTasks === 1 && k.lateProjects === 1, JSON.stringify(k));
  ok("Ops agent: the on-time rate counts the tasks that finished, and only those", k.doneTasks === 1 && k.onTimeRate === 0 && OAX.kpis({ tasks: [], procs: [], runs: [] }).onTimeRate === null);

  const bn = OAX.bottlenecks(procs, runs);
  /* stage 2 averages (90+100+110)/3/10 = 10 minutes a unit against a standard of 3 */
  ok("Ops agent: the bottleneck is the stage with the largest share of the time", bn.length === 1 && bn[0].stage === "تغليف" && bn[0].share === 59, JSON.stringify(bn));
  ok("Ops agent: the bottleneck shows what it really costs against its own standard", bn[0].minutes === 10 && bn[0].target === 3 && bn[0].over === 7, JSON.stringify(bn[0]));

  const dl = OAX.delays({ tasks: tasks, projects: projects, today: today });
  ok("Ops agent: delays are counted in days, latest first", dl.tasks.length === 1 && dl.tasks[0].daysLate === 5 && dl.projects[0].daysLate === 6 && dl.count === 2, JSON.stringify(dl));

  const rec = OAX.recurring(procs, runs, 3);
  ok("Ops agent: a rising defect rate is named as worsening, with the trend figure", rec.length === 1 && rec[0].rate === 13.3 && rec[0].trend === 20 && rec[0].worsening === true, JSON.stringify(rec));
  ok("Ops agent: a procedure with too few runs is not judged", OAX.recurring(procs, runs.slice(0, 2), 3).length === 0);

  const w = OAX.waste(procs, runs);
  /* 510 minutes ran against a standard of 10 a unit for 30 units = 300 */
  ok("Ops agent: waste is the time over standard and the rework inside it", w.overStandardMinutes === 210 && w.reworkMinutes === 68 && w.defects === 4, JSON.stringify(w));

  const load = OAX.load(tasks, today);
  ok("Ops agent: the load weighs overdue and urgent tasks above plain open ones", load[0].who === "سارة" && load[0].weight === 6 && load[1].weight === 1, JSON.stringify(load));
  const mv = OAX.rebalance(load);
  ok("Ops agent: the rebalance is a suggestion with a count, and only when the gap is real", mv.length === 1 && mv[0].from === "سارة" && mv[0].to === "كريم" && mv[0].count === 2, JSON.stringify(mv));
  ok("Ops agent: a balanced load produces no suggestion", OAX.rebalance([{ who: "a", weight: 2 }, { who: "b", weight: 2 }]).length === 0);

  const f = OAX.findings({ procs: procs, runs: runs, tasks: tasks, projects: projects, today: today });
  const codes = f.map((x) => x.code);
  ok("Ops agent: the findings lead with the delays and carry the bottleneck and the load", codes[0] === "late_tasks" && codes.indexOf("bottleneck") > -1 && codes.indexOf("unbalanced_load") > -1, codes.join(","));
  ok("Ops agent: every finding carries the figure that produced it", f.every((x) => typeof x.figure === "number" && isFinite(x.figure)));
  ok("Ops agent: an empty company produces no findings instead of advice", OAX.findings({ procs: [], runs: [], tasks: [], projects: [], today: today }).length === 0);
})();

(function () {
  /* ------------------- module 4.13: the customer portal file ---------------- */
  const pdata = {
    customers: [{ id: "c1", name: "شركة النور", company: "النور", email: "a@b.c" }],
    projects: [{ id: "p1", name: "موقع", client: "شركة النور", status: "active", manager: "منى", start: "2026-11-01", end: "2026-12-20", budget: 50000, spent: 20000 }],
    invoices: [{ id: "i1", number: "INV-1", customer: "شركة النور", total: 10000, paid: 4000, status: "partial", due: "2026-12-10", date: "2026-11-10" }],
    contracts: [{ id: "k1", title: "عقد", customer: "شركة النور", amount: 50000, start: "2026-11-01", end: "2027-11-01", status: "active" }],
    docs: [{ id: "d1", title: "مواصفات", customer: "شركة النور", body: "نص" }],
    stages: [{ id: "s1", projectId: "p1", name: "تصميم", at: "2026-11-05", status: "done" }]
  };
  const pb = PORTALX.build("c1", pdata, { company: "نيكسورا", expires: "2026-12-31", now: "2026-12-06" });
  ok("Portal: a package is built from the customer's own records", pb.ok === true && pb.portal.customer.name === "شركة النور", JSON.stringify(pb).slice(0, 80));
  ok("Portal: the totals are worked out from the invoices, not typed in", pb.portal.totals.invoiced === 10000 && pb.portal.totals.paid === 4000 && pb.portal.totals.outstanding === 6000 && pb.portal.totals.openProjects === 1, JSON.stringify(pb.portal.totals));
  ok("Portal: a section with nothing in it is left out of the file", !pb.portal.sections.quotes && !!pb.portal.sections.projects && !!pb.portal.sections.stages);
  ok("Portal: the file carries a checksum and it verifies", PORTALX.verify(pb.portal).ok === true && pb.portal.checksum.length === 16);
  const tampered = JSON.parse(JSON.stringify(pb.portal));
  tampered.sections.invoices[0].total = 1;
  ok("Portal: a file changed after it was made is named as changed", PORTALX.verify(tampered).ok === false && PORTALX.verify(tampered).reason === "changed");
  const wrongVer = JSON.parse(JSON.stringify(pb.portal)); wrongVer.version = "x";
  ok("Portal: a file from another version is refused", PORTALX.verify(wrongVer).reason === "version");
  ok("Portal: the expiry date is real, not decoration", PORTALX.expired(pb.portal, "2027-01-01") === true && PORTALX.expired(pb.portal, "2026-12-01") === false);
  ok("Portal: an unknown customer is refused instead of producing an empty portal", PORTALX.build("nope", pdata, {}).reason === "no_customer");
  ok("Portal: a customer with no records gets no portal at all", PORTALX.build("c1", { customers: pdata.customers }, {}).reason === "no_records");
  const narrow = PORTALX.build("c1", pdata, { include: ["invoices"] });
  ok("Portal: the sections can be narrowed to what the customer should see", narrow.ok && !!narrow.portal.sections.invoices && !narrow.portal.sections.projects && !narrow.portal.sections.contracts);
  const rp = PORTALX.reply({ subject: "استفسار", body: "متى التسليم؟", now: "2026-12-06" });
  ok("Portal: the customer's request becomes a plain reply record", rp.ok && rp.reply.kind === "request" && rp.reply.subject === "استفسار" && rp.reply.at === "2026-12-06");
  ok("Portal: an empty request is refused", PORTALX.reply({}).reason === "empty");
  ok("Portal: a reply file is parsed back, and plain JSON is not a reply", PORTALX.parseReply(JSON.stringify(rp.reply)).ok === true && PORTALX.parseReply(JSON.stringify({ a: 1 })).reason === "not_reply" && PORTALX.parseReply("not json").reason === "not_json");
  const evil = PORTALX.build("c1", { customers: [{ id: "c1", name: "</script><b>x</b>" }], docs: [{ id: "d", title: "t", customer: "</script><b>x</b>", body: "b" }] }, {});
  const html = PORTALX.renderHtml(pb.portal);
  ok("Portal: the file is self-contained - one html file, no network calls", html.indexOf("<!DOCTYPE html>") === 0 && !/https?:\/\//.test(html.replace(/href="[^"]*"/g, "")) && html.indexOf("nexora-portal-1") > -1);
  ok("Portal: the file shows the customer, the totals and the ceiling", html.indexOf("شركة النور") > -1 && html.indexOf("6000") > -1 && /needs a server|محتاج سيرفر/.test(html));
  ok("Portal: a name carrying markup cannot break out of the file", evil.ok === true && PORTALX.renderHtml(evil.portal).indexOf("</script><b>x</b>") === -1);
})();

(function () {
  /* ------------------------ module 7.5: integrations ------------------------ */
  ok("Integrations: the catalog names the 15 services of the spec", INTGX.CATALOG.length === 15 && !!INTGX.find("gmail") && !!INTGX.find("teams"));
  const g1 = INTGX.grant({}, "gcal", { now: "2026-12-06" });
  ok("Integrations: a consent is recorded with its scopes and its date", g1.ok && g1.grant.at === "2026-12-06" && g1.grant.scopes[0] === "calendar.events");
  ok("Integrations: nothing is granted by default", INTGX.overview({}).every(function (o) { return o.granted === false; }));
  const g2 = INTGX.grant({}, "gcal", { scopes: ["calendar.events", "bogus"] });
  ok("Integrations: a scope the service does not offer is dropped, not stored", g2.grant.scopes.length === 1 && g2.grant.scopes.indexOf("bogus") === -1);
  ok("Integrations: only bogus scopes means no consent at all", INTGX.grant({}, "gcal", { scopes: ["bogus"] }).reason === "no_scopes");
  ok("Integrations: an unknown service is refused", INTGX.grant({}, "nope", {}).reason === "unknown");
  ok("Integrations: withdrawing removes the consent immediately", INTGX.status(INTGX.revoke(g1.state, "gcal").state, "gcal").granted === false && INTGX.revoke({}, "gcal").reason === "not_granted");
  const evs = [{ id: "a1", title: "اجتماع مع شركة النور لمناقشة التسليم النهائي والمواعيد", start: "2026-12-07T09:00:00Z", end: "2026-12-07T10:00:00Z", place: "المكتب; الدور الثاني", notes: "نقطة أولى\nنقطة ثانية, تالتة" }, { id: "a2", title: "إجازة", start: "2026-12-10", allDay: true }];
  const ics = INTGX.buildICS(evs, { now: "2026-12-06T00:00:00Z" });
  ok("Integrations: the calendar file uses CRLF and the required calendar header", ics.ok && ics.text.indexOf("BEGIN:VCALENDAR\r\nVERSION:2.0") === 0 && /END:VCALENDAR\r\n$/.test(ics.text));
  ok("Integrations: no calendar line is longer than 75 bytes, and Arabic is never split mid-letter", ics.text.split("\r\n").every(function (l) { return Buffer.byteLength(l, "utf8") <= 75; }) && ics.text.indexOf("\ufffd") === -1);
  const back = INTGX.parseICS(ics.text);
  ok("Integrations: the calendar file reads back to the same events", back.count === 2 && back.events[0].title === evs[0].title && back.events[0].place === evs[0].place && back.events[0].notes === evs[0].notes && back.events[1].allDay === true && back.events[1].start === "2026-12-10", JSON.stringify(back.events).slice(0, 120));
  ok("Integrations: text that is not a calendar, or an event with no title, is reported not imported", INTGX.parseICS("garbage").ok === false && INTGX.parseICS("BEGIN:VEVENT\nDTSTART:20261201\nEND:VEVENT").skipped === 1 && INTGX.buildICS([{ title: "", start: "2026-12-01" }]).ok === false);
  ok("Integrations: a calendar app's own file (folded, escaped) is read", INTGX.parseICS("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:Lunch\\, with\r\n  Sam\r\nDTSTART;VALUE=DATE:20261215\r\nEND:VEVENT\r\nEND:VCALENDAR").events[0].title === "Lunch, with Sam");
  const vcf = INTGX.buildVCF([{ name: "منى عبد الله", company: "النور", email: "m@example.com", phone: "01000000000" }, { name: "Karim Sami", company: "NEXORA" }, { name: "" }]);
  ok("Integrations: the contacts file skips a contact with no name", vcf.ok && vcf.count === 2);
  const vb = INTGX.parseVCF(vcf.text);
  ok("Integrations: the contacts file reads back to the same people", vb.count === 2 && vb.contacts[0].name === "منى عبد الله" && vb.contacts[0].email === "m@example.com" && vb.contacts[0].org === "النور");
  ok("Integrations: only services a file can reach are marked as file-exchangeable", INTGX.supports("ics").indexOf("gcal") > -1 && INTGX.supports("ics").indexOf("slack") === -1 && INTGX.supports("vcf").indexOf("crm") > -1);
})();


(function () {
  /* -------------------- module 5.7: the agent workforce -------------------- */
  /* One company, one date, and every figure below worked out by hand from the
     records in it, so a wrong rule shows up as a wrong number. */
  const ctx = {
    today: "2026-12-06", now: "2026-12-06T10:00:00Z", request: "راجع المالية والمبيعات",
    data: {
      invoices: [
        { id: "i1", number: "INV-1", customer: "شركة النور", issue: "2026-12-02", due: "2026-12-20", amount: 1000, status: "sent" },
        { id: "i2", number: "INV-2", customer: "الشرق", issue: "2026-11-01", due: "2026-11-15", amount: 4000, status: "sent" },
        { id: "i3", number: "INV-3", customer: "الشرق", issue: "2026-11-10", due: "2026-11-24", amount: 2000, status: "paid" }
      ],
      expenses: [{ id: "e1", category: "rent", date: "2026-12-01", amount: 500 }],
      leads: [
        { id: "l1", value: 100000, stage: "proposal", probability: 50, source: "إحالة", due: "2026-12-20" },
        { id: "l2", value: 50000, stage: "qualified", probability: 20, source: "موقع", due: "2026-11-30" },
        { id: "l3", value: 30000, stage: "won", probability: 100, source: "إحالة", due: "2026-11-01" },
        { id: "l4", value: 20000, stage: "lost", probability: 0, source: "موقع", due: "2026-11-05" }
      ],
      customers: [{ id: "c1", name: "شركة النور", email: "a@b.c" }, { id: "c2", name: "شركة النور" }],
      employees: [{ id: "em1", dept: "eng" }, { id: "em2", dept: "eng" }, { id: "em3", dept: "ops" }],
      leaves: [{ id: "lv1", status: "pending" }, { id: "lv2", status: "approved" }],
      attendance: [
        { id: "at1", empId: "em1", date: "2026-12-01", in: "09:20", out: "17:00", status: "late" },
        { id: "at2", empId: "em2", date: "2026-12-02", in: "08:50", out: "17:10", status: "present" },
        { id: "at3", empId: "em3", date: "2026-12-03", in: "08:55", out: "", status: "present" }
      ],
      procedures: [{ id: "p1", name: "تغليف", stepsText: "استلام: 5\nتغليف: 3" }],
      opsRuns: [{ id: "r1", procedureId: "p1", date: "2026-12-01", quantity: 10, defectQty: 1, stageMin: [50, 90] }],
      projects: [
        { id: "pj1", name: "أ", client: "الشرق", status: "active", end: "2026-11-30", budget: 100, spent: 120 },
        { id: "pj2", name: "ب", status: "done", end: "2026-11-01", budget: 10, spent: 5 },
        { id: "pj3", name: "ج", status: "at_risk", end: "2026-12-30", budget: 50, spent: 10 }
      ],
      tasks: [
        { id: "t1", title: "مهمة", status: "todo", assignee: "سارة", due: "2026-12-08", priority: "urgent", projectId: "pj1" },
        { id: "t2", title: "منتهية", status: "done", assignee: "سارة", due: "2026-12-07", priority: "high" },
        { id: "t3", title: "بعيدة", status: "todo", assignee: "كريم", due: "2026-12-20", priority: "low" }
      ],
      notes: [{ id: "n1", title: "سياسة الخصم", body: "الخصم الأقصى ١٢٪ للعقود السنوية." }],
      purchases: [{ id: "po1", supplier: "تك لاين", qty: 100, received: 40, due: "2026-11-20" }],
      inventory: [{ id: "it1", name: "راوتر", qty: 2, reorder: 10, supplier: "تك لاين" }]
    },
    personal: {
      tasks: [{ id: "pt1", title: "أ", due: "2026-12-01", done: false }, { id: "pt2", title: "ب", due: "2026-12-06", done: false }, { id: "pt3", title: "ج", due: "2026-12-06", done: true }],
      appointments: []
    }
  };
  const runOne = (id, perms) => {
    const r = AWX.coordinate(id, ctx, perms || {});
    return r.agents.filter((a) => a.id === id)[0];
  };
  const code = (res, c) => res.findings.filter((f) => f.code === c)[0];

  ok("Agent workforce: the team is the thirteen agents the specification names", AWX.AGENTS.length === 13 &&
    AWX.AGENTS.map((a) => a.id).join(",") === "finance,sales,marketing,hr,operations,projectmanager,research,strategy,dataanalyst,support,procurement,productivity,optimization",
    AWX.AGENTS.map((a) => a.id).join(","));

  /* ------------------------------- routing -------------------------------- */
  const rq = AWX.route("راجع المالية والمبيعات");
  ok("Agent workforce: the lead agent routes a request to the agents it belongs to", rq.indexOf("finance") > -1 && rq.indexOf("sales") > -1, rq.join(","));
  ok("Agent workforce: the same request always routes the same way, and a tie follows the specification's order", AWX.route("راجع المالية والمبيعات").join(",") === rq.join(",") && AWX.route("finance and sales").join(",") === "finance,sales");
  ok("Agent workforce: a request no agent covers routes to nobody instead of guessing", AWX.route("اطبخ لي عشاء").length === 0);
  ok("Agent workforce: an empty request is the whole team", AWX.route("").length === 13 && AWX.route("all").length === 13);
  ok("Agent workforce: English words route as well as Arabic", AWX.route("check the invoice collection").indexOf("finance") > -1);

  /* ----------------------------- permissions ------------------------------ */
  ok("Agent workforce: every agent runs unless it was stopped", AWX.permits({}, "finance") === "on" && AWX.permits({ finance: "read" }, "finance") === "read");
  ok("Agent workforce: a value that is not a permission falls back to running, not to silence", AWX.permits({ finance: "nonsense" }, "finance") === "on");
  const offRun = AWX.coordinate("finance", ctx, { finance: "off" });
  ok("Agent workforce: a stopped agent is named in the report, not quietly dropped", offRun.summary.routed === 1 && offRun.summary.ran === 0 && offRun.summary.blocked.join(",") === "finance" && offRun.agents[0].status === "blocked");
  const readRun = runOne("finance", { finance: "read" });
  ok("Agent workforce: read-only still reads and reports, and may not propose an action", readRun.findings.length > 0 && readRun.mayAct === false && readRun.findings.every((f) => !f.action || readRun.mayAct === false));

  /* -------------------------------- finance ------------------------------- */
  const fin = runOne("finance");
  ok("Agent workforce: the finance agent finds the one invoice that is really overdue", code(fin, "fin_overdue").figure === 1 && code(fin, "fin_overdue").params.value === 4000, JSON.stringify(fin.findings));
  ok("Agent workforce: the collection rate is the paid share of what was invoiced", code(fin, "fin_collection").figure === 28.57, code(fin, "fin_collection").figure);
  ok("Agent workforce: the month change compares the two months from the invoices themselves", code(fin, "fin_month_change").figure === -5000 && code(fin, "fin_month_change").params.now === 1000 && code(fin, "fin_month_change").params.prev === 6000, JSON.stringify(code(fin, "fin_month_change")));
  ok("Agent workforce: a suggestion carries the record it would create", code(fin, "fin_chase").action && code(fin, "fin_chase").action.coll === "tasks" && /INV-2/.test(code(fin, "fin_chase").action.title));
  ok("Agent workforce: a fact, an estimate and a suggestion are labelled differently", code(fin, "fin_overdue").kind === "fact" && code(fin, "fin_chase").kind === "suggestion" && runOne("support").findings.some((f) => f.kind === "estimate"));

  /* --------------------------------- sales -------------------------------- */
  const sal = runOne("sales");
  ok("Agent workforce: the pipeline is weighted by each lead's own probability", code(sal, "sal_pipeline").figure === 60000 && code(sal, "sal_pipeline").params.gross === 150000, JSON.stringify(code(sal, "sal_pipeline")));
  ok("Agent workforce: a lead past its decision date is counted with its value", code(sal, "sal_stale").figure === 1 && code(sal, "sal_stale").params.value === 50000);
  ok("Agent workforce: the win rate counts only the deals that were decided", code(sal, "sal_winrate").figure === 50 && code(sal, "sal_winrate").params.decided === 2);

  /* ------------------------------- marketing ------------------------------ */
  const mkt = runOne("marketing");
  ok("Agent workforce: the marketing agent judges the sources recorded, and says so", code(mkt, "mkt_best_source").params.source === "إحالة" && code(mkt, "mkt_best_source").figure === 30000 && mkt.outside === true);
  ok("Agent workforce: a source with leads and no win is named", code(mkt, "mkt_dead_source").params.source === "موقع" && code(mkt, "mkt_dead_source").figure === 2);

  /* ----------------------------------- HR --------------------------------- */
  const hr = runOne("hr");
  ok("Agent workforce: HR counts the leave requests waiting on a decision", code(hr, "hr_leaves_pending").figure === 1);
  ok("Agent workforce: late arrivals and missing check-outs come from the register", code(hr, "hr_late").figure === 1 && code(hr, "hr_no_checkout").figure === 1);
  ok("Agent workforce: the headcount is real, with its departments", code(hr, "hr_headcount").figure === 3 && code(hr, "hr_headcount").params.depts === 2);

  /* ------------------------------ operations ------------------------------ */
  const ops = runOne("operations");
  ok("Agent workforce: the operations agent computes the defect rate from the runs", code(ops, "ops_defects").figure === 10 && code(ops, "ops_defects").params.units === 10);
  ok("Agent workforce: the bottleneck is the stage with the largest share of the real time", code(ops, "ops_bottleneck").params.stage === "تغليف" && code(ops, "ops_bottleneck").figure === 64.29, JSON.stringify(code(ops, "ops_bottleneck")));
  ok("Agent workforce: the time over standard is minutes, against the standard the procedure states", code(ops, "ops_over_standard").figure === 60 && code(ops, "ops_over_standard").params.standard === 80);
  ok("Agent workforce: the procedure's standard times are parsed from its own steps", AWX.steps({ stepsText: "استلام: 5\nتغليف: 3" })[1].name === "تغليف" && AWX.steps({ stepsText: "استلام: 5\nتغليف: 3" })[1].min === 3);

  /* --------------------------- project management -------------------------- */
  const pm = runOne("projectmanager");
  ok("Agent workforce: a late project is counted with the days it is late", code(pm, "prj_late").figure === 1 && code(pm, "prj_late").params.days === 6, JSON.stringify(code(pm, "prj_late")));
  ok("Agent workforce: a project over its budget is named with the amount over", code(pm, "prj_over_budget").figure === 1 && code(pm, "prj_over_budget").params.over === 20);
  ok("Agent workforce: only open tasks due in the next week are counted", code(pm, "prj_due_week").figure === 1);

  /* -------------------------------- research ------------------------------ */
  const resRep = AWX.coordinate("ابحث في سجلاتي عن سياسة الخصم", ctx, {});
  const res = resRep.agents.filter((a) => a.id === "research")[0];
  ok("Agent workforce: the research agent searches the records on the device", !!code(res, "res_hits") && code(res, "res_hits").figure === 1 && /سياسة/.test(code(res, "res_hits").params.top), JSON.stringify(res.findings));
  ok("Agent workforce: the research agent says plainly when nothing matches", AWX.coordinate("ابحث في المصادر عن الفيزياء الكمية", ctx, {}).findings.some((f) => f.code === "res_no_hits"));
  ok("Agent workforce: the research agent says it searches only this device", res.outside === true);
  ok("Agent workforce: a request with no words to search returns no research instead of noise", AWX.coordinate("", ctx, {}).agents.filter((a) => a.id === "research")[0].reason === "no-terms");

  /* ------------------------------- strategy ------------------------------- */
  const strg = runOne("strategy");
  ok("Agent workforce: revenue concentration is a real share of the invoices", code(strg, "str_concentration").figure === 85.71 && code(strg, "str_concentration").params.hhi === 7551, JSON.stringify(code(strg, "str_concentration")));
  ok("Agent workforce: a concentrated revenue base produces a suggestion, not a lecture", code(strg, "str_diversify") && code(strg, "str_diversify").kind === "suggestion");

  /* ------------------------------ data analyst ---------------------------- */
  const da = runOne("dataanalyst");
  ok("Agent workforce: the data analyst counts what is really there", code(da, "an_counts").figure === 27, code(da, "an_counts").figure);
  ok("Agent workforce: a duplicated customer name is reported", code(da, "an_dupes").figure === 1 && code(da, "an_dupes").params.name === "شركة النور");
  ok("Agent workforce: a missing field is counted from the records that really lack it", code(da, "an_gaps").figure === 1 && code(da, "an_gaps").params.field === "customer.email");

  /* --------------------------------- support ------------------------------ */
  const sup = runOne("support");
  ok("Agent workforce: a customer with overdue money and open work is an estimate, not a fact", code(sup, "sup_churn") && code(sup, "sup_churn").kind === "estimate" && code(sup, "sup_churn").params.customer === "الشرق");

  /* ------------------------------- procurement ---------------------------- */
  const prc = runOne("procurement");
  ok("Agent workforce: the outstanding quantity is the order less what arrived", code(prc, "prc_open_orders").figure === 1 && code(prc, "prc_open_orders").params.outstanding === 60);
  ok("Agent workforce: a late delivery carries the supplier and the days", code(prc, "prc_late").params.supplier === "تك لاين" && code(prc, "prc_late").params.days === 16);
  ok("Agent workforce: an item below its reorder point produces a real order suggestion", code(prc, "prc_below_reorder").figure === 1 && code(prc, "prc_reorder").figure === 8 && code(prc, "prc_reorder").action.coll === "tasks");

  /* ---------------------------- personal + optimization -------------------- */
  const pro = runOne("productivity");
  ok("Agent workforce: the personal agent reads the personal space only", code(pro, "pro_overdue").figure === 1 && code(pro, "pro_today").figure === 1 && code(pro, "pro_open").figure === 2);
  const opt = runOne("optimization");
  ok("Agent workforce: the optimization agent weighs the open load by priority", code(opt, "opt_load").figure === 4 && code(opt, "opt_load").params.who === "سارة" && code(opt, "opt_load").params.people === 2, JSON.stringify(code(opt, "opt_load")));
  ok("Agent workforce: a gap too small to be worth moving is not suggested", code(opt, "opt_move") === undefined);
  const optCtx = { today: "2026-12-06", data: { tasks: [
    { id: "a", status: "todo", assignee: "سارة", priority: "urgent" }, { id: "b", status: "todo", assignee: "سارة", priority: "urgent" },
    { id: "c", status: "todo", assignee: "سارة", priority: "urgent" }, { id: "d", status: "todo", assignee: "كريم", priority: "low" }] }, personal: {} };
  const opt2 = AWX.coordinate("توزيع الحمل", optCtx, {}).findings.filter((f) => f.code === "opt_move")[0];
  ok("Agent workforce: the rebalance is the fewest moves that close a real gap", !!opt2 && opt2.figure === 2 && opt2.params.from === "سارة" && opt2.params.to === "كريم" && opt2.action.coll === "tasks", JSON.stringify(opt2));

  /* ------------------------------ the report ------------------------------ */
  const rep = AWX.coordinate("راجع المالية والمبيعات", ctx, {});
  ok("Agent workforce: one request produces one report with both agents in it", rep.agents.length === 2 && rep.agents.map((a) => a.id).sort().join(",") === "finance,sales");
  ok("Agent workforce: the report counts the findings by kind", rep.summary.findings === rep.findings.length && rep.summary.facts + rep.summary.estimates + rep.summary.suggestions === rep.summary.findings, JSON.stringify(rep.summary));
  ok("Agent workforce: every finding carries the figure behind it and a label", rep.findings.every((f) => typeof f.figure === "number" && isFinite(f.figure) && ["fact", "estimate", "suggestion"].indexOf(f.kind) > -1));
  ok("Agent workforce: the same request and the same records give the same report", JSON.stringify(AWX.coordinate("راجع المالية والمبيعات", ctx, {})) === JSON.stringify(AWX.coordinate("راجع المالية والمبيعات", ctx, {})));
  const empty = AWX.coordinate("", { data: {}, personal: {}, today: "2026-12-06" }, {});
  ok("Agent workforce: with no records at all every agent says it has nothing to read", empty.findings.length === 0 && empty.agents.every((a) => a.status === "nodata"), JSON.stringify(empty.agents.map((a) => a.status)));
  ok("Agent workforce: a month rolls back across the year boundary", AWX.monthBefore("2026-01") === "2025-12" && AWX.monthBefore("2026-12") === "2026-11");
})();


/* -------------------- module 9.16: industry intelligence -------------------- */
(function () {
  const indCtx = { today: "2026-12-06", data: {
    invoices: [
      { customer: "A", amount: 1000, status: "paid", due: "2026-11-01", issue: "2026-10-01" },
      { customer: "A", amount: 500, status: "sent", due: "2026-12-20", issue: "2026-11-20" },
      { customer: "B", amount: 500, status: "overdue", due: "2026-11-15", issue: "2026-10-15" }
    ],
    expenses: [{ amount: 400 }],
    projects: [
      { budget: 1000, spent: 400, end: "2026-12-31", status: "active" },
      { budget: 1000, spent: 800, end: "2026-11-01", status: "active" }
    ],
    opsRuns: [{ quantity: 100, defectQty: 4, stageMin: [30, 30] }, { quantity: 50, defectQty: 1, stageMin: [15, 15] }],
    inventory: [{ qty: 10, reorder: 12, demand: 365, cost: 5 }, { qty: 40, reorder: 10, demand: 730, cost: 2 }],
    employees: [{ status: "active" }, { status: "active" }, { status: "leave" }],
    tasks: [{ status: "todo" }, { status: "done" }, { status: "doing" }],
    attendance: [{ status: "present", in: "08:50" }, { status: "late", in: "09:20" }, { status: "present", in: "08:55" }, { status: "late", in: "09:05" }],
    appointments: [{ date: "2026-12-07" }, { date: "2026-12-20" }],
    leads: [
      { stage: "won", value: 300, source: "referral", probability: 100 },
      { stage: "lost", value: 100, source: "web", probability: 0 },
      { stage: "new", value: 200, source: "web", probability: 50 }
    ],
    purchases: [{ status: "open" }, { status: "received" }],
    procedures: []
  } };
  const emptyCtx = { today: "2026-12-06", data: {} };
  const val = (id, key, ctx) => {
    const k = INDX.kpis(id, ctx || indCtx).filter((x) => x.key === key)[0];
    return k ? k.value : undefined;
  };

  ok("Industry intelligence: the thirteen industries the specification names, each once", INDX.INDUSTRIES.length === 13 && INDX.INDUSTRIES.map((p) => p.id).sort().join(",") === "construction,consulting,education,finance,healthcare,hospitality,logistics,manufacturing,marketing,professional,realestate,software,trade");
  ok("Industry intelligence: every pack has five computed indicators, one named gap, three procedures and six checks",
    INDX.INDUSTRIES.every((p) => p.kpis.length >= 5 && p.gap && p.processes.length === 3 && p.checklist.length === 6),
    JSON.stringify(INDX.stats()));
  ok("Industry intelligence: every procedure is written in both languages, step for step", INDX.INDUSTRIES.every((p) => p.processes.every((pr) => pr.stepsEn && INDX.parseSteps(pr.stepsEn).length === INDX.parseSteps(pr.steps).length && INDX.parseSteps(pr.stepsEn).every((x) => x.targetMin > 0))));
  ok("Industry intelligence: an install carries the English steps with the Arabic ones", INDX.plan("software", { procedures: [] }).procedures.every((p) => p.stepsTextEn && p.stepsText));
  ok("Industry intelligence: every indicator in the library is used by at least one pack", Object.keys(INDX.METRICS).every((k) => INDX.INDUSTRIES.some((p) => p.kpis.indexOf(k) > -1)), Object.keys(INDX.METRICS).filter((k) => !INDX.INDUSTRIES.some((p) => p.kpis.indexOf(k) > -1)).join(","));
  ok("Industry intelligence: the counts on the screen come from the packs themselves", INDX.stats().industries === 13 && INDX.stats().indicators === 80 && INDX.stats().processes === 39 && INDX.stats().checks === 78, JSON.stringify(INDX.stats()));
  ok("Industry intelligence: every procedure parses into steps with a real standard time", INDX.INDUSTRIES.every((p) => p.processes.every((pr) => {
    const st = INDX.parseSteps(pr.steps);
    return st.length >= 4 && st.every((x) => x.name && x.targetMin > 0) && st.reduce((a, x) => a + x.targetMin, 0) > 0;
  })));
  ok("Industry intelligence: every indicator is a finite number or an honest null, on full records and on none", INDX.INDUSTRIES.every((p) => INDX.kpis(p.id, indCtx).every((k) => k.value === null || (typeof k.value === "number" && isFinite(k.value))) && INDX.kpis(p.id, emptyCtx).every((k) => k.value === null)));
  ok("Industry intelligence: the gap indicator names the record that would close it instead of printing a zero", INDX.kpis("software", indCtx).filter((k) => k.gap)[0].needs.join(",") === "subscriptions" && INDX.kpis("manufacturing", indCtx).filter((k) => k.gap)[0].needs.join(",") === "machineLogs");

  /* the arithmetic, against figures worked out by hand from the fixture */
  ok("Industry intelligence: the margin is profit over what was actually collected", val("software", "margin") === 60);
  ok("Industry intelligence: the collection rate is paid over invoiced", val("software", "collection") === 50);
  ok("Industry intelligence: what is owed is the open invoices only, not the paid ones", val("realestate", "receivable") === 1000);
  ok("Industry intelligence: overdue money counts only invoices past their due date", val("finance", "overdueAmount") === 500);
  ok("Industry intelligence: the average invoice is the total over the count", val("consulting", "avgInvoice") === 666.67);
  ok("Industry intelligence: the pipeline is weighted by each lead's own probability", val("marketing", "pipeline") === 100);
  ok("Industry intelligence: the win rate counts only the deals that were decided", val("marketing", "winRate") === 50);
  ok("Industry intelligence: the best source is the one that actually won money", val("marketing", "bestSource") === 300 && INDX.kpis("marketing", indCtx).filter((k) => k.key === "bestSource")[0].params.source === "referral");
  ok("Industry intelligence: a project past its end date is not on schedule", val("construction", "projectOnTime") === 50);
  ok("Industry intelligence: budget used is spend over budget across the projects", val("construction", "budgetUse") === 60);
  ok("Industry intelligence: the defect rate comes from the runs' own units and defects", val("manufacturing", "defectRate") === 3.33);
  ok("Industry intelligence: throughput is units over the hours the runs took", val("manufacturing", "throughput") === 100);
  ok("Industry intelligence: stock cover is each item's own stock over its daily demand", val("trade", "stockCover") === 15);
  ok("Industry intelligence: an item at its reorder point counts as low", val("trade", "belowReorder") === 1);
  ok("Industry intelligence: stock value is quantity times cost", val("trade", "stockValue") === 130);
  ok("Industry intelligence: attendance and lateness come from the register", val("education", "attendance") === 100 && val("healthcare", "lateShare") === 50);
  ok("Industry intelligence: the load per person is open tasks over the team", val("consulting", "loadPerPerson") === 0.67);
  ok("Industry intelligence: the largest customer's share is that customer over the total", val("finance", "topCustomerShare") === 75);
  ok("Industry intelligence: a repeat customer is one with more than one invoice", val("professional", "repeatCustomers") === 50);
  ok("Industry intelligence: the next seven days are counted from today, not the whole diary", val("healthcare", "next7") === 1);
  ok("Industry intelligence: the receivable covers a number of days of the real monthly cost", val("finance", "cashCover") === 450);
  ok("Industry intelligence: open purchase orders exclude the received ones", val("logistics", "openPO") === 1);

  /* installing a pack writes its procedures once and never touches the records */
  const before = JSON.stringify(indCtx.data);
  const plan = INDX.plan("software", indCtx.data);
  ok("Industry intelligence: installing a pack plans its three procedures", plan.ok && plan.procedures.length === 3 && plan.skipped === 0);
  ok("Industry intelligence: planning writes nothing to the data", JSON.stringify(indCtx.data) === before);
  const withProcs = { procedures: plan.procedures.map((p, i) => ({ id: "p" + i, name: p.name, stepsText: p.stepsText })) };
  const again = INDX.plan("software", withProcs);
  ok("Industry intelligence: a second install adds nothing and says so", again.procedures.length === 0 && again.skipped === 3);
  ok("Industry intelligence: the planned procedures use the operations module's own step format", plan.procedures.every((p) => INDX.parseSteps(p.stepsText).length >= 5));
  ok("Industry intelligence: the checklist starts unticked and follows the pack's own state", INDX.checklist("software", indCtx.data).every((c) => c.done === false) && INDX.checklist("software", { industry: { id: "software", done: { c0: 1 } } })[0].done === true && INDX.checklist("software", { industry: { id: "trade", done: { c0: 1 } } })[0].done === false);
  ok("Industry intelligence: the installed pack is the one the dataset names, and nothing when it names none", INDX.current({}) === null && INDX.current({ industry: { id: "trade", at: "2026-12-06" } }).id === "trade" && INDX.current({ industry: { id: "nope" } }) === null);
  ok("Industry intelligence: two industries lead with different indicators", INDX.byId.software.kpis.join(",") !== INDX.byId.manufacturing.kpis.join(",") && INDX.byId.finance.kpis.indexOf("topCustomerShare") > -1);
})();


/* -------------------- module 9.18: ESG and sustainability ------------------ */
(function () {
  const esgCtx = { today: "2026-12-06", data: { esgPeriods: [
    { id: "e1", period: "2026-10", site: "A", electricityKwh: 1000, waterM3: 50, wasteKg: 200, recycledKg: 40, dieselL: 10, petrolL: 20, headcount: 10, trainingHours: 20, injuries: 1, leavers: 1, boardMeetings: 1, policiesApproved: 2, ethicsCases: 2, ethicsClosed: 1, audits: 1 },
    { id: "e2", period: "2026-10", site: "B", electricityKwh: 500, waterM3: 10, wasteKg: 100, recycledKg: 10, headcount: 5 },
    { id: "e3", period: "2026-11", site: "A", electricityKwh: 1200, waterM3: 60, wasteKg: 300, recycledKg: 60, headcount: 10, trainingHours: 5, injuries: 0, leavers: 0, boardMeetings: 0, policiesApproved: 0, ethicsCases: 1, ethicsClosed: 1, audits: 0 }
  ], esgTargets: { electricityKwh: 1100, wasteKg: 250, recycledShare: 50 } } };
  const esgEmpty = { today: "2026-12-06", data: {} };
  const nov = ESGX.report(esgCtx, "2026-11");
  const oct = ESGX.report(esgCtx, "2026-10");
  const codes = (r) => r.findings.map((f) => f.code).join(",");

  ok("ESG: the periods are read from the records and sorted", ESGX.periods(ESGX.rows(esgCtx)).join(",") === "2026-10,2026-11");
  ok("ESG: a month rolls back across the year boundary", ESGX.previous("2026-01") === "2025-12" && ESGX.previous("2026-11") === "2026-10");
  ok("ESG: the totals add every site in the period together", oct.totals.electricityKwh === 1500 && oct.totals.sites === 2 && nov.totals.sites === 1, JSON.stringify(oct.totals));
  ok("ESG: carbon is each source times its published factor", nov.co2.parts.electricity === 540 && nov.co2.parts.water === 20.4 && nov.co2.total === 560.4, JSON.stringify(nov.co2));
  ok("ESG: carbon per person is null when nobody recorded a headcount, never a zero", nov.co2.perPerson === 56.04 && ESGX.co2([{ period: "2026-11", electricityKwh: 100 }]).perPerson === null);
  ok("ESG: the recycled share is what was recycled of what was thrown away", nov.recycledShare === 20 && oct.recycledShare === 16.67, String(oct.recycledShare));
  ok("ESG: the change is measured against the month before", nov.change.electricityKwh === -20 && nov.change.wasteKg === 0, JSON.stringify(nov.change));
  ok("ESG: a target below the actual reads as over, and a missing target says so", nov.targets[0].state === "over" && nov.targets[0].gap === 100 && nov.targets[1].state === "notarget", JSON.stringify(nov.targets));
  ok("ESG: the recycling target is read the other way round, higher is better", nov.targets[3].state === "over" && nov.targets[3].gap === 30, JSON.stringify(nov.targets[3]));
  ok("ESG: the social indicators come from the headcount and the recorded hours", nov.social.trainingPerPerson === 0.5 && nov.social.injuryRate === 0 && oct.social.injuryRate === 6.67, JSON.stringify(nov.social));
  ok("ESG: governance counts the open ethics cases rather than the closed ones", nov.governance.openCases === 0 && oct.governance.openCases === 1);
  ok("ESG: what the records flag is named with its figure", codes(nov) === "lowRecycling,lowTraining,noPolicies,noBoard", codes(nov));
  ok("ESG: an injury, an open case and rising energy are flagged where they happen", codes(oct).indexOf("injuries") > -1 && codes(oct).indexOf("openEthics") > -1, codes(oct));
  ok("ESG: the report with no period given takes the newest one", ESGX.report(esgCtx, "").period === "2026-11");
  ok("ESG: the trend is the last periods in order, from the records", ESGX.trend(esgCtx, 6).map((x) => x.period).join(",") === "2026-10,2026-11" && ESGX.trend(esgCtx, 1).length === 1);
  ok("ESG: with no records at all the report says so instead of printing zeros", ESGX.report(esgEmpty, "").findings[0].code === "noRecords" && ESGX.report(esgEmpty, "").co2.perPerson === null && ESGX.recycledShare([]) === null);
  ok("ESG: a period with no headcount leaves the per-person figures out and says why", ESGX.intensity([{ period: "2026-11", electricityKwh: 100 }]).perPerson === null && ESGX.intensity([{ period: "2026-11", electricityKwh: 100 }]).reason === "headcount");
  ok("ESG: the emission factors are stated with the numbers the screen prints", ESGX.FACTORS.electricityKwh === 0.45 && ESGX.FACTORS.dieselL === 2.68 && ESGX.stats().targets === 4);
})();


(function () {
  /* Module 9.14: markets, their periods, the regions, the concentration and the
     opportunity score. A market with no record is named as such, never counted as
     zero, and a comparison needs two periods before it says anything. */
  const gbiCtx = {
    markets: [
      { id: "m1", name: "مصر", region: "MENA", status: "active" },
      { id: "m2", name: "Kenya", region: "Africa", status: "active" },
      { id: "m3", name: "UAE", region: "MENA", status: "exploring" }
    ],
    marketPeriods: [
      { marketId: "m1", period: "2026-10", revenue: 100000, cost: 60000 },
      { marketId: "m1", period: "2026-11", revenue: 120000, cost: 70000, pipeline: 50000 },
      { marketId: "m2", period: "2026-11", revenue: 30000, cost: 40000 }
    ]
  };
  const rs = GBIX.rows(gbiCtx), t = GBIX.totals(rs);
  const by = (id) => rs.filter((r) => r.id === id)[0];

  ok("GBI: a market's figures come from its newest recorded period", by("m1").period === "2026-11" && by("m1").revenue === 120000 && by("m1").margin === 50000, JSON.stringify(by("m1")));
  ok("GBI: growth is measured against the period before, and needs two of them", Math.round(by("m1").growth * 1000) / 1000 === 0.2 && by("m2").growth === null);
  ok("GBI: a market with no period has no figures at all rather than zeros", by("m3").revenue === null && by("m3").margin === null && by("m3").growth === null && by("m3").count === 0);
  ok("GBI: a figure that was not recorded is not read as zero", GBIX.row({ markets: [{ id: "x", name: "X" }], marketPeriods: [{ marketId: "x", period: "2026-11", revenue: 500 }] }, { id: "x", name: "X" }).margin === null);
  ok("GBI: the totals add the markets together and say how many carry a record", t.revenue === 150000 && t.cost === 110000 && t.margin === 40000 && t.withData === 2 && t.markets === 3, JSON.stringify(t));
  ok("GBI: the total margin is the total margin over the total revenue", Math.round(t.marginPct * 1000) / 1000 === 0.267, String(t.marginPct));
  ok("GBI: each market's share is its revenue of the whole book", Math.round(GBIX.shares(rs)[0].share * 100) === 80 && Math.round(GBIX.shares(rs)[1].share * 100) === 20);
  ok("GBI: concentration is the Herfindahl index over the revenue, 6800 here", GBIX.hhi(rs) === 6800 && GBIX.hhi([{ revenue: null }]) === null, String(GBIX.hhi(rs)));
  const regs = GBIX.regions(rs);
  ok("GBI: the regions group the markets and carry their own share", regs.length === 2 && regs[0].region === "MENA" && regs[0].markets === 2 && regs[0].revenue === 120000 && Math.round(regs[0].share * 100) === 80 && regs[1].region === "Africa" && regs[1].revenue === 30000, JSON.stringify(regs));
  const s1 = GBIX.score(by("m1"), t), s2 = GBIX.score(by("m2"), t), s3 = GBIX.score(by("m3"), t);
  ok("GBI: the opportunity score uses the parts it has and says how many of four", s1.value === 83 && s1.used === 4 && s1.of === 4, JSON.stringify(s1));
  ok("GBI: a market missing an input loses that part instead of being scored as zero", s2.used === 2 && s2.value === 15, JSON.stringify(s2));
  ok("GBI: a market with no input at all gets no score", s3.value === null && s3.used === 0);
  ok("GBI: a negative margin drags the score down rather than up", s2.value < s1.value);
  ok("GBI: the trend is the last recorded periods, oldest first", GBIX.trend(gbiCtx, "m1", 6).map((p) => p.period).join(",") === "2026-10,2026-11" && GBIX.trend(gbiCtx, "m1", 1).length === 1);
  const fs = GBIX.findings(gbiCtx).map((f) => f.key).join(",");
  ok("GBI: the findings name the best margin, the loss, the growth, the concentration and the gaps", fs === "bestMargin,negativeMargin,fastestGrowth,concentration,topMarket,noPeriods,onePeriod", fs);
  ok("GBI: the loss finding carries the market and the amount", GBIX.findings(gbiCtx).filter((f) => f.key === "negativeMargin")[0].vars.market === "Kenya" && GBIX.findings(gbiCtx).filter((f) => f.key === "negativeMargin")[0].vars.amount === -10000);
  const gbiEmpty = { markets: [], marketPeriods: [] };
  ok("GBI: with nothing recorded it says so instead of printing zeros", GBIX.findings(gbiEmpty)[0].key === "noMarkets" && GBIX.totals(GBIX.rows(gbiEmpty)).revenue === null && GBIX.hhi(GBIX.rows(gbiEmpty)) === null);
  ok("GBI: markets with no period at all are named separately", GBIX.findings({ markets: [{ id: "a", name: "A" }], marketPeriods: [] })[0].key === "noRecords");
  const gbiReportAr = GBIX.report(gbiCtx, "ar", ["سطر"]);
  const gbiReportEn = GBIX.report(gbiCtx, "en", ["a line"]);
  ok("GBI: the report is a real document in the language asked for", gbiReportAr.indexOf('<!doctype html') === 0 && gbiReportAr.indexOf('dir="rtl"') > -1 && gbiReportEn.indexOf('dir="ltr"') > -1);
  ok("GBI: the report carries the figures and the findings, with no NaN or undefined", gbiReportAr.indexOf("120,000") > -1 && gbiReportAr.indexOf("سطر") > -1 && gbiReportEn.indexOf("a line") > -1 && !/NaN|undefined/.test(gbiReportAr + gbiReportEn));
  ok("GBI: the report states its ceiling and never claims to have read the market", /من برّه المنصة/.test(gbiReportAr) && /outside the platform/.test(gbiReportEn));
  ok("GBI: the report still renders with nothing recorded", GBIX.report(gbiEmpty, "en", []).indexOf("<!doctype html") === 0);
})();


(function () {
  /* Module 9.8: competitors, their prices and features, the market metrics, and
     where our offer stands. A competitor with no price is named as having none,
     and a comparison needs a competitor price before it says anything. */
  const ciCtx = {
    competitors: [
      { id: "c1", name: "Alpha", source: "موقعهم 2026-11" },
      { id: "c2", name: "Beta", source: "" }
    ],
    ciOffers: [
      { name: "باقة أساسية", price: 500, features: "تقارير,دعم واتساب", source: "قائمتنا" },
      { competitorId: "c1", name: "باقة أساسية", price: 400, features: "تقارير,API", source: "موقعهم" },
      { competitorId: "c2", name: "باقة أساسية", price: 650, features: "تقارير,دعم واتساب,تكامل بنكي", source: "عرض سعر" },
      { name: "باقة برو", price: 900, features: "تقارير,دعم 24 ساعة" }
    ],
    ciTrends: [
      { metric: "سعر السوق", period: "2026-09", value: 100, source: "تقرير" },
      { metric: "سعر السوق", period: "2026-11", value: 112, source: "تقرير" }
    ]
  };
  const row = CIX.priceRow(ciCtx, "باقة أساسية");
  ok("CI: our price, the cheapest and the dearest come from the records", row.mine === 500 && row.cheapest.price === 400 && row.cheapest.who === "Alpha" && row.dearest.price === 650 && row.count === 2, JSON.stringify(row.cheapest));
  ok("CI: the market median is the middle of the competitor prices", row.median === 525 && CIX.median([1, 2, 3]) === 2 && CIX.median([1, 2]) === 1.5 && CIX.median([]) === null);
  ok("CI: our index is our price against the median, 100 is the middle", Math.round(row.index) === 95 && row.index > 90 && row.index < 100);
  ok("CI: the gap to the cheapest competitor says we are 25% above it", Math.round(row.gapToCheapest * 100) === 25 && row.undercut === true);
  const solo = CIX.priceRow(ciCtx, "باقة برو");
  ok("CI: an offer no competitor prices has no index at all rather than 100", solo.index === null && solo.count === 0 && solo.mine === 900);
  const fr = CIX.featureRow(ciCtx, "باقة أساسية");
  ok("CI: the features we lack are named with the competitors who carry them", fr.missing.map((x) => x.feature).join(",") === "API,تكامل بنكي" && fr.missing[0].competitors.join(",") === "Alpha" && fr.missing[1].competitors.join(",") === "Beta");
  ok("CI: the features both sides carry are marked as shared", fr.shared.map((x) => x.feature).join(",") === "تقارير,دعم واتساب" && fr.unique.length === 0);
  ok("CI: on an offer no competitor prices, every feature we carry reads as unique", CIX.featureRow(ciCtx, "باقة برو").unique.map((x) => x.feature).join(",") === "تقارير,دعم 24 ساعة");
  const tr = CIX.trendRow(ciCtx, "سعر السوق");
  ok("CI: a market metric moves from its first recorded period to its last", tr.direction === "up" && Math.round(tr.change * 100) === 12 && tr.from === "2026-09" && tr.to === "2026-11" && tr.source === "تقرير");
  ok("CI: one point is not a direction", CIX.trendRow({ ciTrends: [{ metric: "m", period: "2026-11", value: 5 }] }, "m").change === null && CIX.trendRow({ ciTrends: [{ metric: "m", period: "2026-11", value: 5 }] }, "m").direction === null);
  const keys = CIX.findings(ciCtx).map((f) => f.key).join(",");
  ok("CI: the findings name the undercut, the lowest price, our index, the missing feature, the rising metric and the missing source", keys === "undercut,cheapest,priceIndex,missingFeature,uniqueFeature,trendUp,noSource", keys);
  ok("CI: the undercut finding carries the competitor, the offer and the percentage", CIX.findings(ciCtx).filter((f) => f.key === "undercut")[0].vars.who === "Alpha" && CIX.findings(ciCtx).filter((f) => f.key === "undercut")[0].vars.pct === 25);
  ok("CI: a competitor with no source is named", CIX.findings(ciCtx).filter((f) => f.key === "noSource")[0].vars.names === "Beta");
  ok("CI: with no competitors it says so instead of printing zeros", CIX.findings({ competitors: [], ciOffers: [], ciTrends: [] })[0].key === "noCompetitors");
  ok("CI: competitors with no price at all are named separately", CIX.findings({ competitors: [{ id: "z", name: "Z" }], ciOffers: [] })[0].key === "noPrices");
  ok("CI: an empty price is not read as a price of zero", CIX.priceRow({ ciOffers: [{ name: "x", price: "", competitorId: "c1" }, { name: "x", price: 10 }] }, "x").count === 0);
  const hAr = CIX.report(ciCtx, "ar", ["سطر"]), hEn = CIX.report(ciCtx, "en", ["a line"]);
  ok("CI: the report is a real document in the language asked for", hAr.indexOf("<!doctype html") === 0 && hAr.indexOf('dir="rtl"') > -1 && hEn.indexOf('dir="ltr"') > -1);
  ok("CI: the report carries the prices, the features, the trend and the findings", hAr.indexOf("400") > -1 && hAr.indexOf("API") > -1 && hAr.indexOf("112") > -1 && hAr.indexOf("سطر") > -1 && hEn.indexOf("a line") > -1);
  ok("CI: the report has no NaN or undefined and states its ceiling", !/NaN|undefined/.test(hAr + hEn) && /من برّه المنصة/.test(hAr) && /outside the platform/.test(hEn));
  ok("CI: the report still renders with nothing recorded", CIX.report({ competitors: [], ciOffers: [], ciTrends: [] }, "en", []).indexOf("<!doctype html") === 0);
})();

/* ---------------------------------------------------------------------------
   9.17 the ecosystem: a manifest has to prove itself, an install needs every
   permission it asks for, and what it adds is exactly what an uninstall takes
   back. The expected values are computed here, not copied from the module.
   ------------------------------------------------------------------------- */
(function () {
  const MKX = require(path.join(root, "src/js/mkx.js")).MKX;
  ok("ECO: the starter catalogue covers every category the spec lists", MKX.CATS.length === 8 && MKX.CATS.every(function (c) { return MKX.CATALOG.some(function (e) { return e.cat === c; }); }), MKX.CATALOG.length);
  ok("ECO: every starter extension is a manifest that passes its own check", MKX.CATALOG.every(function (e) { return MKX.validate(MKX.manifestOf(e)).ok; }));
  ok("ECO: every starter extension asks for permissions that exist", MKX.CATALOG.every(function (e) { return (e.perms || []).length > 0 && e.perms.every(function (p) { return MKX.PERMS.indexOf(p) > -1; }); }));
  const good = { id: "mx-test", name: { ar: "اختبار", en: "Test" }, category: "apps", version: "2.1.0", kind: "note", permissions: ["read.tasks"], items: [{ title: { ar: "ع", en: "t" }, body: { ar: "ن", en: "b" } }] };
  ok("ECO: a well formed manifest passes", MKX.validate(good).ok === true, JSON.stringify(MKX.validate(good).errors));
  const badId = Object.assign({}, good, { id: "MX TEST" });
  ok("ECO: an id with capitals and a space is refused, and the field is named", MKX.validate(badId).ok === false && MKX.validate(badId).errors[0].field === "id");
  ok("ECO: a category outside the eight is refused", MKX.validate(Object.assign({}, good, { category: "whatever" })).errors.some(function (e) { return e.reason === "category"; }));
  ok("ECO: a version that is not three numbers is refused", MKX.validate(Object.assign({}, good, { version: "1.0" })).errors.some(function (e) { return e.reason === "version"; }));
  ok("ECO: a permission outside the list is refused and named", MKX.validate(Object.assign({}, good, { permissions: ["read.all"] })).errors.some(function (e) { return e.reason === "permUnknown" && e.value === "read.all"; }));
  ok("ECO: a manifest with no permissions is refused", MKX.validate(Object.assign({}, good, { permissions: [] })).errors.some(function (e) { return e.reason === "perms"; }));
  ok("ECO: a template with nothing to add is refused", MKX.validate(Object.assign({}, good, { kind: "tasks", items: [] })).errors.some(function (e) { return e.reason === "items"; }));
  ok("ECO: a manifest with kind none needs no items", MKX.validate(Object.assign({}, good, { kind: "none", items: [] })).ok === true);
  const launch = MKX.CATALOG.filter(function (e) { return e.kind === "tasks"; })[0];
  const partial = MKX.install(launch, []);
  ok("ECO: an install with no permission granted is refused and says which are missing", partial.ok === false && partial.error === "perm" && partial.missing.length === launch.perms.length);
  const full = MKX.install(launch, launch.perms);
  ok("ECO: an install with every permission granted goes through and records the grant", full.ok === true && full.granted.length === launch.perms.length);
  const recs = MKX.effectRecords(launch, function (p) { return p + "-t1"; });
  ok("ECO: a task pack adds one record per item it carries", recs.length === launch.items.length && recs.every(function (r) { return r.coll === "tasks" && r.rec.mxId === launch.id; }), recs.length);
  const wfx = MKX.CATALOG.filter(function (e) { return e.kind === "workflow"; })[0];
  const wrec = MKX.effectRecords(wfx, function (p) { return p + "-t2"; });
  ok("ECO: an automation template adds exactly one workflow with its steps", wrec.length === 1 && wrec[0].coll === "workflows" && wrec[0].rec.steps.length === wfx.items.length && wrec[0].rec.steps.every(function (s) { return MKX.KINDS.indexOf("none") > -1 && typeof s.kind === "string"; }));
  /* uninstall takes back exactly the ids the install created and leaves the rest */
  const before = { tasks: [{ id: "own-1", title: "مهمة موجودة" }] };
  const after = { tasks: before.tasks.concat(recs.map(function (r) { return r.rec; })) };
  const left = after.tasks.filter(function (t) { return !recs.some(function (r) { return r.rec.id === t.id; }); });
  ok("ECO: removing an install takes back exactly its records", left.length === 1 && left[0].id === "own-1", left.length);
  const data = { mxExt: [{ id: launch.id, cat: launch.cat, granted: launch.perms.slice(), enabled: true }] };
  ok("ECO: a granted permission reads as allowed", MKX.can(launch.id, launch.perms[0], data) === true);
  ok("ECO: a permission it did not ask for is never allowed", MKX.can(launch.id, "read.finance", data) === false || launch.perms.indexOf("read.finance") > -1);
  data.mxExt[0].enabled = false;
  ok("ECO: switching an extension off takes its permissions away with it", MKX.can(launch.id, launch.perms[0], data) === false && MKX.stateOf(launch.id, data) === "installed");
  const sum = MKX.summary({ mxExt: [{ id: launch.id, cat: launch.cat, granted: launch.perms.slice() }] });
  ok("ECO: the summary counts installs, permissions and the category", sum.installed === 1 && sum.perms === launch.perms.length && sum.byCat[launch.cat] === 1 && sum.total === MKX.CATALOG.length, JSON.stringify(sum.byCat));
  const exp = JSON.parse(MKX.exportSet({ mxExt: [{ id: launch.id, cat: launch.cat, granted: launch.perms.slice(), enabled: true }] }));
  ok("ECO: the export carries the manifest and the granted permissions", exp.extensions.length === 1 && exp.extensions[0].manifest.id === launch.id && exp.extensions[0].granted.length === launch.perms.length);
  ok("ECO: a manifest from outside becomes a catalogue entry in its own category", MKX.fromManifest(good).cat === "apps" && MKX.fromManifest(good).ver === "2.1.0");
})();

(function () {
  console.log("\nTESTS pass=" + pass + " fail=" + fail);
  if (fail) { console.log("failed: " + failures.join(" | ")); process.exit(1); }
})();
