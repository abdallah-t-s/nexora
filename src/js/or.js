/* ============ NEXORA OR engine: real solvers, computed in the browser ============ */
const OR = (function () {
  const EPS = 1e-9;

  /* ---------- Simplex (two-phase, Bland's rule) ----------
     maximize c'x  subject to A x {<=,>=,=} b, x >= 0
     returns {status:'optimal'|'infeasible'|'unbounded', x, z, basis} */
  function simplex(cIn, AIn, bIn, signsIn) {
    const n = cIn.length, m = AIn.length;
    const A = AIn.map((r) => r.slice());
    const b = bIn.slice();
    const signs = signsIn.slice();
    for (let i = 0; i < m; i++) {
      if (b[i] < 0) { for (let j = 0; j < n; j++) A[i][j] = -A[i][j]; b[i] = -b[i]; signs[i] = signs[i] === "<=" ? ">=" : signs[i] === ">=" ? "<=" : "="; }
    }
    // column bookkeeping
    let cols = n; const slackCol = [], artCol = [];
    for (let i = 0; i < m; i++) {
      if (signs[i] === "<=") { slackCol[i] = cols++; }
      else if (signs[i] === ">=") { slackCol[i] = cols++; }
      else { slackCol[i] = -1; }
    }
    for (let i = 0; i < m; i++) { if (signs[i] === ">=" || signs[i] === "=") { artCol[i] = cols++; } else { artCol[i] = -1; } }
    const total = cols;
    const T = [];
    const basis = [];
    for (let i = 0; i < m; i++) {
      const row = new Array(total + 1).fill(0);
      for (let j = 0; j < n; j++) row[j] = A[i][j];
      if (signs[i] === "<=") row[slackCol[i]] = 1;
      if (signs[i] === ">=") row[slackCol[i]] = -1;
      if (artCol[i] > -1) { row[artCol[i]] = 1; basis[i] = artCol[i]; }
      else basis[i] = slackCol[i];
      row[total] = b[i];
      T.push(row);
    }
    const isArt = (j) => artCol.indexOf(j) > -1;

    function pivot(pr, pc) {
      const pv = T[pr][pc];
      for (let j = 0; j <= total; j++) T[pr][j] /= pv;
      for (let i = 0; i < m; i++) {
        if (i === pr) continue;
        const f = T[i][pc];
        if (Math.abs(f) > 1e-14) for (let j = 0; j <= total; j++) T[i][j] -= f * T[pr][j];
      }
      basis[pr] = pc;
    }
    function reduced(cost) {
      // d_j = c_j - cB B^-1 a_j
      const d = new Array(total).fill(0);
      for (let j = 0; j < total; j++) {
        let z = 0;
        for (let i = 0; i < m; i++) z += cost[basis[i]] * T[i][j];
        d[j] = cost[j] - z;
      }
      return d;
    }
    function run(cost) {
      for (let iter = 0; iter < 500; iter++) {
        const d = reduced(cost);
        let enter = -1;
        for (let j = 0; j < total; j++) { if (d[j] > 1e-8) { enter = j; break; } } // Bland
        if (enter === -1) return "optimal";
        let leave = -1, best = Infinity;
        for (let i = 0; i < m; i++) {
          if (T[i][enter] > 1e-9) {
            const ratio = T[i][total] / T[i][enter];
            if (ratio < best - 1e-12 || (Math.abs(ratio - best) <= 1e-12 && basis[i] < basis[leave])) { best = ratio; leave = i; }
          }
        }
        if (leave === -1) return "unbounded";
        pivot(leave, enter);
      }
      return "iterlimit";
    }

    // phase 1
    const c1 = new Array(total).fill(0);
    for (let j = 0; j < total; j++) if (isArt(j)) c1[j] = -1;
    const st1 = run(c1);
    let infeasible = false;
    if (st1 === "unbounded") infeasible = true;
    else {
      let val = 0;
      for (let i = 0; i < m; i++) val += c1[basis[i]] * T[i][total];
      if (val < -1e-7) infeasible = true;
    }
    if (infeasible) return { status: "infeasible" };
    // drive artificials out
    for (let i = 0; i < m; i++) {
      if (isArt(basis[i])) {
        let pc = -1;
        for (let j = 0; j < total; j++) if (!isArt(j) && Math.abs(T[i][j]) > 1e-9) { pc = j; break; }
        if (pc > -1) pivot(i, pc);
      }
    }
    // phase 2: forbid artificial columns
    const c2 = new Array(total).fill(0);
    for (let j = 0; j < n; j++) c2[j] = cIn[j];
    for (let j = 0; j < total; j++) if (isArt(j)) c2[j] = -1e7; // keep them out
    const st2 = run(c2);
    if (st2 === "unbounded") return { status: "unbounded" };
    const x = new Array(n).fill(0);
    for (let i = 0; i < m; i++) if (basis[i] < n) x[basis[i]] = Math.max(0, T[i][total]);
    let z = 0; for (let j = 0; j < n; j++) z += cIn[j] * x[j];
    return { status: "optimal", x, z, basis: basis.slice() };
  }

  /* ---------- Hungarian algorithm (min cost, rectangular ok) ---------- */
  function hungarian(costIn) {
    let a = costIn.map((r) => r.slice());
    let transposed = false;
    if (a.length > a[0].length) { a = a[0].map((_, j) => a.map((r) => r[j])); transposed = true; }
    const n = a.length, m = a[0].length;
    const INF = 1e12;
    const u = new Array(n + 1).fill(0), v = new Array(m + 1).fill(0), p = new Array(m + 1).fill(0), way = new Array(m + 1).fill(0);
    for (let i = 1; i <= n; i++) {
      p[0] = i; let j0 = 0;
      const minv = new Array(m + 1).fill(INF), used = new Array(m + 1).fill(false);
      do {
        used[j0] = true;
        const i0 = p[j0]; let delta = INF, j1 = 0;
        for (let j = 1; j <= m; j++) if (!used[j]) {
          const cur = a[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
          if (minv[j] < delta) { delta = minv[j]; j1 = j; }
        }
        for (let j = 0; j <= m; j++) { if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else { minv[j] -= delta; } }
        j0 = j1;
      } while (p[j0] !== 0);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
    }
    const res = new Array(n).fill(-1);
    for (let j = 1; j <= m; j++) if (p[j]) res[p[j] - 1] = j - 1;
    if (transposed) {
      const out = new Array(m).fill(-1);
      res.forEach((j, i) => { if (j > -1) out[j] = i; });
      return { assign: out, transposed: true };
    }
    return { assign: res, transposed: false };
  }

  /* ---------- Transportation (LP via simplex) ---------- */
  function transport(supply, demand, cost) {
    const S = supply.reduce((a, b) => a + b, 0), D = demand.reduce((a, b) => a + b, 0);
    if (S + 1e-9 < D) return { status: "infeasible", supply: S, demand: D };
    const I = supply.length, J = demand.length;
    // variables x_ij
    const c = [];
    for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) c.push(-cost[i][j]); // minimize => negate
    const A = [], b = [], signs = [];
    for (let i = 0; i < I; i++) { // supply
      const row = [];
      for (let a = 0; a < I; a++) for (let j = 0; j < J; j++) row.push(a === i ? 1 : 0);
      A.push(row); b.push(supply[i]); signs.push("<=");
    }
    for (let j = 0; j < J; j++) { // demand
      const row = [];
      for (let i = 0; i < I; i++) for (let bcol = 0; bcol < J; bcol++) row.push(bcol === j ? 1 : 0);
      A.push(row); b.push(demand[j]); signs.push(">=");
    }
    const r = simplex(c, A, b, signs);
    if (r.status !== "optimal") return { status: r.status, supply: S, demand: D };
    const alloc = [];
    let k = 0;
    for (let i = 0; i < I; i++) { const row = []; for (let j = 0; j < J; j++) row.push(Math.max(0, r.x[k++])); alloc.push(row); }
    return { status: "optimal", alloc, cost: -r.z, supply: S, demand: D };
  }

  /* ---------- Normal inverse (Acklam) ---------- */
  function normInv(p) {
    const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
    const bq = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
    const cc = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
    const pl = 0.02425;
    let q, r;
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    if (p < pl) { q = Math.sqrt(-2 * Math.log(p)); return (((((cc[0] * q + cc[1]) * q + cc[2]) * q + cc[3]) * q + cc[4]) * q + cc[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - pl) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((cc[0] * q + cc[1]) * q + cc[2]) * q + cc[3]) * q + cc[4]) * q + cc[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((bq[0] * r + bq[1]) * r + bq[2]) * r + bq[3]) * r + bq[4]) * r + 1);
  }

  /* ---------- EOQ / reorder point ---------- */
  function eoq(o) {
    const D = Math.max(0, o.demand), S = Math.max(0, o.orderCost), H = Math.max(1e-9, o.holdCost);
    const q = Math.sqrt((2 * D * S) / H);
    const orders = q > 0 ? D / q : 0;
    const total = orders * S + (q / 2) * H;
    const z = normInv(Math.min(0.999, Math.max(0.5, o.service / 100)));
    const daily = D / 365;
    const safety = z * Math.max(0, o.dev) * Math.sqrt(Math.max(0, o.lead));
    const rop = daily * Math.max(0, o.lead) + safety;
    return { q, orders, total, safety, rop, z, cycle: orders > 0 ? 365 / orders : 0 };
  }

  /* ---------- Critical path method ---------- */
  function cpm(activities) {
    const byId = {}; activities.forEach((a) => { byId[a.id] = a; });
    const indeg = {}; const succ = {};
    activities.forEach((a) => { indeg[a.id] = (a.pred || []).length; succ[a.id] = succ[a.id] || []; });
    activities.forEach((a) => (a.pred || []).forEach((p) => { if (byId[p]) (succ[p] = succ[p] || []).push(a.id); }));
    const order = []; const q = activities.filter((a) => indeg[a.id] === 0).map((a) => a.id);
    while (q.length) { const id = q.shift(); order.push(id); (succ[id] || []).forEach((s) => { indeg[s]--; if (indeg[s] === 0) q.push(s); }); }
    if (order.length !== activities.length) return { status: "cycle" };
    const es = {}, ef = {}, ls = {}, lf = {}, floatv = {};
    order.forEach((id) => {
      const a = byId[id];
      const start = (a.pred || []).reduce((mx, p) => (byId[p] ? Math.max(mx, ef[p] || 0) : mx), 0);
      es[id] = start; ef[id] = start + Number(a.dur || 0);
    });
    const projectEnd = Math.max.apply(null, Object.values(ef).concat([0]));
    order.slice().reverse().forEach((id) => {
      const s = succ[id] || [];
      lf[id] = s.length ? Math.min.apply(null, s.map((x) => ls[x])) : projectEnd;
      ls[id] = lf[id] - Number(byId[id].dur || 0);
      floatv[id] = ls[id] - es[id];
    });
    const critical = order.filter((id) => Math.abs(floatv[id]) < 1e-9);
    return { status: "ok", es, ef, ls, lf, float: floatv, projectEnd, critical, order };
  }

  /* ---------- Forecast: linear trend + seasonal index ---------- */
  function forecast(series, periods) {
    const n = series.length;
    if (n < 4) return { status: "short" };
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) { sx += i; sy += series[i]; sxx += i * i; sxy += i * series[i]; }
    const b = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    const a = (sy - b * sx) / n;
    const trend = series.map((_, i) => a + b * i);
    const seasonal = new Array(12).fill(1);
    let seasonalityUsed = false;
    if (n >= 12) {
      const sums = new Array(12).fill(0), counts = new Array(12).fill(0);
      series.forEach((v, i) => { const m = i % 12; const tr = trend[i] || 1; if (tr > 1e-9) { sums[m] += v / tr; counts[m]++; } });
      const raw = sums.map((s, i) => (counts[i] ? s / counts[i] : 1));
      const mean = raw.reduce((x, y) => x + y, 0) / 12;
      for (let i = 0; i < 12; i++) seasonal[i] = mean > 0 ? raw[i] / mean : 1;
      seasonalityUsed = true;
    }
    const fitted = series.map((v, i) => trend[i] * seasonal[i % 12]);
    let err = 0, cnt = 0, mad = 0;
    series.forEach((v, i) => { if (Math.abs(v) > 1e-9) { err += Math.abs((v - fitted[i]) / v); cnt++; } mad += Math.abs(v - fitted[i]); });
    const mape = cnt ? (err / cnt) * 100 : 0;
    const out = [];
    for (let k = 1; k <= periods; k++) out.push(Math.max(0, (a + b * (n - 1 + k)) * seasonal[(n - 1 + k) % 12]));
    return { status: "ok", slope: b, intercept: a, fitted, forecast: out, mape, mad: mad / n, seasonalityUsed, seasonal };
  }

  /* ---------- M/M/1 queue ---------- */
  function queue(lambda, mu) {
    if (mu <= lambda) return { status: "invalid" };
    const rho = lambda / mu;
    const Lq = (rho * rho) / (1 - rho);
    const L = lambda / (mu - lambda);
    const Wq = Lq / lambda;      // hours
    const W = L / lambda;        // hours
    return { status: "ok", rho, Lq, L, Wq: Wq * 60, W: W * 60, p0: 1 - rho, emptyP: 1 - rho };
  }

  /* ---------- Integer programming: 0-1 knapsack, exact by dynamic programming ----------
     Also solves the LP relaxation so the integrality gap is shown, not hidden. */
  function knapsack(weights, values, capacity) {
    const n = weights.length;
    if (!n || capacity < 0) return { status: "invalid" };
    for (let i = 0; i < n; i++) if (weights[i] < 0 || values[i] < 0) return { status: "invalid" };
    const cap = Math.floor(capacity);
    // dp over capacity, tracking the chosen set
    const best = new Array(cap + 1).fill(0);
    const take = [];
    for (let i = 0; i <= cap; i++) take.push(new Array(n).fill(false));
    for (let i = 0; i < n; i++) {
      const w = Math.floor(weights[i]);
      for (let c = cap; c >= w; c--) {
        const cand = best[c - w] + values[i];
        if (cand > best[c] + EPS) {
          best[c] = cand;
          for (let k = 0; k < n; k++) take[c][k] = take[c - w][k];
          take[c][i] = true;
        }
      }
    }
    const chosen = [];
    for (let i = 0; i < n; i++) if (take[cap][i]) chosen.push(i);
    const weight = chosen.reduce((a, i) => a + weights[i], 0);
    // LP relaxation (continuous 0..1) gives the upper bound
    const A = [weights.slice(), new Array(n).fill(1)];
    const b = [capacity, n];
    const lp = simplex(values.slice(), A, b, ["<=", "<="]);
    const lpBound = lp.status === "optimal" ? lp.z : null;
    return {
      status: "ok", chosen, value: best[cap], weight,
      lpBound, gap: lpBound === null ? null : Math.max(0, lpBound - best[cap])
    };
  }

  /* ---------- Game theory: two-player zero-sum, mixed strategies by LP ---------- */
  function zeroSum(payoff) {
    const rows = payoff.length, cols = payoff[0] ? payoff[0].length : 0;
    if (!rows || !cols) return { status: "invalid" };
    let min = Infinity;
    for (const r of payoff) for (const v of r) if (v < min) min = v;
    const k = min <= 0 ? -min + 1 : 0;           // shift so every entry is positive
    const M = payoff.map((r) => r.map((v) => v + k));
    const solve = (mat) => {                       // maximin LP over the row player
      const nR = mat.length, nC = mat[0].length;
      const c = new Array(nR).fill(0).concat([1]);
      const A = [], b = [], signs = [];
      for (let j = 0; j < nC; j++) {
        const row = [];
        for (let i = 0; i < nR; i++) row.push(-mat[i][j]);
        row.push(1);
        A.push(row); b.push(0); signs.push("<=");
      }
      A.push(new Array(nR).fill(1).concat([0])); b.push(1); signs.push("=");
      return simplex(c, A, b, signs);
    };
    const r = solve(M);
    const t = M[0].map((_, j) => M.map((row) => row[j]));   // transpose for the column player
    const cRes = solve(t);
    if (r.status !== "optimal" || cRes.status !== "optimal") return { status: r.status === "optimal" ? cRes.status : r.status };
    const pSum = r.x.slice(0, rows).reduce((a, v) => a + v, 0) || 1;
    const qSum = cRes.x.slice(0, cols).reduce((a, v) => a + v, 0) || 1;
    const rowMixed = r.x.slice(0, rows).map((v) => v / pSum);
    const colMixed = cRes.x.slice(0, cols).map((v) => v / qSum);
    const value = r.z - k;
    const check = rowMixed.reduce((a, p, i) => a + p * payoff[i].reduce((s2, v, j) => s2 + colMixed[j] * v, 0), 0);
    return { status: "ok", value, rowMixed, colMixed, check, saddle: rows === 1 || cols === 1 };
  }

  /* ---------- Decision theory: EMV, EVPI, minimax regret ---------- */
  function decision(payoff, probs) {
    const rows = payoff.length, cols = payoff[0] ? payoff[0].length : 0;
    if (!rows || !cols || probs.length !== cols) return { status: "invalid" };
    const total = probs.reduce((a, v) => a + v, 0);
    if (Math.abs(total - 1) > 1e-6 || probs.some((v) => v < 0)) return { status: "invalid" };
    const emv = payoff.map((r) => r.reduce((a, v, j) => a + v * probs[j], 0));
    let best = 0;
    for (let i = 1; i < rows; i++) if (emv[i] > emv[best] + EPS) best = i;
    const colMax = [];
    for (let j = 0; j < cols; j++) colMax.push(Math.max.apply(null, payoff.map((r) => r[j])));
    const withPerfect = colMax.reduce((a, v, j) => a + v * probs[j], 0);
    const regrets = payoff.map((r) => r.map((v, j) => colMax[j] - v));
    const rowRegret = regrets.map((r) => Math.max.apply(null, r));
    let minimax = 0;
    for (let i = 1; i < rows; i++) if (rowRegret[i] < rowRegret[minimax] - EPS) minimax = i;
    return { status: "ok", emv, best, evpi: Math.max(0, withPerfect - emv[best]), withPerfect, regrets, rowRegret, minimax };
  }

  /* ---------- Simulation: Monte Carlo with a seeded generator (reproducible) ---------- */
  function simulate(trials, base, sd, seed) {
    const n = Math.max(1, Math.floor(trials));
    if (!isFinite(base) || !isFinite(sd) || sd < 0) return { status: "invalid" };
    let s = (seed || 12345) >>> 0;
    const uni = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
    const norm = () => { const u = uni(), v = uni(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const out = [];
    for (let i = 0; i < n; i++) out.push(base + sd * norm());
    out.sort((a, b) => a - b);
    const mean = out.reduce((a, v) => a + v, 0) / n;
    const q = (p) => out[Math.min(n - 1, Math.max(0, Math.floor(p * n)))];
    const loss = out.filter((v) => v < 0).length / n;
    return { status: "ok", trials: n, mean, p10: q(0.1), p50: q(0.5), p90: q(0.9), worst: out[0], best: out[n - 1], lossProb: loss };
  }

  /* ---------- Network optimisation: shortest path and maximum flow ---------- */
  function shortestPath(nodeCount, edges, source, sink) {
    if (!nodeCount || !edges.length) return { status: "invalid" };
    const dist = new Array(nodeCount).fill(Infinity), prev = new Array(nodeCount).fill(-1);
    dist[source] = 0;
    for (let it = 0; it < nodeCount - 1; it++) {
      let changed = false;
      for (const e of edges) {
        const [u, v, w] = e;
        if (dist[u] < Infinity && dist[u] + w < dist[v] - EPS) { dist[v] = dist[u] + w; prev[v] = u; changed = true; }
        if (e[3] !== "directed" && dist[v] < Infinity && dist[v] + w < dist[u] - EPS) { dist[u] = dist[v] + w; prev[u] = v; changed = true; }
      }
      if (!changed) break;
    }
    if (dist[sink] === Infinity) return { status: "unreachable" };
    const path = [];
    let cur = sink;
    while (cur !== -1 && path.length <= nodeCount) { path.unshift(cur); cur = prev[cur]; }
    return { status: "ok", cost: dist[sink], path };
  }

  function maxFlow(nodeCount, edges, source, sink) {
    if (!nodeCount || !edges.length) return { status: "invalid" };
    const cap = [];
    for (let i = 0; i < nodeCount; i++) cap.push(new Array(nodeCount).fill(0));
    for (const [u, v, w] of edges) cap[u][v] += w;
    let flow = 0;
    for (let guard = 0; guard < 500; guard++) {
      const prev = new Array(nodeCount).fill(-1);
      const queue = [source]; prev[source] = source;
      while (queue.length) {
        const u = queue.shift();
        for (let v = 0; v < nodeCount; v++) {
          if (prev[v] === -1 && cap[u][v] > EPS) { prev[v] = u; queue.push(v); }
        }
      }
      if (prev[sink] === -1) break;
      let bottleneck = Infinity;
      for (let v = sink; v !== source; v = prev[v]) bottleneck = Math.min(bottleneck, cap[prev[v]][v]);
      for (let v = sink; v !== source; v = prev[v]) { cap[prev[v]][v] -= bottleneck; cap[v][prev[v]] += bottleneck; }
      flow += bottleneck;
    }
    const reach = new Array(nodeCount).fill(false);
    const stack = [source]; reach[source] = true;
    while (stack.length) {
      const u = stack.pop();
      for (let v = 0; v < nodeCount; v++) if (!reach[v] && cap[u][v] > EPS) { reach[v] = true; stack.push(v); }
    }
    const cut = [];
    for (let u = 0; u < nodeCount; u++) if (reach[u]) for (let v = 0; v < nodeCount; v++) if (!reach[v] && edges.some((e) => e[0] === u && e[1] === v)) cut.push([u, v]);
    return { status: "ok", flow, reach, minCut: cut };
  }

  return { simplex, hungarian, transport, eoq, cpm, forecast, queue, normInv, knapsack, zeroSum, decision, simulate, shortestPath, maxFlow };
})();
if (typeof module !== "undefined") module.exports = OR;
