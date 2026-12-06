/* ============ NEXORA app part 3: Operations Research centre ============ */
const OR_TABS = ["lp", "transport", "assign", "eoq", "cpm", "forecast", "queue", "knapsack", "game", "decision", "sim", "network"];

function orDefaults(tab) {
  if (tab === "lp") return { profit: [7000, 2600, 1200], usage: [[6, 3, 1], [2, 2, 1], [4, 1, 2]], avail: [480, 200, 320] };
  if (tab === "transport") return { supply: [140, 180, 120], demand: [120, 160, 140], cost: [[9, 12, 7], [8, 6, 11], [13, 10, 5]] };
  if (tab === "assign") return { score: [[92, 78, 65, 70], [70, 95, 80, 62], [58, 66, 90, 75], [80, 72, 68, 88]] };
  if (tab === "eoq") return { demand: 4800, orderCost: 260, holdCost: 12, lead: 4, dev: 6.5, service: 95 };
  if (tab === "cpm") return { dur: [5, 7, 12, 10, 6, 2, 4] };
  if (tab === "queue") return { lambda: 18, mu: 24 };
  if (tab === "forecast") return { periods: 3 };
  if (tab === "knapsack") return { weights: "2, 3, 4, 5", values: "3, 4, 5, 6", capacity: 5 };
  if (tab === "game") return { rows: ["3, -1", "-2, 4"] };
  if (tab === "decision") return { rows: ["100, 60, 40", "80, 90, 20"], probs: "0.5, 0.3, 0.2" };
  if (tab === "sim") return { base: 250000, sd: 60000, trials: 5000, seed: 7 };
  if (tab === "network") return { edges: "0-1:4, 0-2:1, 2-1:2, 1-3:1, 2-3:5, 3-4:3", nodes: 5, source: 0, sink: 4 };
  return {};
}
function orInputs(tab) {
  if (!OR_STATE[tab]) OR_STATE[tab] = { inputs: orDefaults(tab), result: null };
  return OR_STATE[tab].inputs;
}
const OR_PRODUCTS = () => [L("لابتوب أعمال", "Business laptop"), L("شاشة 27", "27\" monitor"), L("ماوس لاسلكي", "Wireless mouse")];
const OR_RESOURCES = () => [L("ساعات تجميع", "Assembly hours"), L("ساعات اختبار", "Testing hours"), L("مكونات", "Components")];
const OR_ACTIVITIES = () => [
  { id: "A", name: L("تحليل المتطلبات", "Requirements"), pred: [] },
  { id: "B", name: L("التصميم", "Design"), pred: ["A"] },
  { id: "C", name: L("تطوير الواجهة", "Frontend build"), pred: ["B"] },
  { id: "D", name: L("تطوير الخدمات", "Backend build"), pred: ["B"] },
  { id: "E", name: L("التكامل والاختبار", "Integration & QA"), pred: ["C", "D"] },
  { id: "F", name: L("الإطلاق", "Launch"), pred: ["E"] },
  { id: "G", name: L("تدريب الفريق", "Team training"), pred: ["B"] }
];

function resultBlock(title, body) { return '<div class="result-block"><h4>' + esc(title) + "</h4>" + body + "</div>"; }
function kv(k, v) { return '<div class="row-between small" style="padding:7px 0;border-bottom:1px solid var(--line)"><span class="muted">' + esc(k) + '</span><b class="num">' + v + "</b></div>"; }

/* ---------- LP ---------- */
function orLPView() {
  const inp = orInputs("lp"); const res = OR_STATE.lp.result;
  const products = OR_PRODUCTS(), resources = OR_RESOURCES();
  const form = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("or.lp.title")) + '</div><div class="card-sub">' + esc(t("or.lp.sub")) + "</div></div></div>" +
    '<div class="scroll-x"><table class="matrix"><thead><tr><th></th><th>' + esc(t("or.lp.available")) + "</th>" +
    products.map((p) => "<th>" + esc(p) + "</th>").join("") + "</tr></thead><tbody>" +
    resources.map((r, i) => '<tr><th style="text-align:start">' + esc(r) + '</th><td><input type="number" aria-label="' + esc(r) + '" data-or="avail" data-i="' + i + '" value="' + inp.avail[i] + '"></td>' +
      products.map((pn, j) => '<td><input type="number" step="any" aria-label="' + esc(r) + " / " + esc(pn) + '" data-or="usage" data-i="' + i + '" data-j="' + j + '" value="' + inp.usage[i][j] + '"></td>').join("") + "</tr>").join("") +
    '<tr><th style="text-align:start">' + esc(t("or.lp.profit")) + "</th><td></td>" +
    products.map((pn, j) => '<td><input type="number" aria-label="' + esc(pn) + '" data-or="profit" data-j="' + j + '" value="' + inp.profit[j] + '"></td>').join("") + "</tr>" +
    "</tbody></table></div>" +
    '<div class="note" style="margin-top:14px">' + icon("info", 15) + "<span>" + esc(L("كل الوحدات والأرقام قابلة للتعديل. النموذج: تعظيم الربح مع عدم تجاوز الموارد المتاحة.", "Every number is editable. Model: maximise profit subject to available resources.")) + "</span></div>" +
    '<div class="row" style="margin-top:14px"><button class="btn btn-primary" data-act="orsolve" data-tab="lp">' + icon("sigma", 15) + esc(t("common.solve")) + "</button>" +
    '<span class="small muted">' + esc(t("or.solved_in")) + "</span></div></div>";

  let out = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("common.result")) + '</div><div class="card-sub">' + esc(t("common.computed")) + "</div></div></div>";
  if (!res) out += emptyState(L("اضغط احسب لعرض الحل", "Press Solve to compute"), L("المحرك بيستخدم طريقة Simplex مع تحليل حساسية بإعادة الحل.", "The engine runs the simplex method with a re-solve sensitivity pass."), "sigma");
  else if (res.status !== "optimal") out += '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(res.status === "infeasible" ? t("common.error_input") : L("النموذج غير محدود: الأرباح بتزيد بلا حد.", "The model is unbounded.")) + "</span></div>";
  else {
    out += resultBlock(t("or.lp.result"), '<div class="big-num num">' + fmtMoney(res.z) + "</div>" +
      '<div class="or-mix">' + res.x.map((v, j) => '<span class="chip">' + esc(products[j]) + ": <b class=\"num\">" + NF1.format(v) + "</b></span>").join("") + "</div>") +
      resultBlock(t("or.lp.binding"), res.binding.length ? res.binding.map((b) =>
        '<div class="row-between small" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>' + esc(b.name) + '</span><span class="badge b-warn">' + esc(L("مُلزِم", "binding")) + " · " + esc(t("or.lp.slack")) + " " + NF1.format(b.slack) + "</span></div>").join("")
        : '<div class="small muted">' + esc(L("مفيش قيد مُلزِم", "No binding constraint")) + "</div>") +
      resultBlock(t("or.lp.sensitivity"), '<div class="small muted" style="margin-bottom:8px">' + esc(t("or.lp.sensitivity_note")) + "</div>" +
        res.shadow.map((s, i) => kv(resources[i] + " · " + t("or.lp.shadow"), '<span style="color:' + (s > 0.001 ? "#3ED9A4" : "inherit") + '">' + fmtMoney(s) + "</span>")).join("")) +
      '<div class="note">' + icon("info", 15) + "<span>" + esc(t("common.assumptions")) + ": " + esc(L("علاقات خطية، موارد قابلة للتجزئة، أسعار ثابتة، ولا توجد قيود دنيا على الإنتاج.", "Linear relations, divisible resources, fixed prices, no minimum production levels.")) + "</span></div>";
  }
  out += "</div>";
  return '<div class="or-grid">' + form + out + "</div>";
}

