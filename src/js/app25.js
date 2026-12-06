/* ==========================================================================
   NEXORA nonlinear programming screen (module 6.4, own bundle assets/app.nlp.js).
   Three real models solved on the device by the solver in nlpx.js: the price that
   maximises revenue against a linear demand curve with a capacity ceiling, a budget
   spent across items with diminishing returns, and the least risky portfolio for a
   set of assets. Every result reports what the solver achieved - objective, worst
   constraint violation, gradient norm, iterations - so a model that does not
   converge says so. Large-scale models need a numerical library or a service.
   ========================================================================== */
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
  custL: ["موديل بتاعك", "Your own model"],
  custSub: ["اكتب دالة الهدف بمتغيرات x1 لحد x8، والعمليات + - * / ^ والأقواس، ودوال sqrt وexp وlog وabs وmin وmax. المحرك بيقلل الدالة، فلو عايز تعظّمها حط سالب قدامها. وفيه سقف اختياري لمجموع المتغيرات.", "Write the objective with the variables x1 to x8, using + - * / ^ and parentheses, and sqrt, exp, log, abs, min and max. The engine minimises it, so put a minus in front to maximise. An optional ceiling on the sum of the variables is applied when you set one."],
  exprL: ["دالة الهدف", "Objective"], nL: ["عدد المتغيرات", "Variables"], loL: ["أقل قيمة", "Lowest"], hiL: ["أعلى قيمة", "Highest"],
  capSumL: ["سقف مجموع المتغيرات (اختياري)", "Ceiling on the sum (optional)"],
  badExpr: ["المعادلة مش مفهومة", "That expression could not be read"], noVarL: ["لازم متغير واحد على الأقل زي x1", "Use at least one variable such as x1"],
  custOut: ["قيمة الدالة", "Objective value"], xOut: ["قيم المتغيرات", "Variable values"],
  statusL: ["حالة المحرك", "Solver status"], st_converged: ["وصل للحل", "Converged"], st_max: ["وقف عند حد التكرارات", "Stopped at the iteration limit"], st_stalled: ["وقف قبل الحل", "Stalled before the solution"], st_nf: ["أرقام غير منتهية", "Not finite"],
  iterL: ["تكرارات", "Iterations"], violL: ["أقصى انحراف في المساقيد", "Worst constraint violation"], gradL: ["طول التدرّج", "Gradient norm"],
  ceiling: ["الحد الحقيقي: المحرك محلي بيحل مسائل صغيرة بعدد متغيرات قليل (لحد ٦ متغيرات في الموديل بتاعك)، والتدرّج رقمي، والمساقيد اللي بيدعمها صندوق قيم وسقف على المجموع. المسائل الكبيرة أو اللي محتاجة دقة أعلى أو مساقيد عامة محتاجة مكتبة عددية أو خدمة على سيرفر، وده مش مبني هنا.", "The real ceiling: the engine is local and solves small problems with few variables (up to 6 in your own model), with a numerical gradient, and the constraints it takes are a box and a ceiling on the sum. Large problems, higher precision or general constraints need a numerical library or a service on a server, and that is not built here."]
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
    '<span class="small muted">' + esc(nl("gradL")) + ": " + nlNum(r.gradNorm, 2) + "</span></div>";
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

  const C = UI.nlCust || null;
  const cin = (id, label, val, w) => '<label class="small">' + esc(label) + '<input class="input" id="' + id + '" value="' + esc(val) + '" inputmode="decimal" style="max-width:' + (w || 130) + 'px"></label>';
  const customCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(nl("custL")) + '</b><p class="small muted" style="margin:6px 0 10px">' + esc(nl("custSub")) + "</p>" +
    '<div class="row" style="gap:10px;flex-wrap:wrap;align-items:end">' + cin("nlExpr", nl("exprL"), (UI.nlExpr !== undefined ? UI.nlExpr : "x1^2+x2^2-4*x1-6*x2"), 260) +
    cin("nlN", nl("nL"), (UI.nlN !== undefined ? UI.nlN : 2), 80) + cin("nlLo", nl("loL"), (UI.nlLo !== undefined ? UI.nlLo : 0), 90) +
    cin("nlHi", nl("hiL"), (UI.nlHi !== undefined ? UI.nlHi : 10), 90) + cin("nlCapC", nl("capSumL"), (UI.nlCapC !== undefined ? UI.nlCapC : ""), 150) +
    '<button class="btn btn-ghost" data-act="nl-custom">' + icon("sigma", 14) + esc(nl("solveL")) + "</button></div>" +
    (C ? (C.ok ? '<div class="row" style="gap:22px;flex-wrap:wrap;margin-top:12px">' +
      '<div><div class="small muted">' + esc(nl("xOut")) + '</div><div class="num" style="font-size:15px">' + esc(C.x.map((v) => nlNum(v, 3)).join(" · ")) + "</div></div>" +
      '<div><div class="small muted">' + esc(nl("custOut")) + '</div><div class="num" style="font-size:15px">' + esc(nlNum(C.f, 4)) + "</div></div></div>" + nlLine(C) :
      '<div class="note" style="margin-top:10px">' + icon("info", 15) + "<span>" + esc(nl(C.error === "novar" ? "noVarL" : "badExpr") + ": " + C.error) + "</span></div>") : "") + "</section>";

  return head + priceCard + prodCard + portCard + customCard + '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(nl("ceiling")) + "</span></div>";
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

/* the user's own model: read the fields, solve, show what the solver achieved */
document.addEventListener("click", function (e) {
  const btn = e.target && e.target.closest ? e.target.closest("[data-act='nl-custom']") : null;
  if (!btn) return;
  e.preventDefault();
  const val = (id) => { const el = document.getElementById(id); return el ? el.value : ""; };
  const num2 = (id, d) => { const n = Number(val(id)); return isFinite(n) && val(id) !== "" ? n : d; };
  UI.nlExpr = val("nlExpr"); UI.nlN = num2("nlN", 2); UI.nlLo = num2("nlLo", 0); UI.nlHi = num2("nlHi", 10); UI.nlCapC = val("nlCapC");
  UI.nlCust = NLPX.solveCustom({ expr: UI.nlExpr, n: UI.nlN, lo: UI.nlLo, hi: UI.nlHi, cap: val("nlCapC") === "" ? NaN : num2("nlCapC", 0) });
  renderPage();
});
