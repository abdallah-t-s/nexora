/* ---- cix.js ---- */
const CIX = (function () {
  function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
  function has(v) { return v !== "" && v !== null && v !== undefined && v !== false && isFinite(Number(v)); }
  function list(v) { return String(v === null || v === undefined ? "" : v).split(/[,،;\n]/).map((x) => x.trim()).filter((x) => x); }

  function competitors(d) { return (d && Array.isArray(d.competitors) ? d.competitors : []).filter((c) => c && c.id); }
  function offers(d) { return (d && Array.isArray(d.ciOffers) ? d.ciOffers : []).filter((o) => o && o.name); }
  function trends(d) { return (d && Array.isArray(d.ciTrends) ? d.ciTrends : []).filter((t) => t && t.metric && t.period); }
  function nameOf(d, id) { const c = competitors(d).filter((x) => x.id === id)[0]; return c ? String(c.name || "") : ""; }
  function mine(d) { return offers(d).filter((o) => !o.competitorId); }
  function theirs(d) { return offers(d).filter((o) => !!o.competitorId); }

  function names(d) {
    const out = [];
    offers(d).forEach((o) => { if (out.indexOf(String(o.name)) < 0) out.push(String(o.name)); });
    return out;
  }

  function median(vals) {
    const s = vals.slice().sort((a, b) => a - b);
    if (!s.length) return null;
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  function priceRow(d, name) {
    const all = offers(d).filter((o) => String(o.name) === String(name));
    const own = all.filter((o) => !o.competitorId && has(o.price))[0] || null;
    const comp = all.filter((o) => !!o.competitorId && has(o.price))
      .map((o) => ({ id: o.competitorId, who: nameOf(d, o.competitorId), price: num(o.price), source: String(o.source || ""), unit: String(o.unit || "") }))
      .sort((a, b) => a.price - b.price);
    const prices = comp.map((c) => c.price);
    const med = median(prices);
    const myPrice = own ? num(own.price) : null;
    return {
      name: String(name),
      mine: myPrice,
      mineSource: own ? String(own.source || "") : "",
      list: comp,
      count: comp.length,
      cheapest: comp.length ? comp[0] : null,
      dearest: comp.length ? comp[comp.length - 1] : null,
      median: med,
      index: myPrice !== null && med ? (myPrice / med) * 100 : null,
      gapToCheapest: myPrice !== null && comp.length ? (myPrice - comp[0].price) / comp[0].price : null,
      undercut: myPrice !== null && comp.length ? comp[0].price < myPrice : false
    };
  }
  function priceRows(d) { return names(d).map((n) => priceRow(d, n)).filter((r) => r.mine !== null || r.count > 0); }

  function featureRow(d, name) {
    const all = offers(d).filter((o) => String(o.name) === String(name));
    const own = all.filter((o) => !o.competitorId)[0] || null;
    const ownF = own ? list(own.features) : [];
    const comp = all.filter((o) => !!o.competitorId).map((o) => ({ who: nameOf(d, o.competitorId), features: list(o.features) }));
    const every = [];
    ownF.forEach((f) => { if (every.indexOf(f) < 0) every.push(f); });
    comp.forEach((c) => c.features.forEach((f) => { if (every.indexOf(f) < 0) every.push(f); }));
    const rows = every.map((f) => {
      const have = ownF.indexOf(f) > -1;
      const who = comp.filter((c) => c.features.indexOf(f) > -1).map((c) => c.who);
      return { feature: f, mine: have, competitors: who, count: who.length };
    });
    return {
      name: String(name), rows: rows,
      missing: rows.filter((r) => !r.mine && r.count > 0),
      unique: rows.filter((r) => r.mine && r.count === 0),
      shared: rows.filter((r) => r.mine && r.count > 0),
      competitors: comp.length
    };
  }
  function featureRows(d) { return names(d).map((n) => featureRow(d, n)).filter((r) => r.rows.length); }

  function trendRow(d, metric) {
    const pts = trends(d).filter((t) => String(t.metric) === String(metric) && has(t.value))
      .map((t) => ({ period: String(t.period), value: num(t.value), source: String(t.source || "") }))
      .sort((a, b) => a.period.localeCompare(b.period));
    const first = pts.length ? pts[0] : null, last = pts.length ? pts[pts.length - 1] : null;
    const change = pts.length > 1 && first && last && first.value !== 0 ? (last.value - first.value) / first.value : null;
    return {
      metric: String(metric), points: pts, from: first ? first.period : "", to: last ? last.period : "",
      firstValue: first ? first.value : null, lastValue: last ? last.value : null,
      change: change, direction: change === null ? null : change > 0.0001 ? "up" : change < -0.0001 ? "down" : "flat",
      source: last ? last.source : ""
    };
  }
  function trendRows(d) {
    const out = [];
    trends(d).forEach((t) => { const m = String(t.metric); if (out.indexOf(m) < 0) out.push(m); });
    return out.map((m) => trendRow(d, m)).filter((r) => r.points.length);
  }

  function findings(d) {
    const cs = competitors(d), out = [];
    if (!cs.length) return [{ key: "noCompetitors", vars: {} }];
    const rows = priceRows(d), frs = featureRows(d), trs = trendRows(d);
    const withPrices = rows.filter((r) => r.count > 0);
    if (!withPrices.length) return [{ key: "noPrices", vars: { n: cs.length } }];

    const under = withPrices.filter((r) => r.undercut).sort((a, b) => b.gapToCheapest - a.gapToCheapest)[0];
    if (under) out.push({ key: "undercut", vars: { who: under.cheapest.who, name: under.name, pct: Math.round(Math.abs(under.gapToCheapest) * 1000) / 10 } });
    const lowest = withPrices.filter((r) => r.cheapest).sort((a, b) => a.cheapest.price - b.cheapest.price)[0];
    if (lowest) out.push({ key: "cheapest", vars: { who: lowest.cheapest.who, name: lowest.name, price: Math.round(lowest.cheapest.price), mine: lowest.mine === null ? null : Math.round(lowest.mine) } });
    const idx = withPrices.filter((r) => r.index !== null).sort((a, b) => b.index - a.index)[0];
    if (idx) out.push({ key: "priceIndex", vars: { name: idx.name, pct: Math.round(idx.index), median: Math.round(idx.median) } });
    const missing = frs.filter((f) => f.missing.length).sort((a, b) => b.missing[0].count - a.missing[0].count)[0];
    if (missing) out.push({ key: "missingFeature", vars: { feature: missing.missing[0].feature, who: missing.missing[0].competitors.join("، "), n: missing.missing[0].count, name: missing.name } });
    const uniq = frs.filter((f) => f.unique.length)[0];
    if (uniq) out.push({ key: "uniqueFeature", vars: { feature: uniq.unique[0].feature, name: uniq.name } });
    const up = trs.filter((t) => t.direction === "up").sort((a, b) => b.change - a.change)[0];
    if (up) out.push({ key: "trendUp", vars: { metric: up.metric, pct: Math.round(up.change * 1000) / 10, from: up.from, to: up.to } });
    const down = trs.filter((t) => t.direction === "down").sort((a, b) => a.change - b.change)[0];
    if (down) out.push({ key: "trendDown", vars: { metric: down.metric, pct: Math.round(Math.abs(down.change) * 1000) / 10, from: down.from, to: down.to } });
    const blank = cs.filter((c) => !String(c.source || "").trim());
    if (blank.length) out.push({ key: "noSource", vars: { n: blank.length, names: blank.map((c) => String(c.name || "")).join("، ") } });
    return out;
  }

  const L = {
    title: ["تقرير المنافسة", "Competitive report"],
    made: ["اتعمل في", "Made at"],
    offer: ["العرض", "Offer"], mine: ["سعرنا", "Our price"], cheapest: ["أرخص منافس", "Cheapest competitor"],
    who: ["مين", "Who"], median: ["الوسيط", "Median"], index: ["موقعنا من السوق", "Our index"],
    feature: ["الميزة", "Feature"], weHave: ["عندنا", "We have"], theyHave: ["عند المنافسين", "Competitors have"],
    metric: ["المؤشر", "Metric"], from: ["من", "From"], to: ["إلى", "To"], change: ["التغير", "Change"],
    source: ["المصدر", "Source"], noRecord: ["من غير سجل", "No record"], yes: ["آه", "Yes"], no: ["لأ", "No"],
    findingsL: ["اللي السجلات بتقوله", "What the records say"],
    ceiling: ["كل رقم هنا إنت اللي سجلته ومعاه مصدره. بيانات المنافسين وأبحاث السوق من برّه المنصة ومحدش بيسحبها هنا لوحده، والمنصة مابتدّعيش إنها قرأت السوق.", "Every figure here is one you recorded, with its source. Competitor data and market research come from outside the platform and nothing here pulls them in on its own, and it never claims to have read the market."]
  };
  function rl(k, lang) { const v = L[k]; return v ? (lang === "ar" ? v[0] : v[1]) : k; }
  function esc(s) { return String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

  function report(d, lang, findingsText) {
    const lg = lang === "ar" ? "ar" : "en";
    const rows = priceRows(d), frs = featureRows(d), trs = trendRows(d);
    const money = (v) => (v === null || v === undefined ? rl("noRecord", lg) : Math.round(v).toLocaleString("en-US"));
    const pct = (v) => (v === null || v === undefined ? rl("noRecord", lg) : (Math.round(v * 1000) / 10) + "%");
    const priceHtml = rows.map((r) => "<tr><td>" + esc(r.name) + "</td><td>" + money(r.mine) + "</td><td>" + (r.cheapest ? esc(r.cheapest.who) : rl("noRecord", lg)) +
      "</td><td>" + (r.cheapest ? money(r.cheapest.price) : rl("noRecord", lg)) + "</td><td>" + money(r.median) + "</td><td>" + (r.index === null ? rl("noRecord", lg) : Math.round(r.index)) +
      "</td><td>" + esc(r.mineSource || (r.cheapest ? r.cheapest.source : "")) + "</td></tr>").join("");
    const featHtml = frs.map((f) => f.rows.map((x) => "<tr><td>" + esc(f.name) + "</td><td>" + esc(x.feature) + "</td><td>" + (x.mine ? rl("yes", lg) : rl("no", lg)) +
      "</td><td>" + esc(x.competitors.join("، ")) + "</td></tr>").join("")).join("");
    const trendHtml = trs.map((t) => "<tr><td>" + esc(t.metric) + "</td><td>" + esc(t.from) + "</td><td>" + esc(t.to) + "</td><td>" + money(t.firstValue) + "</td><td>" + money(t.lastValue) +
      "</td><td>" + pct(t.change) + "</td><td>" + esc(t.source) + "</td></tr>").join("");
    const fHtml = (findingsText || []).map((x) => "<li>" + esc(x) + "</li>").join("");
    const table = (heads, body) => body ? "<table><thead><tr>" + heads.map((h) => "<th>" + esc(h) + "</th>").join("") + "</tr></thead><tbody>" + body + "</tbody></table>" : "";
    return "<!doctype html><html lang=\"" + lg + "\" dir=\"" + (lg === "ar" ? "rtl" : "ltr") + "\"><head><meta charset=\"utf-8\"><title>" + esc(rl("title", lg)) +
      "</title><style>body{font:14px/1.6 system-ui,Segoe UI,Arial;margin:24px;color:#12203a}h1{font-size:20px}h2{font-size:16px;margin-top:22px}table{border-collapse:collapse;width:100%;margin:12px 0}th,td{border:1px solid #cfd8e6;padding:6px 8px;text-align:start;font-size:13px}th{background:#eef3fb}.muted{color:#5a6b85;font-size:12px}</style></head><body><h1>" +
      esc(rl("title", lg)) + "</h1><div class=\"muted\">" + esc(rl("made", lg)) + " " + esc(new Date().toISOString().slice(0, 16).replace("T", " ")) + "</div>" +
      table([rl("offer", lg), rl("mine", lg), rl("who", lg), rl("cheapest", lg), rl("median", lg), rl("index", lg), rl("source", lg)], priceHtml) +
      table([rl("offer", lg), rl("feature", lg), rl("weHave", lg), rl("theyHave", lg)], featHtml) +
      table([rl("metric", lg), rl("from", lg), rl("to", lg), "A", "B", rl("change", lg), rl("source", lg)], trendHtml) +
      (fHtml ? "<h2>" + esc(rl("findingsL", lg)) + "</h2><ul>" + fHtml + "</ul>" : "") +
      "<p class=\"muted\">" + esc(rl("ceiling", lg)) + "</p></body></html>";
  }

  function stats(d) {
    return { competitors: competitors(d).length, offers: offers(d).length, names: names(d).length, trends: trendRows(d).length };
  }

  return {
    competitors: competitors, offers: offers, trends: trends, mine: mine, theirs: theirs, names: names,
    priceRow: priceRow, priceRows: priceRows, featureRow: featureRow, featureRows: featureRows,
    trendRow: trendRow, trendRows: trendRows, findings: findings, report: report, stats: stats, median: median
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = CIX;

/* ---- app.competitive.js ---- */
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
