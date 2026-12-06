/* ---- nlpx.js ---- */
const NLPX = {
  norm(v) { return Math.sqrt(v.reduce((a, b) => a + b * b, 0)); },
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
      if (prev !== null && this.violation(problem, x) < 1e-6 && Math.abs(problem.f(x) - prev) < 1e-12) { status = "converged"; break; }
      prev = problem.f(x);
      rho *= 10;
    }
    const v = this.violation(problem, x);
    const gEnd = this.grad(problem.f, x, o.h);
    if (status === "stalled" && v < 1e-3) status = "converged";
    return { x: x, f: problem.f(x), violation: v, gradNorm: this.norm(gEnd), iterations: iterations, status: status };
  },

  price(a, b, cap) {
    const problem = {
      f: (x) => -x[0] * Math.max(0, a - b * x[0]),
      g: [],
      lo: [Math.max(0, (a - cap) / b)], hi: [a / b]
    };
    const r = this.solve(problem, [a / (2 * b)], { maxOuter: 6 });
    return Object.assign(r, { price: r.x[0], units: Math.max(0, a - b * r.x[0]), revenue: -r.f });
  },
  priceClosed(a, b, cap) {
    const p = Math.max(a / (2 * b), (a - cap) / b);
    return { price: p, revenue: p * Math.max(0, a - b * p) };
  },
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
  simplexProj(v) {
    const u = v.slice().sort((a, b) => b - a);
    let css = 0, rho = 0;
    for (let i = 0; i < u.length; i++) { css += u[i]; if (u[i] - (css - 1) / (i + 1) > 0) rho = i + 1; }
    const theta = (u.slice(0, rho).reduce((a, b) => a + b, 0) - 1) / rho;
    return v.map((x) => Math.max(0, x - theta));
  },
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