/* ---------- Transportation ---------- */
function orTransportView() {
  const inp = orInputs("transport"); const res = OR_STATE.transport.result;
  const S = [L("مستودع القاهرة", "Cairo warehouse"), L("مستودع الإسكندرية", "Alexandria warehouse"), L("مستودع الدلتا", "Delta warehouse")];
  const D = [L("عميل الشرق", "Al Sharq"), L("عميل النيل", "Nile"), L("عميل دلتا", "Delta")];
  const form = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("or.transport.title")) + '</div><div class="card-sub">' + esc(t("or.transport.sub")) + "</div></div></div>" +
    '<div class="scroll-x"><table class="matrix"><thead><tr><th></th>' + D.map((d) => "<th>" + esc(d) + "</th>").join("") + "<th>" + esc(t("or.transport.supply")) + "</th></tr></thead><tbody>" +
    S.map((s, i) => "<tr><th style=\"text-align:start\">" + esc(s) + "</th>" + D.map((_, j) => '<td><input type="number" data-or="cost" data-i="' + i + '" data-j="' + j + '" value="' + inp.cost[i][j] + '"></td>').join("") +
      '<td><input type="number" data-or="supply" data-i="' + i + '" value="' + inp.supply[i] + '"></td></tr>').join("") +
    "<tr><th style=\"text-align:start\">" + esc(t("or.transport.demand")) + "</th>" + D.map((_, j) => '<td><input type="number" data-or="demand" data-j="' + j + '" value="' + inp.demand[j] + '"></td>').join("") + "<td></td></tr>" +
    "</tbody></table></div>" +
    '<div class="small muted" style="margin-top:10px">' + esc(t("or.transport.cost")) + " · " + esc(t("common.currency")) + " / " + esc(L("وحدة", "unit")) + "</div>" +
    '<div class="row" style="margin-top:14px"><button class="btn btn-primary" data-act="orsolve" data-tab="transport">' + icon("sigma", 15) + esc(t("common.solve")) + "</button></div></div>";

  let out = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("common.result")) + '</div></div></div>';
  if (!res) out += emptyState(L("اضغط احسب", "Press Solve"), L("النموذج بيتحل كمسألة برمجة خطية بنفس محرك الـ Simplex.", "Solved as a linear program with the same simplex engine."), "sigma");
  else if (res.status !== "optimal") out += '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(t("or.transport.infeasible")) + "</span></div>";
  else {
    out += resultBlock(t("or.transport.total"), '<div class="big-num num">' + fmtMoney(res.cost) + "</div>") +
      resultBlock(t("or.transport.alloc"), '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(L("من / إلى", "From / to")) + "</th>" +
        D.map((d) => "<th style=\"text-align:end\">" + esc(d) + "</th>").join("") + "</tr></thead><tbody>" +
        S.map((s, i) => "<tr><td>" + esc(s) + "</td>" + res.alloc[i].map((v) => '<td class="num" style="text-align:end;' + (v > 0.0001 ? "font-weight:700" : "color:var(--muted)") + '">' + NF1.format(v) + "</td>").join("") + "</tr>").join("") +
        "</tbody></table></div>") +
      '<div class="note">' + icon("info", 15) + "<span>" + esc(t("common.assumptions")) + ": " + esc(L("تكلفة خطية للوحدة، العرض والطلب ثابتان، ولا يوجد سعة على المسارات.", "Linear unit cost, fixed supply and demand, no route capacity limits.")) + "</span></div>";
  }
  out += "</div>";
  return '<div class="or-grid">' + form + out + "</div>";
}

