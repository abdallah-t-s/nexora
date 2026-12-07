/* ==========================================================================
   Module 9.8 on screen - competitive intelligence.
   The arithmetic lives in cix.js, which the node tests run too. This file draws
   the price position, the feature comparison, the market trends, the findings,
   the entry forms and the report.
   ========================================================================== */
if (typeof I18N !== "undefined") {
  const CI_NOTE = {
    ar: "المنافسة من سجلاتك: سعر كل منافس جنب سعرنا على نفس العرض، أرخص وأغلى وسيط السوق وموقعنا منه، مقارنة الميزات اللي عندنا واللي عندهم، حركة مؤشرات السوق على الفترات، وقراءة لما السجلات بتقوله عن الفرص والتهديدات، وتقرير ينزل كملف. الحد الحقيقي: بيانات المنافسين نفسها — أسعارهم وميزاتهم وأبحاث السوق — من برّه المنصة وبتتسجل هنا بمصدرها وتاريخها، ومحدش بيسحبها لوحده.",
    en: "Competition from your records: each competitor's price beside ours on the same offer, the cheapest, the dearest, the market median and where we sit against it, a feature comparison of what we carry and what they carry, how market metrics moved across periods, a reading of what the records say about opportunities and threats, and a report that downloads as a file. The real ceiling: the competitor data itself - their prices, their features and market research - comes from outside the platform and is recorded here with its source and date; nothing pulls it in on its own."
  };
  Object.keys(CI_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.competitive"] = CI_NOTE[lang]; });
}

const CI_T = {
  ciTitle: ["المنافسة والسوق", "Competition & the market"],
  ciSub: ["سعر كل منافس جنب سعرنا، ميزاتهم جنب ميزاتنا، وحركة السوق — كلها من سجلاتك على الجهاز.", "Each competitor's price beside ours, their features beside ours, and how the market moved - all from your records on this device."],
  ciCompetitors: ["منافسين مسجلين", "Competitors recorded"], ciOffersTracked: ["عروض متتبعة", "Offers tracked"],
  ciPosition: ["موقعنا من السوق", "Our market position"], ciMetrics: ["مؤشرات السوق", "Market metrics"],
  ciPriceCard: ["الأسعار", "Prices"], ciPriceHint: ["كل عرض بسعرنا وسعر أرخص منافس والوسيط. 100% معناها إننا في نص السوق بالظبط.", "Each offer with our price, the cheapest competitor and the median. 100% means we sit exactly at the middle of the market."],
  ciOffer: ["العرض", "Offer"], ciMine: ["سعرنا", "Our price"], ciCheapest: ["أرخص منافس", "Cheapest competitor"],
  ciWho: ["مين", "Who"], ciMedian: ["الوسيط", "Median"], ciIndex: ["موقعنا", "Our index"], ciSource: ["المصدر", "Source"],
  ciFeatures: ["الميزات", "Features"], ciFeaturesHint: ["الميزة، هل عندنا، ومين من المنافسين عنده.", "Each feature, whether we carry it, and which competitors do."],
  ciFeature: ["الميزة", "Feature"], ciWeHave: ["عندنا", "We have"], ciTheyHave: ["عند المنافسين", "Competitors"],
  ciTrends: ["حركة السوق", "How the market moved"], ciTrendsHint: ["كل مؤشر من أول فترة لآخر فترة مسجلة، بمصدر آخر رقم.", "Each metric from its first recorded period to its last, with the source of the newest figure."],
  ciMetric: ["المؤشر", "Metric"], ciFrom: ["من", "From"], ciTo: ["إلى", "To"], ciChange: ["التغير", "Change"],
  ciFindings: ["اللي السجلات بتقوله", "What the records say"],
  ciNoRecord: ["من غير سجل", "No record"], ciYes: ["آه", "Yes"], ciNo: ["لأ", "No"],
  ciUp: ["صاعد", "Rising"], ciDown: ["نازل", "Falling"], ciFlat: ["ثابت", "Flat"],
  ciEmpty: ["مفيش منافسين مسجلين لسه. ضيف أول منافس من النموذج تحت، وبعدها سجّل سعره وميزاته على نفس العروض اللي بتقدمها، وكل الأرقام فوق هتتحسب من السجلات دي.", "No competitors recorded yet. Add the first competitor in the form below, then record their price and features on the same offers you sell, and every figure above is computed from those records."],
  ciAddCompetitor: ["ضيف منافس", "Add a competitor"], ciName: ["اسم المنافس", "Competitor name"],
  ciAddCompetitorBtn: ["أضف المنافس", "Add the competitor"], ciCompetitorAdded: ["اتضاف المنافس.", "The competitor was added."],
  ciNeedName: ["اكتب اسم المنافس.", "Write the competitor's name."],
  ciAddOffer: ["سجّل عرض", "Record an offer"], ciAddOfferHint: ["نفس اسم العرض للمنافس ولينا هو اللي بيخلي المقارنة تتحسب. سيب السعر فاضي لو مش عارفه.", "The same offer name on our side and theirs is what makes the comparison work. Leave the price empty if you do not know it."],
  ciUs: ["إحنا", "Us"], ciPrice: ["السعر", "Price"], ciFeaturesField: ["الميزات (بفاصلة)", "Features (comma separated)"],
  ciAddOfferBtn: ["أضف العرض", "Add the offer"], ciOfferAdded: ["اتضاف العرض.", "The offer was added."],
  ciNeedOfferName: ["اكتب اسم العرض.", "Write the offer's name."],
  ciAddTrend: ["سجّل مؤشر سوق", "Record a market metric"], ciPeriod: ["الفترة (سنة-شهر)", "Period (year-month)"], ciValue: ["القيمة", "Value"],
  ciAddTrendBtn: ["أضف المؤشر", "Add the metric"], ciTrendAdded: ["اتضاف المؤشر.", "The metric was added."],
  ciNeedPeriod: ["اكتب الفترة بصيغة سنة-شهر.", "Write the period as year-month."], ciNeedValue: ["اكتب قيمة المؤشر.", "Write the metric's value."],
  ciRefused: ["الدور الحالي مش مسموحله بالكتابة.", "The current role is not allowed to write."],
  ciReport: ["نزّل التقرير", "Download the report"], ciReportMade: ["التقرير اتنزل.", "The report downloaded."],
  ciCeiling: ["الحد الحقيقي: بيانات المنافسين وأبحاث السوق من برّه المنصة — اللي هنا إنه بيحسب من الأرقام اللي إنت مسجلها بمصدرها ومابيدّعيش إنه قرأ السوق.", "The real ceiling: competitor data and market research come from outside the platform. What is real here is that every figure is computed from the numbers you record with their sources, and it never claims to have read the market."],
  f_noCompetitors: ["مفيش منافسين مسجلين، فمفيش حاجة تتقال.", "No competitors are recorded, so there is nothing to say."],
  f_noPrices: ["{n} منافس مسجل من غير أي سعر مسجل.", "Competitors are recorded with no price at all: {n}."],
  f_undercut: ["{who} بيبيع «{name}» أرخص مننا بـ {pct}%.", "{who} sells {name} {pct}% cheaper than us."],
  f_cheapest: ["أرخص سعر على «{name}» عند {who}: {price}.", "The lowest price on {name} is {who} at {price}."],
  f_priceIndex: ["على «{name}» إحنا على {pct}% من وسيط السوق ({median}).", "On {name} we sit at {pct}% of the market median ({median})."],
  f_missingFeature: ["«{feature}» عند {who} ومش عندنا في «{name}».", "{who} carries {feature} and we do not on {name}."],
  f_uniqueFeature: ["«{feature}» عندنا في «{name}» ومفيش منافس مسجل بيعرضه.", "We carry {feature} on {name} and no recorded competitor offers it."],
  f_trendUp: ["{metric} صاعد {pct}% من {from} لـ {to}.", "{metric} is up {pct}% from {from} to {to}."],
  f_trendDown: ["{metric} نازل {pct}% من {from} لـ {to}.", "{metric} is down {pct}% from {from} to {to}."],
  f_noSource: ["{n} منافس مسجل من غير مصدر: {names}.", "Competitors recorded with no source: {names}."]
};
function ciL(k, vars) {
  const v = CI_T[k];
  let s = v ? (APP.lang === "ar" ? v[0] : v[1]) : k;
  if (vars) Object.keys(vars).forEach(function (key) { s = s.split("{" + key + "}").join(String(vars[key])); });
  return s;
}
function ciEsc(s) { return String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function ciIso(s) { return "<bdi>" + ciEsc(s) + "</bdi>"; }
function ciMoney(v) { return v === null || v === undefined ? '<span class="muted">' + ciL("ciNoRecord") + "</span>" : "<bdi>" + Math.round(v).toLocaleString("en-US") + "</bdi>"; }
function ciPct(v) { return v === null || v === undefined ? '<span class="muted">' + ciL("ciNoRecord") + "</span>" : "<bdi>" + (Math.round(v * 1000) / 10) + "%</bdi>"; }

function viewCompetitive() {
  const cs = CIX.competitors(DB.data), pr = CIX.priceRows(DB.data), fr = CIX.featureRows(DB.data), tr = CIX.trendRows(DB.data);
  const idx = pr.filter(function (r) { return r.index !== null; });
  const avgIdx = idx.length ? idx.reduce(function (a, r) { return a + r.index; }, 0) / idx.length : null;
  const head = '<div class="page-head"><div><h1>' + ciEsc(ciL("ciTitle")) + '</h1><p class="sub">' + ciEsc(ciL("ciSub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="ci-report">' + icon("download", 15) + ciEsc(ciL("ciReport")) + "</button></div></div>";
  const kpi = function (label, value) {
    return '<div class="kpi"><div class="kpi-label">' + ciEsc(label) + '</div><div class="kpi-val">' + value + "</div></div>";
  };
  const strip = '<div class="grid g4" style="gap:10px;margin-top:4px">' +
    kpi(ciL("ciCompetitors"), "<bdi>" + cs.length + "</bdi>") +
    kpi(ciL("ciOffersTracked"), "<bdi>" + CIX.names(DB.data).length + "</bdi>") +
    kpi(ciL("ciPosition"), avgIdx === null ? '<span class="muted">' + ciL("ciNoRecord") + "</span>" : "<bdi>" + Math.round(avgIdx) + "%</bdi>") +
    kpi(ciL("ciMetrics"), "<bdi>" + tr.length + "</bdi>") + "</div>";

  const priceRows = pr.map(function (r) {
    return "<tr><td>" + ciIso(r.name) + "</td><td>" + ciMoney(r.mine) + "</td><td>" + (r.cheapest ? ciMoney(r.cheapest.price) : '<span class="muted">' + ciL("ciNoRecord") + "</span>") +
      '</td><td class="small">' + (r.cheapest ? ciIso(r.cheapest.who) : "-") + "</td><td>" + ciMoney(r.median) + "</td><td>" +
      (r.index === null ? '<span class="muted">' + ciL("ciNoRecord") + "</span>" : "<bdi>" + Math.round(r.index) + "%</bdi>") + '</td><td class="small muted">' + ciEsc(r.mineSource || (r.cheapest ? r.cheapest.source : "")) + "</td></tr>";
  }).join("");
  const priceCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + ciEsc(ciL("ciPriceCard")) + '</b><div class="small muted" style="margin:6px 0 10px">' + ciEsc(ciL("ciPriceHint")) + "</div>" +
    (pr.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + ciEsc(ciL("ciOffer")) + "</th><th>" + ciEsc(ciL("ciMine")) + "</th><th>" + ciEsc(ciL("ciCheapest")) + "</th><th>" + ciEsc(ciL("ciWho")) + "</th><th>" + ciEsc(ciL("ciMedian")) + "</th><th>" + ciEsc(ciL("ciIndex")) + "</th><th>" + ciEsc(ciL("ciSource")) + "</th></tr></thead><tbody>" + priceRows + "</tbody></table></div>" : '<div class="small muted">' + ciEsc(ciL("ciEmpty")) + "</div>") + "</section>";

  const featRows = fr.map(function (f) {
    return f.rows.map(function (x) {
      return "<tr><td>" + ciIso(f.name) + "</td><td>" + ciIso(x.feature) + "</td><td>" + (x.mine ? '<span class="badge b-ok">' + ciL("ciYes") + "</span>" : '<span class="badge">' + ciL("ciNo") + "</span>") +
        '</td><td class="small">' + (x.competitors.length ? ciIso(x.competitors.join("، ")) : '<span class="muted">—</span>') + "</td></tr>";
    }).join("");
  }).join("");
  const featCard = featRows ? '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + ciEsc(ciL("ciFeatures")) + '</b><div class="small muted" style="margin:6px 0 10px">' + ciEsc(ciL("ciFeaturesHint")) + '</div><div class="table-wrap"><table class="tbl"><thead><tr><th>' + ciEsc(ciL("ciOffer")) + "</th><th>" + ciEsc(ciL("ciFeature")) + "</th><th>" + ciEsc(ciL("ciWeHave")) + "</th><th>" + ciEsc(ciL("ciTheyHave")) + "</th></tr></thead><tbody>" + featRows + "</tbody></table></div></section>" : "";

  const trendRows = tr.map(function (t) {
    const badge = t.direction === "up" ? '<span class="badge b-ok">' + ciL("ciUp") + "</span>" : t.direction === "down" ? '<span class="badge b-danger">' + ciL("ciDown") + "</span>" : '<span class="badge">' + ciL("ciFlat") + "</span>";
    return "<tr><td>" + ciIso(t.metric) + '</td><td class="small">' + ciIso(t.from) + '</td><td class="small">' + ciIso(t.to) + "</td><td>" + ciMoney(t.lastValue) + "</td><td>" + ciPct(t.change) + "</td><td>" + badge + '</td><td class="small muted">' + ciEsc(t.source) + "</td></tr>";
  }).join("");
  const trendCard = trendRows ? '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + ciEsc(ciL("ciTrends")) + '</b><div class="small muted" style="margin:6px 0 10px">' + ciEsc(ciL("ciTrendsHint")) + '</div><div class="table-wrap"><table class="tbl"><thead><tr><th>' + ciEsc(ciL("ciMetric")) + "</th><th>" + ciEsc(ciL("ciFrom")) + "</th><th>" + ciEsc(ciL("ciTo")) + "</th><th>" + ciEsc(ciL("ciValue")) + "</th><th>" + ciEsc(ciL("ciChange")) + "</th><th>" + ciEsc(ciL("ciIndex")) + "</th><th>" + ciEsc(ciL("ciSource")) + "</th></tr></thead><tbody>" + trendRows + "</tbody></table></div></section>" : "";

  const fs = CIX.findings(DB.data);
  const findings = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + ciEsc(ciL("ciFindings")) + '</b><ul class="small" style="margin:8px 0 0;padding-inline-start:18px">' +
    fs.map(function (f) { return "<li>" + ciEsc(ciL("f_" + f.key, f.vars)) + "</li>"; }).join("") + "</ul></section>";

  const compOpts = '<option value="">' + ciEsc(ciL("ciUs")) + "</option>" + cs.map(function (c) { return '<option value="' + ciEsc(c.id) + '">' + ciEsc(c.name) + "</option>"; }).join("");
  const forms = '<div class="grid g2" style="gap:12px;margin-top:14px">' +
    '<section class="card" style="padding:14px"><b style="font-size:13px">' + ciEsc(ciL("ciAddCompetitor")) + "</b>" +
    '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><input class="input" id="ci_name" placeholder="' + ciEsc(ciL("ciName")) + '" aria-label="' + ciEsc(ciL("ciName")) + '" style="max-width:190px">' +
    '<input class="input" id="ci_csource" placeholder="' + ciEsc(ciL("ciSource")) + '" aria-label="' + ciEsc(ciL("ciSource")) + '" style="max-width:220px"></div>' +
    '<button class="btn btn-primary btn-sm" data-act="ci-add-competitor" style="margin-top:10px">' + ciEsc(ciL("ciAddCompetitorBtn")) + "</button></section>" +
    '<section class="card" style="padding:14px"><b style="font-size:13px">' + ciEsc(ciL("ciAddOffer")) + '</b><div class="small muted" style="margin:6px 0 8px">' + ciEsc(ciL("ciAddOfferHint")) + "</div>" +
    '<div class="row" style="gap:8px;flex-wrap:wrap"><select class="input" id="ci_who" aria-label="' + ciEsc(ciL("ciWho")) + '" style="max-width:170px">' + compOpts + "</select>" +
    '<input class="input" id="ci_offer" placeholder="' + ciEsc(ciL("ciOffer")) + '" aria-label="' + ciEsc(ciL("ciOffer")) + '" style="max-width:160px">' +
    '<input class="input" id="ci_price" placeholder="' + ciEsc(ciL("ciPrice")) + '" aria-label="' + ciEsc(ciL("ciPrice")) + '" style="max-width:100px">' +
    '<input class="input" id="ci_feats" placeholder="' + ciEsc(ciL("ciFeaturesField")) + '" aria-label="' + ciEsc(ciL("ciFeaturesField")) + '" style="max-width:220px">' +
    '<input class="input" id="ci_osource" placeholder="' + ciEsc(ciL("ciSource")) + '" aria-label="' + ciEsc(ciL("ciSource")) + '" style="max-width:180px"></div>' +
    '<button class="btn btn-primary btn-sm" data-act="ci-add-offer" style="margin-top:10px">' + ciEsc(ciL("ciAddOfferBtn")) + "</button></section></div>" +
    '<section class="card" style="padding:14px;margin-top:12px"><b style="font-size:13px">' + ciEsc(ciL("ciAddTrend")) + "</b>" +
    '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><input class="input" id="ci_metric" placeholder="' + ciEsc(ciL("ciMetric")) + '" aria-label="' + ciEsc(ciL("ciMetric")) + '" style="max-width:180px">' +
    '<input class="input" id="ci_period" placeholder="2026-12" aria-label="' + ciEsc(ciL("ciPeriod")) + '" style="max-width:110px">' +
    '<input class="input" id="ci_value" placeholder="' + ciEsc(ciL("ciValue")) + '" aria-label="' + ciEsc(ciL("ciValue")) + '" style="max-width:110px">' +
    '<input class="input" id="ci_tsource" placeholder="' + ciEsc(ciL("ciSource")) + '" aria-label="' + ciEsc(ciL("ciSource")) + '" style="max-width:220px">' +
    '<button class="btn btn-primary btn-sm" data-act="ci-add-trend">' + ciEsc(ciL("ciAddTrendBtn")) + "</button></div></section>";

  return head + strip + priceCard + featCard + trendCard + findings + forms + '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + ciEsc(ciL("ciCeiling")) + "</span></div>";
}

function ciVal(sel) { const e = document.querySelector(sel); return e ? String(e.value || "").trim() : ""; }
function ciNum(sel) { const v = ciVal(sel); if (v === "") return ""; const n = Number(v); return isFinite(n) ? n : ""; }
function ciCanWrite() { return !(typeof DB.allow === "function" && !DB.allow("write")); }

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  const act = el.getAttribute("data-act");
  if (act.indexOf("ci-") !== 0) return;
  if (act === "ci-add-competitor") {
    const name = ciVal("#ci_name");
    if (!name) { toast(ciL("ciNeedName"), "err"); return; }
    if (!ciCanWrite()) { toast(ciL("ciRefused"), "err"); return; }
    if (!Array.isArray(DB.data.competitors)) DB.data.competitors = [];
    DB.data.competitors.push({ id: "cmp_" + Date.now().toString(36), name: name, source: ciVal("#ci_csource"), addedAt: new Date().toISOString() });
    DB.flush(); toast(ciL("ciCompetitorAdded"), "ok"); renderPage(); return;
  }
  if (act === "ci-add-offer") {
    const name = ciVal("#ci_offer");
    if (!name) { toast(ciL("ciNeedOfferName"), "err"); return; }
    if (!ciCanWrite()) { toast(ciL("ciRefused"), "err"); return; }
    if (!Array.isArray(DB.data.ciOffers)) DB.data.ciOffers = [];
    const who = ciVal("#ci_who");
    const rec = { id: "of_" + Date.now().toString(36), competitorId: who, name: name, price: ciNum("#ci_price"), features: ciVal("#ci_feats"), source: ciVal("#ci_osource") };
    const same = DB.data.ciOffers.filter(function (o) { return o.name === rec.name && (o.competitorId || "") === (rec.competitorId || ""); })[0];
    if (same) Object.assign(same, rec); else DB.data.ciOffers.push(rec);
    DB.flush(); toast(ciL("ciOfferAdded"), "ok"); renderPage(); return;
  }
  if (act === "ci-add-trend") {
    const metric = ciVal("#ci_metric"), period = ciVal("#ci_period"), value = ciNum("#ci_value");
    if (!metric) { toast(ciL("ciNeedName"), "err"); return; }
    if (!/^\d{4}-\d{2}$/.test(period)) { toast(ciL("ciNeedPeriod"), "err"); return; }
    if (value === "") { toast(ciL("ciNeedValue"), "err"); return; }
    if (!ciCanWrite()) { toast(ciL("ciRefused"), "err"); return; }
    if (!Array.isArray(DB.data.ciTrends)) DB.data.ciTrends = [];
    const same = DB.data.ciTrends.filter(function (t) { return t.metric === metric && t.period === period; })[0];
    const rec = { metric: metric, period: period, value: value, source: ciVal("#ci_tsource") };
    if (same) Object.assign(same, rec); else DB.data.ciTrends.push(rec);
    DB.flush(); toast(ciL("ciTrendAdded"), "ok"); renderPage(); return;
  }
  if (act === "ci-report") {
    const fs = CIX.findings(DB.data).map(function (f) { return ciL("f_" + f.key, f.vars); });
    const html = CIX.report(DB.data, APP.lang, fs);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "nexora-competition-" + new Date().toISOString().slice(0, 10) + ".html";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    toast(ciL("ciReportMade"), "ok"); return;
  }
});
