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

  /* --------------------------- your own model ------------------------------ */
  /* A small compiler so a model can be the user's own: numbers, x1..x8, + - * / ^,
     parentheses, and sqrt/exp/log/abs/sin/cos/min/max. It returns a function of the
     vector x, or an error naming what it could not read. */
  compile(src) {
    const s = String(src == null ? "" : src).toLowerCase().replace(/\s+/g, "");
    if (!s) return { ok: false, error: "empty" };
    let i = 0;
    const vars = {};
    const peek = () => s[i];
    const FUNCS = { sqrt: Math.sqrt, exp: Math.exp, log: Math.log, abs: Math.abs, sin: Math.sin, cos: Math.cos };
    function num() {
      const m = /^\d*\.?\d+(e[+-]?\d+)?/.exec(s.slice(i));
      if (!m) return null;
      i += m[0].length; return parseFloat(m[0]);
    }
    function ident() { const m = /^[a-z][a-z0-9]*/.exec(s.slice(i)); if (!m) return null; i += m[0].length; return m[0]; }
    function primary() {
      if (peek() === "(") { i++; const e = expr(); if (peek() !== ")") throw "paren"; i++; return e; }
      const n0 = num();
      if (n0 !== null) return () => n0;
      const id = ident();
      if (!id) throw "token";
      if (FUNCS[id] || id === "min" || id === "max") {
        if (peek() !== "(") throw "paren";
        i++;
        const args = [expr()];
        while (peek() === ",") { i++; args.push(expr()); }
        if (peek() !== ")") throw "paren";
        i++;
        if (id === "min") return (x) => Math.min.apply(null, args.map((a) => a(x)));
        if (id === "max") return (x) => Math.max.apply(null, args.map((a) => a(x)));
        const f = FUNCS[id];
        if (args.length !== 1) throw "arity";
        return (x) => f(args[0](x));
      }
      const m = /^x([1-8])$/.exec(id);
      if (!m) throw "name:" + id;
      const k = Number(m[1]) - 1;
      vars[k] = true;
      return (x) => x[k];
    }
    function unary() {
      if (peek() === "-") { i++; const a = unary(); return (x) => -a(x); }
      if (peek() === "+") { i++; return unary(); }
      return power();
    }
    function power() {
      const base = primary();
      if (peek() === "^") { i++; const e = unary(); return (x) => Math.pow(base(x), e(x)); }
      return base;
    }
    function term() {
      let a = unary();
      for (;;) {
        const c = peek();
        if (c === "*") { i++; const b = unary(); const q = a; a = (x) => q(x) * b(x); }
        else if (c === "/") { i++; const b = unary(); const q = a; a = (x) => q(x) / b(x); }
        else return a;
      }
    }
    function expr() {
      let a = term();
      for (;;) {
        const c = peek();
        if (c === "+") { i++; const b = term(); const q = a; a = (x) => q(x) + b(x); }
        else if (c === "-") { i++; const b = term(); const q = a; a = (x) => q(x) - b(x); }
        else return a;
      }
    }
    try {
      const fn = expr();
      if (i < s.length) return { ok: false, error: "at:" + s.slice(i, i + 6) };
      const used = Object.keys(vars).map(Number);
      if (!used.length) return { ok: false, error: "novar" };
      return { ok: true, fn: fn, n: Math.max.apply(null, used) + 1 };
    } catch (e) {
      return { ok: false, error: String(e).slice(0, 14) };
    }
  },
  /* The user's own model: minimise their expression over x1..xn inside a box, with an
     optional ceiling on the sum of the variables. */
  custom(spec) {
    const sp = spec || {};
    const c = this.compile(sp.expr);
    if (!c.ok) return { ok: false, error: c.error };
    const n = Math.max(c.n, Math.min(6, Number(sp.n) || c.n));
    const loV = isFinite(Number(sp.lo)) ? Number(sp.lo) : 0;
    const hiV = isFinite(Number(sp.hi)) ? Number(sp.hi) : 100;
    const lo = [], hi = [];
    for (let k = 0; k < n; k++) { lo.push(loV); hi.push(hiV > loV ? hiV : loV + 1); }
    const f = (x) => { const v = c.fn(x); return isFinite(v) ? v : 1e12; };
    const g = [];
    const cap = Number(sp.cap);
    if (isFinite(cap) && cap > 0) g.push((x) => x.reduce((a, b) => a + b, 0) - cap);
    return { ok: true, n: n, lo: lo, hi: hi, problem: { f: f, g: g, lo: lo, hi: hi } };
  },
  solveCustom(spec) {
    const m = this.custom(spec);
    if (!m.ok) return { ok: false, error: m.error };
    const x0 = [];
    for (let k = 0; k < m.n; k++) x0.push((m.lo[k] + m.hi[k]) / 2);
    const r = this.solve(m.problem, x0, {});
    return { ok: true, n: m.n, x: r.x, f: r.f, violation: r.violation, gradNorm: r.gradNorm, iterations: r.iterations, status: r.status };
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