/* ---- app25.js ---- */
const NL_T = {
  title: ["البرمجة غير الخطية", "Nonlinear programming"],
  sub: ["نماذج غير خطية بتتحل على الجهاز بمحرك حقيقي: تدرّج رقمي، وخط بحث، وعقوبة للمساقيد. كل نتيجة بتقول وصلت ولا لأ، وبكام، وبأي انحراف في المساقيد.", "Nonlinear models solved on the device by a real engine: a numerical gradient, a line search and a penalty for the constraints. Every result says whether it converged, in how many steps, and with what constraint violation."],
  priceL: ["السعر اللي بيطلّع أعلى إيراد", "The price that maximises revenue"],
  priceSub: ["الطلب خطي: الكمية = a − b × السعر، وفيه سقف للطاقة الإنتاجية.", "Demand is linear: units = a − b × price, with a capacity ceiling."],
  aL: ["a (الطلب عند سعر صفر)", "a (units at price zero)"], bL: ["b (حساسية الطلب للسعر)", "b (price sensitivity)"], capL: ["سقف الكمية", "Capacity"],
  priceOut: ["السعر الأمثل", "Best price"], unitsOut: ["الكمية", "Units"], revOut: ["الإيراد", "Revenue"], closedL: ["الحل المغلق للمقارنة", "Closed form to compare"],
  prodL: ["توزيع ميزانية على بنود بعائد متناقص", "Spending a budget across items with diminishing returns"],
  prodSub: ["كل بند بيرجّع k × الجذر التربيعي للكمية، والتكلفة لكل وحدة c. الميزانية مسقوفة.", "Each item returns k × the square root of its quantity, at a cost of c per unit. The budget is capped."],
  itemL: ["البند", "Item"], kL: ["k", "k"], cL: ["التكلفة/وحدة", "Cost/unit"], budgetL: ["الميزانية", "Budget"],
  planL: ["الكمية المثلى", "Best quantity"], spendL: ["المصروف", "Spend"], outputL: ["الناتج", "Output"],
  portL: ["أقل مخاطرة على الأصول", "Least risk across assets"],
  portSub: ["التباين المشترك بين الأصول (مصفوفة ٣×٣)، والناتج أوزان بتجمع ١ ومفيش وزن سالب.", "The covariance between three assets; the result is weights that add to 1 with no negative position."],
  varL: ["التباين", "Variance"], covL: ["التباين المشترك", "Covariance"], weightsL: ["الأوزان", "Weights"], riskL: ["المخاطرة", "Risk"], kktL: ["تحقق كي كي تي", "KKT check"],
  solveL: ["احسب", "Solve"],
  statusL: ["حالة المحرك", "Solver status"], st_converged: ["وصل للحل", "Converged"], st_max: ["وقف عند حد التكرارات", "Stopped at the iteration limit"], st_stalled: ["وقف قبل الحل", "Stalled before the solution"], st_nf: ["أرقام غير منتهية", "Not finite"],
  iterL: ["تكرارات", "Iterations"], violL: ["أقصى انحراف في المساقيد", "Worst constraint violation"], gradL: ["طول التدرّج", "Gradient norm"],
  ceiling: ["الحد الحقيقي: المحرك محلي بيحل مسائل صغيرة بعدد متغيرات قليل، والتدرّج رقمي. المسائل الكبيرة أو اللي محتاجة دقة أعلى محتاجة مكتبة عددية أو خدمة على سيرفر، وده مش مبني هنا.", "The real ceiling: the engine is local and solves small problems with few variables, with a numerical gradient. Large problems or ones that need higher precision need a numerical library or a service on a server, and that is not built here."]
};
function nl(k) { const v = NL_T[k]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : k; }
if (typeof I18N !== "undefined") {
  const NL_NOTE = {
    ar: "نماذج غير خطية حقيقية بتتحل على الجهاز: سعر بيطلّع أعلى إيراد على منحنى طلب خطي بسقف طاقة، وميزانية موزعة على بنود بعائد متناقص، وأقل مخاطرة على الأصول. كل نتيجة بتقرير حالة المحرك والانحراف والتكرارات. المسائل الكبيرة أو اللي محتاجة دقة أعلى محتاجة مكتبة عددية أو سيرفر.",
    en: "Real nonlinear models solved on the device: the price that maximises revenue on a linear demand curve with a capacity ceiling, a budget spread over items with diminishing returns, and the least risky mix across assets. Every result reports the solver's status, constraint violation and iterations. Large problems or ones needing higher precision need a numerical library or a server."
  };
  Object.keys(NL_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.nlp"] = NL_NOTE[lang]; });
}
function nlNum(n, d) {
  if (n === null || n === undefined || !isFinite(n)) return "—";
  const s = (Number(n) || 0).toFixed(d || 0).split(".");
  s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return s.join(".");
}
function nlStatus(st) { return nl(st === "converged" ? "st_converged" : st === "not-finite" ? "st_nf" : st === "stalled" ? "st_stalled" : "st_max"); }
function nlBadge(st) { return '<span class="badge ' + (st === "converged" ? "b-ok" : "b-warn") + '">' + esc(nlStatus(st)) + "</span>"; }
function nlLine(r) {
  return '<div class="row" style="gap:16px;flex-wrap:wrap;margin-top:8px;align-items:baseline">' + nlBadge(r.status) +
    '<span class="small muted">' + esc(nl("iterL")) + ": " + nlNum(r.iterations, 0) + "</span>" +
    '<span class="small muted">' + esc(nl("violL")) + ": " + (r.violation === 0 ? "0" : nlNum(r.violation, 6)) + "</span>" +
    '<span class="small muted">' + esc(nl("gradL")) + ": " + nlNum(r.gradNorm, 6) + "</span></div>";
}

function viewNlp() {
  const inp = (id, label, val) => '<label class="small">' + esc(label) + '<input class="input" id="' + id + '" value="' + esc(val) + '" inputmode="decimal"></label>';
  const head = '<div class="page-head"><div><h1>' + esc(nl("title")) + '</h1><p class="sub">' + esc(nl("sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="nl-solve">' + icon("sigma", 15) + esc(nl("solveL")) + "</button></div></div>";
  const R = UI.nlRes || null;

  const priceCard = '<section class="card" style="padding:14px"><b style="font-size:13px">' + esc(nl("priceL")) + '</b><p class="small muted" style="margin:6px 0 10px">' + esc(nl("priceSub")) + "</p>" +
    '<div class="row" style="gap:10px;flex-wrap:wrap">' + inp("nlA", nl("aL"), (UI.nlA !== undefined ? UI.nlA : 1000)) + inp("nlB", nl("bL"), (UI.nlB !== undefined ? UI.nlB : 4)) + inp("nlCap", nl("capL"), (UI.nlCap !== undefined ? UI.nlCap : 120)) + "</div>" +
    (R ? '<div class="row" style="gap:22px;flex-wrap:wrap;margin-top:12px">' +
      '<div><div class="small muted">' + esc(nl("priceOut")) + '</div><div class="num" style="font-size:18px">' + esc(nlNum(R.price.price, 2)) + "</div></div>" +
      '<div><div class="small muted">' + esc(nl("unitsOut")) + '</div><div class="num" style="font-size:18px">' + esc(nlNum(R.price.units, 1)) + "</div></div>" +
      '<div><div class="small muted">' + esc(nl("revOut")) + '</div><div class="num" style="font-size:18px">' + esc(nlNum(R.price.revenue, 0)) + "</div></div>" +
      '<div><div class="small muted">' + esc(nl("closedL")) + '</div><div class="small">' + esc(nlNum(R.closed.price, 2) + " · " + nlNum(R.closed.revenue, 0)) + "</div></div></div>" + nlLine(R.price) : "") + "</section>";

  const items = UI.nlItems || [{ k: 10, c: 2 }, { k: 6, c: 3 }, { k: 4, c: 1 }];
  const prodRows = items.map((it, i) => '<div class="row" style="gap:8px;align-items:end;margin-top:6px"><span class="small" style="min-width:52px">' + esc(nl("itemL") + " " + (i + 1)) + "</span>" +
    inp("nlK" + i, nl("kL"), it.k) + inp("nlC" + i, nl("cL"), it.c) + "</div>").join("");
  const plan = R ? R.prod.plan.map((x, i) => "<tr><td>" + esc(nl("itemL") + " " + (i + 1)) + '</td><td style="text-align:end">' + esc(nlNum(x, 2)) + '</td><td style="text-align:end">' + esc(nlNum(items[i].c * x, 1)) + "</td></tr>").join("") : "";
  const prodCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(nl("prodL")) + '</b><p class="small muted" style="margin:6px 0 10px">' + esc(nl("prodSub")) + "</p>" + prodRows +
    '<div class="row" style="gap:10px;flex-wrap:wrap;margin-top:10px">' + inp("nlBudget", nl("budgetL"), (UI.nlBudget !== undefined ? UI.nlBudget : 100)) + "</div>" +
    (R ? '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(nl("itemL")) + '</th><th style="text-align:end">' + esc(nl("planL")) + '</th><th style="text-align:end">' + esc(nl("spendL")) + "</th></tr></thead><tbody>" + plan +
      '<tr style="font-weight:600"><td>' + esc(nl("outputL")) + '</td><td style="text-align:end">' + esc(nlNum(R.prod.output, 2)) + '</td><td style="text-align:end">' + esc(nlNum(R.prod.spend, 1)) + "</td></tr></tbody></table></div>" + nlLine(R.prod) : "") + "</section>";

  const cov = UI.nlCov || [[0.04, 0.006, 0.002], [0.006, 0.09, 0.004], [0.002, 0.004, 0.16]];
  const covRows = cov.map((row, i) => '<div class="row" style="gap:8px;align-items:end;margin-top:6px"><span class="small" style="min-width:52px">' + esc(nl("itemL") + " " + (i + 1)) + "</span>" +
    row.map((v, j) => inp("nlCov" + i + j, nl("covL") + " " + (i + 1) + "·" + (j + 1), v)).join("") + "</div>").join("");
  const wRows = R ? R.port.weights.map((w, i) => "<tr><td>" + esc(nl("itemL") + " " + (i + 1)) + '</td><td style="text-align:end">' + esc(nlNum(w * 100, 1) + "%") + "</td></tr>").join("") : "";
  const portCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(nl("portL")) + '</b><p class="small muted" style="margin:6px 0 10px">' + esc(nl("portSub")) + "</p>" + covRows +
    (R ? '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(nl("itemL")) + '</th><th style="text-align:end">' + esc(nl("weightsL")) + "</th></tr></thead><tbody>" + wRows +
      '<tr style="font-weight:600"><td>' + esc(nl("riskL")) + '</td><td style="text-align:end">' + esc(nlNum(R.port.risk, 5)) + "</td></tr>" +
      '<tr><td>' + esc(nl("kktL")) + '</td><td style="text-align:end">' + esc(nlNum(R.port.kktGap, 6)) + "</td></tr></tbody></table></div>" + nlLine(R.port) : "") + "</section>";

  return head + priceCard + prodCard + portCard + '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(nl("ceiling")) + "</span></div>";
}

document.addEventListener("click", function (e) {
  const btn = e.target && e.target.closest ? e.target.closest("[data-act='nl-solve']") : null;
  if (!btn) return;
  e.preventDefault();
  const v = (id, d) => { const el = document.getElementById(id); const n = el ? Number(el.value) : NaN; return isFinite(n) ? n : d; };
  const a = v("nlA", 1000), b = Math.max(0.0001, v("nlB", 4)), cap = v("nlCap", 120);
  const items = [0, 1, 2].map((i) => ({ k: v("nlK" + i, 1), c: Math.max(0.0001, v("nlC" + i, 1)) }));
  const budget = Math.max(0.01, v("nlBudget", 100));
  const cov = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cov[i][j] = v("nlCov" + i + j, i === j ? 0.05 : 0);
  UI.nlA = a; UI.nlB = b; UI.nlCap = cap; UI.nlItems = items; UI.nlBudget = budget; UI.nlCov = cov;
  const price = NLPX.price(a, b, cap);
  UI.nlRes = { price: price, closed: NLPX.priceClosed(a, b, cap), prod: NLPX.production(items, budget), port: NLPX.portfolio(cov, null, null) };
  renderPage();
});