/* ---------- Assignment ---------- */
function orAssignView() {
  const inp = orInputs("assign"); const res = OR_STATE.assign.result;
  const P = [L("منى", "Mona"), L("كريم", "Karim"), L("سارة", "Sara"), L("عمر", "Omar")];
  const J = [L("تحليل البيانات", "Data analysis"), L("تطوير الواجهة", "Frontend"), L("التصميم", "Design"), L("ضمان الجودة", "QA")];
  const form = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("or.assign.title")) + '</div><div class="card-sub">' + esc(t("or.assign.sub")) + "</div></div></div>" +
    '<div class="scroll-x"><table class="matrix"><thead><tr><th></th>' + J.map((j) => "<th>" + esc(j) + "</th>").join("") + "</tr></thead><tbody>" +
    P.map((p, i) => "<tr><th style=\"text-align:start\">" + esc(p) + "</th>" + J.map((_, j) => '<td><input type="number" data-or="score" data-i="' + i + '" data-j="' + j + '" value="' + inp.score[i][j] + '"></td>').join("") + "</tr>").join("") +
    "</tbody></table></div>" +
    '<div class="small muted" style="margin-top:10px">' + esc(t("or.assign.efficiency")) + " (0–100)</div>" +
    '<div class="row" style="margin-top:14px"><button class="btn btn-primary" data-act="orsolve" data-tab="assign">' + icon("sigma", 15) + esc(t("common.solve")) + "</button></div></div>";

  let out = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("common.result")) + '</div></div></div>';
  if (!res) out += emptyState(L("اضغط احسب", "Press Solve"), L("خوارزمية Hungarian بتحسب أفضل توزيع.", "The Hungarian algorithm finds the best assignment."), "sigma");
  else out += resultBlock(t("or.assign.total"), '<div class="big-num num">' + NF1.format(res.total) + "</div>") +
      resultBlock(t("or.assign.result"), res.pairs.map((p) => kv(p.person, esc(p.job) + ' <span class="muted">(' + p.score + ")</span>")).join("")) +
      '<div class="note">' + icon("info", 15) + "<span>" + esc(L("الحل بيفترض شخص واحد لكل عمل وعمل واحد لكل شخص، وبيستخدم الخوارزمية الكلاسيكية O(n³).", "One person per job, one job per person, solved with the classic O(n³) Hungarian algorithm.")) + "</span></div>";
  out += "</div>";
  return '<div class="or-grid">' + form + out + "</div>";
}

/* ---------- EOQ ---------- */
function orEOQView() {
  const inp = orInputs("eoq"); const res = OR_STATE.eoq.result;
  const f = (k, label, step) => '<div class="field"><label>' + esc(label) + '</label><input class="input" type="number" step="' + (step || "any") + '" data-or="' + k + '" value="' + inp[k] + '"></div>';
  const form = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("or.eoq.title")) + '</div><div class="card-sub">' + esc(t("or.eoq.sub")) + "</div></div></div>" +
    '<div class="or-form"><div class="field-row">' + f("demand", t("or.eoq.demand")) + f("orderCost", t("or.eoq.order_cost")) + "</div>" +
    '<div class="field-row">' + f("holdCost", t("or.eoq.hold")) + f("lead", t("or.eoq.lead")) + "</div>" +
    '<div class="field-row">' + f("dev", t("or.eoq.dev")) + f("service", t("or.eoq.service")) + "</div></div>" +
    '<div class="row" style="margin-top:14px"><button class="btn btn-primary" data-act="orsolve" data-tab="eoq">' + icon("sigma", 15) + esc(t("common.solve")) + "</button></div></div>";

  let out = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("common.result")) + '</div></div></div>';
  if (!res) out += emptyState(L("اضغط احسب", "Press Solve"), "EOQ = √(2DS/H)", "box");
  else out += resultBlock(t("or.eoq.q"), '<div class="big-num num">' + NF1.format(res.q) + " " + esc(t("inv.units")) + "</div>" +
      '<div class="formula" style="margin-top:8px">EOQ = √(2 × ' + fmtNum(inp.demand) + " × " + fmtNum(inp.orderCost) + " ÷ " + fmtNum(inp.holdCost) + ") = " + NF1.format(res.q) + "</div>") +
    '<div class="grid g2">' +
      '<div class="result-block"><h4>' + esc(t("or.eoq.rop")) + '</h4><div class="big-num num">' + NF1.format(res.rop) + "</div>" +
      '<div class="small muted" style="margin-top:6px">' + esc(L("يشمل مخزون أمان", "includes safety stock")) + ": " + NF1.format(res.safety) + "</div></div>" +
      '<div class="result-block"><h4>' + esc(t("or.eoq.cost")) + '</h4><div class="big-num num">' + fmtMoney(res.total) + "</div>" +
      '<div class="small muted" style="margin-top:6px">' + esc(t("or.eoq.orders")) + ": " + NF1.format(res.orders) + "</div></div>" +
    "</div>" +
    '<div class="note">' + icon("info", 15) + "<span>" + esc(t("common.assumptions")) + ": " + esc(L("طلب سنوي ثابت، تسليم فوري بعد مدة التوريد، تكاليف ثابتة، ومستوى خدمة " + inp.service + "% (z = " + NF1.format(res.z) + ").", "Constant annual demand, delivery after lead time, fixed costs, service level " + inp.service + "% (z = " + NF1.format(res.z) + ").")) + "</span></div>";
  out += "</div>";
  return '<div class="or-grid">' + form + out + "</div>";
}

