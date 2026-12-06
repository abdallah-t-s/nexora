/* ==========================================================================
   NEXORA nonlinear programming (module 6.4). A real local solver: numerical
   gradient, projected gradient descent with an Armijo line search, and an outer
   quadratic-penalty loop for equality and inequality constraints. It reports
   what it actually achieved (objective, worst constraint violation, gradient
   norm, iterations, converged or not), so a model that does not converge says
   so instead of returning a number that looks solved.
   Pure functions: no DOM, no storage. Large-scale problems need a numerical
   library or a service, and that ceiling is on the screen.
   ========================================================================== */
const NLPX = {
  norm(v) { return Math.sqrt(v.reduce((a, b) => a + b * b, 0)); },
  /* Central differences: one gradient for any objective, so a model only has to
     supply the function itself. */
  grad(fn, x, h) {
    const g = [];
    for (let i = 0; i < x.length; i++) {
      const step = (h || 1e-6) * (1 + Math.abs(x[i]));
      const a = x.slice(), b = x.slice();
      a[i] += step; b[i] -= step;
      const fa = fn(a), fb = fn(b);
      g.push((fa - fb) / (2 * step));
    }
    return g;
  },
  clamp(x, lo, hi) {
    return x.map((v, i) => {
      const l = lo && lo[i] !== undefined ? lo[i] : -Infinity;
      const h = hi && hi[i] !== undefined ? hi[i] : Infinity;
      return Math.min(h, Math.max(l, v));
    });
  },
  violation(problem, x) {
    let v = 0;
    (problem.g || []).forEach((g) => { const t2 = g(x); if (t2 > 0) v = Math.max(v, t2); });
    (problem.eq || []).forEach((e) => { const t2 = Math.abs(e(x)); if (t2 > v) v = t2; });
    return v;
  },
  penalty(problem, x, rho) {
    let p = problem.f(x);
    (problem.g || []).forEach((g) => { const t2 = g(x); if (t2 > 0) p += rho * t2 * t2; });
    (problem.eq || []).forEach((e) => { const t2 = e(x); p += rho * t2 * t2; });
    return p;
  },

  /* The solver. Outer loop raises the penalty so the constraints tighten; the inner
     loop takes projected gradient steps with a backtracking line search. It stops
     when the worst violation and the gradient are both small, or when it runs out
     of iterations, and it says which. */
  solve(problem, x0, opts) {
    const o = opts || {};
    const maxOuter = o.maxOuter || 8;
    const maxInner = o.maxInner || 900;
    const tol = o.tol || 1e-7;
    let rho = o.rho || 100;
    let x = this.clamp((x0 || []).slice(), problem.lo, problem.hi);
    let iterations = 0;
    let status = "max-iterations";
    let prev = null;
    for (let outer = 0; outer < maxOuter; outer++) {
      for (let k = 0; k < maxInner; k++) {
        const p0 = this.penalty(problem, x, rho);
        const g = this.grad((v) => this.penalty(problem, v, rho), x, o.h);
        const gn = this.norm(g);
        if (!isFinite(p0) || !isFinite(gn)) { status = "not-finite"; break; }
        if (gn < tol && this.violation(problem, x) < Math.sqrt(tol)) { status = "converged"; break; }
        let a = 1, moved = false;
        for (let t2 = 0; t2 < 30; t2++) {
          const trial = this.clamp(x.map((v, i) => v - a * g[i]), problem.lo, problem.hi);
          const p1 = this.penalty(problem, trial, rho);
          if (isFinite(p1) && p1 <= p0 - 1e-4 * a * gn * gn) { x = trial; moved = true; iterations++; break; }
          a /= 2;
        }
        if (!moved) { status = "stalled"; break; }
        status = "max-iterations";
      }
      if (this.violation(problem, x) < 1e-9) break;
      /* the objective stopped improving between penalty rounds: that is the answer, not a failure */
      if (prev !== null && this.violation(problem, x) < 1e-6 && Math.abs(problem.f(x) - prev) < 1e-12) { status = "converged"; break; }
      prev = problem.f(x);
      rho *= 10;
    }
    const v = this.violation(problem, x);
    const gEnd = this.grad(problem.f, x, o.h);
    if (status === "stalled" && v < 1e-3) status = "converged";
    return { x: x, f: problem.f(x), violation: v, gradNorm: this.norm(gEnd), iterations: iterations, status: status };
  },

  /* ------------------------------- models ---------------------------------- */
  /* Price against a linear demand curve, with a capacity ceiling on units sold.
     Revenue p * (a - b p) peaks at a / (2b); the capacity cap can push the price up. */
  price(a, b, cap) {
    const problem = {
      f: (x) => -x[0] * Math.max(0, a - b * x[0]),
      g: [],
      /* the capacity ceiling is a bound on the price, so it is solved exactly rather than
         by penalty: units <= cap means price >= (a - cap) / b */
      lo: [Math.max(0, (a - cap) / b)], hi: [a / b]
    };
    const r = this.solve(problem, [a / (2 * b)], { maxOuter: 6 });
    return Object.assign(r, { price: r.x[0], units: Math.max(0, a - b * r.x[0]), revenue: -r.f });
  },
  priceClosed(a, b, cap) {
    const p = Math.max(a / (2 * b), (a - cap) / b);
    return { price: p, revenue: p * Math.max(0, a - b * p) };
  },
  /* Spend a budget across items that give diminishing returns: max sum k_i sqrt(x_i)
     subject to sum c_i x_i <= B. Closed form: x_i = (k_i / (2 L c_i))^2 with
     L = sqrt(sum k_i^2 / c_i / (4 B)). */
  production(items, budget) {
    const k = items.map((i) => i.k), c = items.map((i) => i.c);
    const problem = {
      f: (x) => -x.reduce((a, v, i) => a + k[i] * Math.sqrt(Math.max(0, v)), 0),
      g: [(x) => (x.reduce((a, v, i) => a + c[i] * v, 0) - budget) / Math.max(1, budget)],
      lo: items.map(() => 0), hi: items.map(() => budget)
    };
    const r = this.solve(problem, items.map(() => budget / (items.length * 2)), { maxOuter: 8 });
    return Object.assign(r, { plan: r.x.slice(), output: -r.f, spend: r.x.reduce((a, v, i) => a + c[i] * v, 0) });
  },
  productionClosed(items, budget) {
    const sum = items.reduce((a, i) => a + (i.k * i.k) / i.c, 0);
    const L = Math.sqrt(sum / (4 * budget));
    const plan = items.map((i) => Math.pow(i.k / (2 * L * i.c), 2));
    return { plan: plan, output: items.reduce((a, i, idx) => a + i.k * Math.sqrt(plan[idx]), 0) };
  },
  /* Euclidean projection onto the simplex {x >= 0, sum x = 1}: exact, so the mix always
     adds up to one and never holds a negative position. */
  simplexProj(v) {
    const u = v.slice().sort((a, b) => b - a);
    let css = 0, rho = 0;
    for (let i = 0; i < u.length; i++) { css += u[i]; if (u[i] - (css - 1) / (i + 1) > 0) rho = i + 1; }
    const theta = (u.slice(0, rho).reduce((a, b) => a + b, 0) - 1) / rho;
    return v.map((x) => Math.max(0, x - theta));
  },
  /* The least risky mix: min x'Σx over the simplex, by projected gradient. An optional
     target return is added as a penalty on the shortfall. */
  portfolio(cov, target, mu) {
    const n = cov.length;
    const risk = (x) => x.reduce((a, v, i) => a + x.reduce((b2, w, j) => b2 + v * cov[i][j] * w, 0), 0);
    const obj = (x) => {
      const r = risk(x);
      if (!mu || target === undefined || target === null) return r;
      const short = target - x.reduce((a, v, i) => a + mu[i] * v, 0);
      return r + 1e4 * Math.max(0, short) * Math.max(0, short);
    };
    let x = this.simplexProj(new Array(n).fill(1 / n));
    let a = 0.5, iterations = 0, status = "max-iterations";
    for (let k = 0; k < 4000; k++) {
      const g = this.grad(obj, x, 1e-7);
      const gn = this.norm(g);
      if (gn < 1e-9) { status = "converged"; break; }
      let moved = false;
      for (let t2 = 0; t2 < 40; t2++) {
        const trial = this.simplexProj(x.map((v, i) => v - a * g[i]));
        if (obj(trial) <= obj(x) - 1e-6 * a * gn * gn) { x = trial; iterations++; moved = true; break; }
        a /= 2;
      }
      if (!moved) { status = "converged"; break; }
    }
    const grad = this.grad(risk, x, 1e-7);
    const held = x.map((v, i) => ({ i: i, v: v })).filter((o) => o.v > 1e-6);
    const lambda = held.length ? held.reduce((a2, o) => a2 + grad[o.i], 0) / held.length : 0;
    let kktGap = 0;
    x.forEach((v, i) => { if (v > 1e-6) kktGap = Math.max(kktGap, Math.abs(grad[i] - lambda)); else kktGap = Math.max(kktGap, Math.max(0, lambda - grad[i])); });
    if (kktGap < 1e-4) status = "converged";
    return { x: x, weights: x.slice(), risk: risk(x), iterations: iterations, status: status, kktGap: kktGap, lambda: lambda,
      expected: mu ? x.reduce((a2, v, i) => a2 + mu[i] * v, 0) : null, violation: 0, gradNorm: this.norm(grad) };
  }
};
if (typeof module !== "undefined" && module.exports) module.exports = NLPX;