/* ---------- CPM ---------- */
function orCPMView() {
  const inp = orInputs("cpm"); const res = OR_STATE.cpm.result;
  const acts = OR_ACTIVITIES();
  const form = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("or.cpm.title")) + '</div><div class="card-sub">' + esc(t("or.cpm.sub")) + "</div></div></div>" +
    '<div class="scroll-x"><table class="matrix" style="width:100%"><thead><tr><th style="text-align:start">' + esc(t("or.cpm.act")) + "</th><th>" + esc(t("or.cpm.pred")) + "</th><th>" + esc(t("or.cpm.dur")) + "</th></tr></thead><tbody>" +
    acts.map((a, i) => '<tr><th style="text-align:start;font-weight:500">' + esc(a.name) + "</th><td style=\"text-align:center\" class=\"small muted\">" + (a.pred.join(", ") || "—") + "</td>" +
      '<td><input type="number" data-or="dur" data-i="' + i + '" value="' + inp.dur[i] + '"></td></tr>').join("") +
    "</tbody></table></div>" +
    '<div class="row" style="margin-top:14px"><button class="btn btn-primary" data-act="orsolve" data-tab="cpm">' + icon("sigma", 15) + esc(t("common.solve")) + "</button></div></div>";

  let out = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("common.result")) + '</div></div></div>';
  if (!res) out += emptyState(L("اضغط احسب", "Press Solve"), L("مرور أمامي وخلفي كامل على شبكة الأنشطة.", "Full forward and backward pass over the activity network."), "calendar");
  else if (res.status === "cycle") out += '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(L("فيه اعتمادية دائرية.", "The network has a cycle.")) + "</span></div>";
  else out += resultBlock(t("or.cpm.total"), '<div class="big-num num">' + NF1.format(res.projectEnd) + " " + esc(t("common.days")) + "</div>" +
      '<div class="or-mix">' + res.critical.map((id) => '<span class="chip" style="border-color:rgba(232,169,58,.5)"><b>' + esc(id) + "</b> " + esc(acts.find((a) => a.id === id).name) + "</span>").join("") + "</div>") +
    resultBlock(t("common.model"), '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(t("or.cpm.act")) + "</th><th style=\"text-align:end\">" + esc(t("or.cpm.dur")) +
      '</th><th style="text-align:end">' + esc(t("or.cpm.es")) + '</th><th style="text-align:end">' + esc(t("or.cpm.ef")) +
      '</th><th style="text-align:end">' + esc(t("or.cpm.ls")) + '</th><th style="text-align:end">' + esc(t("or.cpm.lf")) +
      '</th><th style="text-align:end">' + esc(t("or.cpm.float")) + "</th></tr></thead><tbody>" +
      res.order.map((id) => {
        const a = acts.find((x) => x.id === id);
        const crit = res.critical.indexOf(id) > -1;
        return '<tr><td>' + (crit ? '<span style="color:#F2BE62">◆</span> ' : "") + esc(a.name) + '</td><td class="num" style="text-align:end">' + NF1.format(inp.dur[acts.indexOf(a)]) +
          '</td><td class="num" style="text-align:end">' + NF1.format(res.es[id]) + '</td><td class="num" style="text-align:end">' + NF1.format(res.ef[id]) +
          '</td><td class="num" style="text-align:end">' + NF1.format(res.ls[id]) + '</td><td class="num" style="text-align:end">' + NF1.format(res.lf[id]) +
          '</td><td class="num" style="text-align:end;color:' + (crit ? "#F2BE62" : "inherit") + '">' + NF1.format(res.float[id]) + "</td></tr>";
      }).join("") + "</tbody></table></div>") +
    '<div class="note">' + icon("info", 15) + "<span>" + esc(t("common.assumptions")) + ": " + esc(L("مدة كل نشاط تقديرية وثابتة، والأنشطة الحرجة هي اللي مرونتها صفر — أي تأخير فيها يأخر المشروع كله.", "Durations are fixed estimates; critical activities have zero float, so any delay there delays the whole project.")) + "</span></div>";
  out += "</div>";
  return '<div class="or-grid">' + form + out + "</div>";
}

/* ---------- Forecast ---------- */
function orForecastView() {
  const inp = orInputs("forecast"); const res = OR_STATE.forecast.result;
  const d = DB.data;
  const months = lastMonths(12);
  const paid = d.invoices.filter((i) => i.status === "paid");
  const series = months.map((m) => paid.filter((i) => (i.issue || "").slice(0, 7) === m.key).reduce((a, b) => a + Number(b.amount || 0), 0));
  const form = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("or.fc.title")) + '</div><div class="card-sub">' + esc(t("or.fc.sub")) + "</div></div></div>" +
    '<div class="field"><label>' + esc(t("or.fc.source")) + '</label><div class="chip">' + icon("wallet", 14) + esc(t("or.fc.from_invoices")) + " (" + months.length + " " + esc(t("common.month")) + ")</div></div>" +
    '<div class="field" style="margin-top:12px"><label>' + esc(t("or.fc.periods")) + '</label><input class="input" type="number" min="1" max="6" data-or="periods" value="' + inp.periods + '"></div>' +
    '<div class="row" style="margin-top:14px"><button class="btn btn-primary" data-act="orsolve" data-tab="forecast">' + icon("sigma", 15) + esc(t("common.solve")) + "</button></div>" +
    '<div class="note" style="margin-top:14px">' + icon("info", 15) + "<span>" + esc(L("السلسلة محسوبة من فواتيرك المسددة شهرًا بشهر.", "The series comes from your paid invoices, month by month.")) + "</span></div></div>";

  let out = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("common.result")) + '</div></div></div>';
  if (!res) out += emptyState(L("اضغط احسب", "Press Solve"), L("اتجاه خطي + متوسط متحرك + موسمية لو عندك ١٢ شهر.", "Linear trend plus seasonality when 12 months exist."), "trend");
  else if (res.status === "short") out += '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(t("or.fc.empty")) + "</span></div>";
  else {
    const labels = months.map((m) => m.label).concat(res.forecast.map((_, i) => "+" + (i + 1)));
    const hist = series.concat(res.forecast.map(() => 0));
    out += resultBlock(t("or.fc.next"), '<div class="or-mix">' + res.forecast.map((v, i) => '<span class="chip">+' + (i + 1) + ': <b class="num">' + fmtMoney(v, true) + "</b></span>").join("") + "</div>" +
        '<div class="row" style="gap:20px;margin-top:12px;flex-wrap:wrap">' +
        '<div><div class="small muted">' + esc(t("or.fc.mape")) + '</div><div class="num" style="font-size:20px;font-weight:700">' + NF1.format(res.mape) + "%</div></div>" +
        '<div><div class="small muted">' + esc(t("or.fc.trend")) + '</div><div class="num" style="font-size:20px;font-weight:700">' + fmtMoney(res.slope, true) + "</div></div>" +
        '<div><div class="small muted">' + esc(t("or.fc.method")) + '</div><div style="font-size:13px;font-weight:600">' + esc(res.seasonalityUsed ? L("اتجاه + موسمية", "Trend + seasonality") : L("اتجاه خطي", "Linear trend")) + "</div></div></div>") +
      resultBlock(L("السلسلة والتوقع", "Series and forecast"), lineChart([
        { name: L("فعلي", "Actual"), color: "#7545E8", points: hist },
        { name: L("توقع", "Forecast"), color: "#00C9E8", points: series.map(() => 0).concat(res.forecast) }
      ], labels)) +
      '<div class="note">' + icon("info", 15) + "<span>" + esc(t("common.assumptions")) + ": " + esc(L("الخطأ محسوب داخل العينة (in-sample) على نفس النموذج، والتوقع مش ضمان — بيوصف الاتجاه الحالي.", "Error is in-sample on the same model; the forecast is not a guarantee, it describes the current trend.")) + "</span></div>";
  }
  out += "</div>";
  return '<div class="or-grid">' + form + out + "</div>";
}

/* ---------- Queue ---------- */
function orQueueView() {
  const inp = orInputs("queue"); const res = OR_STATE.queue.result;
  const form = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("or.q.title")) + '</div><div class="card-sub">' + esc(t("or.q.sub")) + "</div></div></div>" +
    '<div class="or-form"><div class="field-row"><div class="field"><label>' + esc(t("or.q.lambda")) + '</label><input class="input" type="number" step="any" data-or="lambda" value="' + inp.lambda + '"></div>' +
    '<div class="field"><label>' + esc(t("or.q.mu")) + '</label><input class="input" type="number" step="any" data-or="mu" value="' + inp.mu + '"></div></div></div>' +
    '<div class="row" style="margin-top:14px"><button class="btn btn-primary" data-act="orsolve" data-tab="queue">' + icon("sigma", 15) + esc(t("common.solve")) + "</button></div></div>";

  let out = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("common.result")) + '</div></div></div>';
  if (!res) out += emptyState(L("اضغط احسب", "Press Solve"), "M/M/1: ρ = λ/μ", "clock");
  else if (res.status !== "ok") out += '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(t("or.q.invalid")) + "</span></div>";
  else out += resultBlock(t("or.q.rho"), '<div class="big-num num">' + Math.round(res.rho * 100) + "%</div>" + progressBar(res.rho * 100, res.rho > 0.85)) +
    '<div class="grid g2">' +
      kv(t("or.q.wq"), NF1.format(res.Wq) + " " + L("دقيقة", "min")) +
      kv(t("or.q.w"), NF1.format(res.W) + " " + L("دقيقة", "min")) +
      kv(t("or.q.lq"), NF1.format(res.Lq)) +
      kv(t("or.q.l"), NF1.format(res.L)) +
    "</div>" +
    '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(t("common.assumptions")) + ": " + esc(L("وصول عشوائي (Poisson)، خدمة أسية، نقطة خدمة واحدة، وطابور غير محدود.", "Poisson arrivals, exponential service, single server, unlimited queue.")) + "</span></div>";
  out += "</div>";
  return '<div class="or-grid">' + form + out + "</div>";
}

/* ---------- Integer programming: 0-1 knapsack, exact by dynamic programming ---------- */
function orNums(str) {
  return String(str == null ? "" : str).split(/[,\s;]+/).filter(function (x) { return x !== ""; }).map(Number).filter(function (v) { return isFinite(v); });
}
function orEdges(str) {
  return String(str == null ? "" : str).split(",").map(function (p) {
    const m = p.trim().match(/^(\d+)\s*-\s*(\d+)\s*:\s*(\d+(?:\.\d+)?)$/);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  }).filter(Boolean);
}
function orKnapView() {
  const inp = orInputs("knapsack"); const res = OR_STATE.knapsack.result;
  const form = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("or.k.title")) + '</div><div class="card-sub">' + esc(t("or.k.sub")) + "</div></div></div>" +
    '<div class="or-form"><div class="field-row"><div class="field"><label>' + esc(t("or.k.weights")) + '</label><input class="input" data-or="weights" value="' + esc(inp.weights) + '"></div>' +
    '<div class="field"><label>' + esc(t("or.k.values")) + '</label><input class="input" data-or="values" value="' + esc(inp.values) + '"></div>' +
    '<div class="field"><label>' + esc(t("or.k.capacity")) + '</label><input class="input" type="number" step="any" data-or="capacity" value="' + inp.capacity + '"></div></div></div>' +
    '<div class="row" style="margin-top:14px"><button class="btn btn-primary" data-act="orsolve" data-tab="knapsack">' + icon("sigma", 15) + esc(t("common.solve")) + "</button></div></div>";

  let out = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("common.result")) + '</div></div></div>';
  if (!res) out += emptyState(L("اضغط احسب", "Press Solve"), L("حقيبة 0/1", "0/1 knapsack"), "sigma");
  else if (res.status !== "ok") out += '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(t("or.invalid")) + "</span></div>";
  else {
    const w = orNums(inp.weights), v = orNums(inp.values);
    out += resultBlock(t("or.k.value"), '<div class="big-num num">' + NF0.format(res.value) + "</div>") +
      '<div class="grid g2">' +
      kv(t("or.k.weight"), NF0.format(res.weight) + " / " + NF0.format(inp.capacity)) +
      kv(t("or.k.lp"), res.lpBound === null ? "—" : NF1.format(res.lpBound)) +
      kv(t("or.k.gap"), res.gap === null ? "—" : NF1.format(res.gap)) +
      kv(t("or.k.chosen"), res.chosen.length ? String(res.chosen.length) : "0") +
      "</div>" +
      '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" +
      '<span dir="ltr">' + esc(res.chosen.map(function (i) { return ("#" + (i + 1) + " (" + NF0.format(v[i]) + "/" + NF0.format(w[i]) + ")"); }).join(" · ")) + "</span>" +
      "</span></div>" +
      '<div class="note" style="margin-top:8px">' + icon("checkCircle", 15) + "<span>" + esc(t("or.k.note")) + "</span></div>";
  }
  out += "</div>";
  return '<div class="or-grid">' + form + out + "</div>";
}

/* ---------- Game theory: two-player zero-sum ---------- */
function orGameView() {
  const inp = orInputs("game"); const res = OR_STATE.game.result;
  const form = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("or.g.title")) + '</div><div class="card-sub">' + esc(t("or.g.sub")) + "</div></div></div>" +
    '<div class="or-form">' + inp.rows.map(function (r, i) {
      return '<div class="field"><label>' + esc(t("or.g.row") + " " + (i + 1)) + '</label><input class="input" data-or="row" data-i="' + i + '" value="' + esc(r) + '"></div>';
    }).join("") + "</div>" +
    '<div class="row" style="margin-top:14px"><button class="btn btn-primary" data-act="orsolve" data-tab="game">' + icon("sigma", 15) + esc(t("common.solve")) + "</button></div></div>";

  let out = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("common.result")) + '</div></div></div>';
  if (!res) out += emptyState(L("اضغط احسب", "Press Solve"), L("قيمة اللعبة والاستراتيجيات", "Game value and strategies"), "sigma");
  else if (res.status !== "ok") out += '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(t("or.invalid")) + "</span></div>";
  else {
    out += resultBlock(t("or.g.value"), '<div class="big-num num">' + NF2.format(res.value) + "</div>") +
      '<div class="grid g2">' +
      kv(t("or.g.rowmix"), '<span dir="ltr">' + res.rowMixed.map(function (p) { return Math.round(p * 100) + "%"; }).join(" / ") + "</span>") +
      kv(t("or.g.colmix"), '<span dir="ltr">' + res.colMixed.map(function (p) { return Math.round(p * 100) + "%"; }).join(" / ") + "</span>") +
      kv(t("or.g.check"), NF2.format(res.check)) +
      "</div>" +
      '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(t("or.g.note")) + "</span></div>";
  }
  out += "</div>";
  return '<div class="or-grid">' + form + out + "</div>";
}

/* ---------- Decision theory ---------- */
function orDecisionView() {
  const inp = orInputs("decision"); const res = OR_STATE.decision.result;
  const form = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("or.d.title")) + '</div><div class="card-sub">' + esc(t("or.d.sub")) + "</div></div></div>" +
    '<div class="or-form">' + inp.rows.map(function (r, i) {
      return '<div class="field"><label>' + esc(t("or.d.alts") + " · " + (i + 1)) + '</label><input class="input" data-or="row" data-i="' + i + '" value="' + esc(r) + '"></div>';
    }).join("") +
    '<div class="field"><label>' + esc(t("or.d.probs")) + '</label><input class="input" data-or="probs" value="' + esc(inp.probs) + '"></div></div>' +
    '<div class="row" style="margin-top:14px"><button class="btn btn-primary" data-act="orsolve" data-tab="decision">' + icon("sigma", 15) + esc(t("common.solve")) + "</button></div></div>";

  let out = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("common.result")) + '</div></div></div>';
  if (!res) out += emptyState(L("اضغط احسب", "Press Solve"), L("قيمة متوقعة وقيمة المعلومة", "Expected value and information value"), "sigma");
  else if (res.status !== "ok") out += '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(t("or.invalid")) + "</span></div>";
  else {
    out += resultBlock(t("or.d.best"), '<div class="big-num num">' + esc(t("or.d.alts") + " " + (res.best + 1)) + " · " + NF0.format(res.emv[res.best]) + "</div>") +
      '<div class="grid g2">' +
      res.emv.map(function (v, i) { return kv(t("or.d.emv") + " " + (i + 1), NF0.format(v)); }).join("") +
      kv(t("or.d.evpi"), NF0.format(res.evpi)) +
      kv(t("or.d.minimax"), t("or.d.alts") + " " + (res.minimax + 1) + " · " + NF0.format(res.rowRegret[res.minimax])) +
      "</div>" +
      '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(t("or.d.note")) + "</span></div>";
  }
  out += "</div>";
  return '<div class="or-grid">' + form + out + "</div>";
}

/* ---------- Monte Carlo simulation ---------- */
function orSimView() {
  const inp = orInputs("sim"); const res = OR_STATE.sim.result;
  const field = function (key, label, step) {
    return '<div class="field"><label>' + esc(label) + '</label><input class="input" type="number" step="' + (step || "any") + '" data-or="' + key + '" value="' + inp[key] + '"></div>';
  };
  const form = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("or.s.title")) + '</div><div class="card-sub">' + esc(t("or.s.sub")) + "</div></div></div>" +
    '<div class="or-form"><div class="field-row">' + field("base", t("or.s.base")) + field("sd", t("or.s.sd")) + "</div>" +
    '<div class="field-row">' + field("trials", t("or.s.trials"), "1") + field("seed", t("or.s.seed"), "1") + "</div></div>" +
    '<div class="row" style="margin-top:14px"><button class="btn btn-primary" data-act="orsolve" data-tab="sim">' + icon("sigma", 15) + esc(t("common.solve")) + "</button></div></div>";

  let out = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("common.result")) + '</div></div></div>';
  if (!res) out += emptyState(L("اضغط احسب", "Press Solve"), L("توزيع النتيجة على آلاف المحاولات", "Outcome distribution over thousands of trials"), "sigma");
  else if (res.status !== "ok") out += '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(t("or.invalid")) + "</span></div>";
  else {
    out += resultBlock(t("or.s.mean"), '<div class="big-num num">' + NF0.format(res.mean) + "</div>") +
      '<div class="grid g2">' +
      kv(t("or.s.p10"), NF0.format(res.p10)) +
      kv(t("or.s.p50"), NF0.format(res.p50)) +
      kv(t("or.s.p90"), NF0.format(res.p90)) +
      kv(t("or.s.loss"), Math.round(res.lossProb * 1000) / 10 + "%") +
      kv(t("or.s.range"), NF0.format(res.worst) + " → " + NF0.format(res.best)) +
      kv(t("or.s.trials"), NF0.format(res.trials)) +
      "</div>" +
      '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(t("or.s.note")) + "</span></div>";
  }
  out += "</div>";
  return '<div class="or-grid">' + form + out + "</div>";
}

/* ---------- Network optimisation ---------- */
function orNetView() {
  const inp = orInputs("network"); const res = OR_STATE.network.result;
  const form = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("or.n.title")) + '</div><div class="card-sub">' + esc(t("or.n.sub")) + "</div></div></div>" +
    '<div class="or-form"><div class="field"><label>' + esc(t("or.n.edges")) + '</label><input class="input" data-or="edges" value="' + esc(inp.edges) + '"></div>' +
    '<div class="field-row">' +
    '<div class="field"><label>' + esc(t("or.n.nodes")) + '</label><input class="input" type="number" step="1" data-or="nodes" value="' + inp.nodes + '"></div>' +
    '<div class="field"><label>' + esc(t("or.n.source")) + '</label><input class="input" type="number" step="1" data-or="source" value="' + inp.source + '"></div>' +
    '<div class="field"><label>' + esc(t("or.n.sink")) + '</label><input class="input" type="number" step="1" data-or="sink" value="' + inp.sink + '"></div>' +
    "</div></div>" +
    '<div class="row" style="margin-top:14px"><button class="btn btn-primary" data-act="orsolve" data-tab="network">' + icon("sigma", 15) + esc(t("common.solve")) + "</button></div></div>";

  let out = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(t("common.result")) + '</div></div></div>';
  if (!res) out += emptyState(L("اضغط احسب", "Press Solve"), L("أقصر مسار وأقصى تدفق", "Shortest path and maximum flow"), "sigma");
  else if (res.status === "invalid") out += '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(t("or.invalid")) + "</span></div>";
  else {
    out += resultBlock(t("or.n.cost"), '<div class="big-num num">' + (res.shortest.status === "ok" ? NF0.format(res.shortest.cost) : "—") + "</div>") +
      '<div class="grid g2">' +
      kv(t("or.n.path"), res.shortest.status === "ok" ? '<span dir="ltr">' + res.shortest.path.join(" → ") + "</span>" : L("لا يوجد مسار", "no path")) +
      kv(t("or.n.flow"), NF0.format(res.flow.flow)) +
      kv(t("or.n.cut"), res.flow.minCut.length ? '<span dir="ltr">' + res.flow.minCut.map(function (e) { return e[0] + "→" + e[1]; }).join(", ") + "</span>" : "—") +
      "</div>" +
      '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(t("or.n.note")) + "</span></div>";
  }
  out += "</div>";
  return '<div class="or-grid">' + form + out + "</div>";
}

function viewOR(sub) {
  const tab = OR_TABS.indexOf(sub) > -1 ? sub : "lp";
  const head = '<div class="page-head"><div><h1>' + esc(t("or.title")) + '</h1><p class="sub">' + esc(t("or.sub")) + "</p></div>" +
    '<div class="page-actions">' + badge(L("محرك حسابي حقيقي", "Real compute engine"), "b-cyan") + "</div></div>" +
    '<div class="tabs" style="margin-bottom:18px">' + OR_TABS.map((x) =>
      '<a class="tab' + (tab === x ? " is-active" : "") + '" href="#/or/' + x + '">' + esc(t("or.tab." + x)) + "</a>").join("") + "</div>";
  const body = tab === "lp" ? orLPView() : tab === "transport" ? orTransportView() : tab === "assign" ? orAssignView()
    : tab === "eoq" ? orEOQView() : tab === "cpm" ? orCPMView() : tab === "forecast" ? orForecastView()
    : tab === "queue" ? orQueueView() : tab === "knapsack" ? orKnapView() : tab === "game" ? orGameView()
    : tab === "decision" ? orDecisionView() : tab === "sim" ? orSimView() : orNetView();
  const notBuilt = '<div class="note warn" style="margin-top:18px">' + icon("alert", 16) + "<span><b>" + esc(t("or.not_built")) + ":</b> " + esc(t("or.not_built_list")) + "</span></div>";
  /* the nonlinear models are their own bundle and their own route; the tab here is the way in */
  const nlpTab = '<div class="card" style="padding:14px;margin-top:14px"><div class="row-between" style="gap:10px;flex-wrap:wrap;align-items:center"><div><b style="font-size:13px">' + esc(L("البرمجة غير الخطية", "Nonlinear programming")) +
    '</b><div class="small muted" style="margin-top:4px">' + esc(L("سعر بيطلّع أعلى إيراد، ميزانية بعائد متناقص، وأقل مخاطرة على الأصول — بمحرك حقيقي على الجهاز.", "The best price, a budget with diminishing returns, and the least risky mix - by a real engine on the device.")) + "</div></div>" +
    '<a class="btn btn-ghost" href="#/nlp">' + esc(L("افتح", "Open")) + "</a></div></div>";
  return head + body + nlpTab + notBuilt;
}

/* ---------- solve handler ---------- */
function orSolve(tab) {
  const q = (sel) => Array.prototype.slice.call(document.querySelectorAll(sel));
  const inp = orInputs(tab);
  let result = null;
  if (tab === "lp") {
    q('[data-or="avail"]').forEach((el) => { inp.avail[+el.dataset.i] = Number(el.value); });
    q('[data-or="profit"]').forEach((el) => { inp.profit[+el.dataset.j] = Number(el.value); });
    q('[data-or="usage"]').forEach((el) => { inp.usage[+el.dataset.i][+el.dataset.j] = Number(el.value); });
    const n = inp.profit.length, m = inp.avail.length;
    const A = [], b = [], signs = [];
    for (let i = 0; i < m; i++) { A.push(inp.usage[i].slice()); b.push(inp.avail[i]); signs.push("<="); }
    const r = OR.simplex(inp.profit.slice(), A, b, signs);
    if (r.status === "optimal") {
      const binding = [], shadow = [];
      const resources = OR_RESOURCES();
      for (let i = 0; i < m; i++) {
        let used = 0; for (let j = 0; j < n; j++) used += inp.usage[i][j] * r.x[j];
        const slack = inp.avail[i] - used;
        if (Math.abs(slack) < 1e-6) binding.push({ name: resources[i], slack: 0 });
        const A2 = A.map((row, k) => (k === i ? row.slice() : row.slice()));
        const b2 = b.slice(); b2[i] = b[i] + 1;
        const r2 = OR.simplex(inp.profit.slice(), A2, b2, signs);
        shadow.push(r2.status === "optimal" ? r2.z - r.z : 0);
      }
      result = { status: "optimal", x: r.x, z: r.z, binding, shadow };
    } else result = { status: r.status };
  } else if (tab === "transport") {
    q('[data-or="supply"]').forEach((el) => { inp.supply[+el.dataset.i] = Number(el.value); });
    q('[data-or="demand"]').forEach((el) => { inp.demand[+el.dataset.j] = Number(el.value); });
    q('[data-or="cost"]').forEach((el) => { inp.cost[+el.dataset.i][+el.dataset.j] = Number(el.value); });
    result = OR.transport(inp.supply.slice(), inp.demand.slice(), inp.cost.map((r) => r.slice()));
  } else if (tab === "assign") {
    q('[data-or="score"]').forEach((el) => { inp.score[+el.dataset.i][+el.dataset.j] = Number(el.value); });
    const neg = inp.score.map((r) => r.map((v) => -v));
    const h = OR.hungarian(neg);
    const P = [L("منى", "Mona"), L("كريم", "Karim"), L("سارة", "Sara"), L("عمر", "Omar")];
    const J = [L("تحليل البيانات", "Data analysis"), L("تطوير الواجهة", "Frontend"), L("التصميم", "Design"), L("ضمان الجودة", "QA")];
    const pairs = []; let total = 0;
    h.assign.forEach((j, i) => { if (j > -1) { pairs.push({ person: P[i] || ("#" + (i + 1)), job: J[j] || ("#" + (j + 1)), score: inp.score[i][j] }); total += inp.score[i][j]; } });
    result = { pairs, total };
  } else if (tab === "eoq") {
    q("[data-or]").forEach((el) => { if (["demand", "orderCost", "holdCost", "lead", "dev", "service"].indexOf(el.dataset.or) > -1) inp[el.dataset.or] = Number(el.value); });
    result = OR.eoq(inp);
  } else if (tab === "cpm") {
    q('[data-or="dur"]').forEach((el) => { inp.dur[+el.dataset.i] = Number(el.value); });
    const acts = OR_ACTIVITIES().map((a, i) => ({ id: a.id, dur: inp.dur[i], pred: a.pred }));
    result = OR.cpm(acts);
  } else if (tab === "forecast") {
    q("[data-or]").forEach((el) => { if (el.dataset.or === "periods") inp.periods = Math.max(1, Math.min(6, Number(el.value) || 3)); });
    const d = DB.data;
    const months = lastMonths(12);
    const paid = d.invoices.filter((i) => i.status === "paid");
    const series = months.map((m) => paid.filter((i) => (i.issue || "").slice(0, 7) === m.key).reduce((a, b) => a + Number(b.amount || 0), 0));
    result = OR.forecast(series, inp.periods);
  } else if (tab === "queue") {
    q("[data-or]").forEach((el) => { if (el.dataset.or === "lambda" || el.dataset.or === "mu") inp[el.dataset.or] = Number(el.value); });
    result = OR.queue(inp.lambda, inp.mu);
  } else if (tab === "knapsack") {
    q("[data-or]").forEach((el) => {
      if (el.dataset.or === "weights" || el.dataset.or === "values") inp[el.dataset.or] = el.value;
      if (el.dataset.or === "capacity") inp.capacity = Number(el.value);
    });
    const w = orNums(inp.weights), v = orNums(inp.values);
    result = w.length && w.length === v.length ? OR.knapsack(w, v, inp.capacity) : { status: "invalid" };
  } else if (tab === "game") {
    q('[data-or="row"]').forEach((el) => { inp.rows[+el.dataset.i] = el.value; });
    const M = inp.rows.map(orNums).filter(function (r) { return r.length; });
    const width = M.length ? M[0].length : 0;
    result = M.length && M.every(function (r) { return r.length === width; }) ? OR.zeroSum(M) : { status: "invalid" };
  } else if (tab === "decision") {
    q('[data-or="row"]').forEach((el) => { inp.rows[+el.dataset.i] = el.value; });
    q('[data-or="probs"]').forEach((el) => { inp.probs = el.value; });
    const M = inp.rows.map(orNums).filter(function (r) { return r.length; });
    const width = M.length ? M[0].length : 0;
    const p = orNums(inp.probs);
    result = M.length && M.every(function (r) { return r.length === width; }) && p.length === width ? OR.decision(M, p) : { status: "invalid" };
  } else if (tab === "sim") {
    q("[data-or]").forEach((el) => {
      if (["base", "sd", "trials", "seed"].indexOf(el.dataset.or) > -1) inp[el.dataset.or] = Number(el.value);
    });
    result = OR.simulate(inp.trials, inp.base, inp.sd, inp.seed);
  } else if (tab === "network") {
    q("[data-or]").forEach((el) => {
      if (el.dataset.or === "edges") inp.edges = el.value;
      if (["nodes", "source", "sink"].indexOf(el.dataset.or) > -1) inp[el.dataset.or] = Number(el.value);
    });
    const edges = orEdges(inp.edges);
    result = edges.length ? { status: "ok", shortest: OR.shortestPath(inp.nodes, edges, inp.source, inp.sink), flow: OR.maxFlow(inp.nodes, edges, inp.source, inp.sink) } : { status: "invalid" };
  }
  OR_STATE[tab].result = result;
  renderPage();
  toast(t("common.computed") + " · " + t("or.tab." + tab));
}
