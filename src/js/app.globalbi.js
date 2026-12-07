/* ==========================================================================
   Module 9.14 on screen - global business intelligence.
   The arithmetic lives in gbix.js, which the node tests run too. This file
   draws the markets, the regions, the opportunity score, the findings, the
   entry forms and the report.
   ========================================================================== */
if (typeof I18N !== "undefined") {
  const GBI_NOTE = {
    ar: "تحليل الأسواق من سجلاتك: إيراد كل سوق وتكلفته وهامشه، حركته على الفترات، نصيب كل منطقة من الإجمالي وتركّز العمل على سوق واحد أو اتنين، درجة فرصة لكل سوق بتقول على كام جزء اتحسبت، وتقرير ينزل كملف. الحد الحقيقي: بيانات السوق نفسها — حجم السوق ونموه والاتجاهات الاقتصادية والمنافسين — من برّه المنصة وبتتسجل هنا كأرقام إنت اللي بتدخلها بمصدرها.",
    en: "Market analysis from your records: each market's revenue, cost and margin, how it moved across periods, each region's share of the total, how concentrated the business is, an opportunity score per market that says how many parts of itself it could use, and a report that downloads as a file. The real ceiling: the market data itself - market size, growth, economic trends and competitors - comes from outside the platform and is entered here as figures you supply, with their source."
  };
  Object.keys(GBI_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.globalbi"] = GBI_NOTE[lang]; });
}

const GBI_T = {
  gbiTitle: ["الأسواق والتوسع الدولي", "Markets & global business intelligence"],
  gbiSub: ["إيراد كل سوق وتكلفته وهامشه وحركته، نصيب كل منطقة، وتركّز العمل — كلها من سجلاتك على الجهاز.", "Each market's revenue, cost, margin and movement, each region's share, and how concentrated the business is - all from your records on this device."],
  gbiMarkets: ["سوق", "markets"], gbiMarket: ["السوق", "Market"],
  gbiMarketsRecorded: ["أسواق مسجلة", "Markets recorded"], gbiOfMarkets: ["من {n} سوق", "of {n} markets"], gbiRevenue: ["الإيراد", "Revenue"], gbiMargin: ["الهامش", "Margin"],
  gbiMarginPct: ["نسبة الهامش", "Margin %"], gbiGrowth: ["النمو", "Growth"], gbiShare: ["النصيب", "Share"],
  gbiScore: ["درجة الفرصة", "Opportunity"], gbiRegion: ["المنطقة", "Region"], gbiPeriod: ["الفترة", "Period"],
  gbiCustomers: ["العملاء", "Customers"], gbiPipeline: ["خط الأنابيب", "Pipeline"],
  gbiNoRecord: ["من غير سجل", "No record"],
  gbiEmpty: ["مفيش أسواق لسه. ضيف أول سوق من النموذج تحت، وبعدها سجّل فترته الأولى وكل الأرقام فوق هتتحسب منها.", "No markets yet. Add the first market in the form below, then record its first period and every figure above is computed from it."],
  gbiTable: ["الأسواق", "Markets"], gbiTableHint: ["آخر فترة مسجلة لكل سوق، والمقارنة بالفترة اللي قبلها.", "The newest period recorded for each market, compared with the one before it."],
  gbiRegions: ["المناطق", "Regions"], gbiRegionsHint: ["مجموع الأسواق في كل منطقة، ونصيبها من إجمالي الإيراد.", "The markets in each region added up, and its share of the total revenue."],
  gbiFindings: ["اللي السجلات بتقوله", "What the records say"],
  gbiTrend: ["حركة الأسواق", "How the markets moved"],
  gbiTrendHint: ["آخر ٦ فترات مسجلة لكل سوق. العمود اللي مش موجود معناه إن الفترة دي مش مسجلة، مش صفر.", "The last 6 periods recorded for each market. A missing bar means that period was not recorded, not that it was zero."],
  gbiAddMarket: ["ضيف سوق", "Add a market"], gbiName: ["اسم السوق", "Market name"],
  gbiStatus: ["الحالة", "Status"], gbiActive: ["شغال", "Active"], gbiExploring: ["بنستكشفه", "Exploring"], gbiPaused: ["واقف", "Paused"],
  gbiAddMarketBtn: ["أضف السوق", "Add the market"], gbiMarketAdded: ["اتضاف السوق.", "The market was added."],
  gbiNeedName: ["اكتب اسم السوق.", "Write the market's name."],
  gbiAddPeriod: ["سجّل فترة", "Record a period"],
  gbiAddPeriodHint: ["فترة واحدة لكل سوق في الشهر. سيب اللي مش عندك فاضي — الرقم اللي مش مسجل مش بيتحسب صفر.", "One period per market per month. Leave what you do not have empty - a figure that was never recorded is not counted as zero."],
  gbiAddPeriodBtn: ["أضف السجل", "Add the record"], gbiPeriodAdded: ["اتضاف سجل الفترة.", "The period was added."],
  gbiNeedMarket: ["اختار سوق الأول.", "Choose a market first."], gbiNeedPeriod: ["اكتب الفترة بصيغة سنة-شهر.", "Write the period as year-month."],
  gbiRefused: ["الدور الحالي مش مسموحله بالكتابة.", "The current role is not allowed to write."],
  gbiReport: ["نزّل التقرير", "Download the report"], gbiReportMade: ["التقرير اتنزل.", "The report downloaded."],
  gbiCeiling: ["الحد الحقيقي: بيانات السوق نفسها — حجمه ونموه والاتجاهات الاقتصادية والمنافسين — من برّه المنصة، واللي هنا إنه بيحسب من الأرقام اللي إنت مسجلها ومابيدّعيش إنه قرا السوق.", "The real ceiling: the market data itself - its size, growth, economic trends and competitors - comes from outside the platform. What is real here is that every figure is computed from the numbers you record, and it never claims to have read the market."],
  f_noMarkets: ["مفيش أسواق مسجلة، فمفيش حاجة تتقال.", "No markets are recorded, so there is nothing to say."],
  f_noRecords: ["{markets} سوق مسجل من غير أي فترة مسجلة.", "{markets} markets are recorded with no period recorded at all."],
  f_bestMargin: ["أعلى هامش عند {market}: {pct}%.", "The best margin is {market} at {pct}%."],
  f_negativeMargin: ["{market} بيخسر: الهامش {amount}- في آخر فترة.", "{market} is losing money: the margin was -{amount} in its last period."],
  f_fastestGrowth: ["أسرع نمو عند {market}: {pct}% عن الفترة اللي قبلها.", "The fastest growth is {market}, {pct}% up on the period before."],
  f_shrinking: ["{market} نزل {pct}% عن الفترة اللي قبلها.", "{market} fell {pct}% against the period before."],
  f_concentration: ["تركّز العمل {hhi} على {markets} سوق (10,000 معناها سوق واحد واخد كل حاجة).", "Concentration is {hhi} across {markets} markets (10,000 means one market holds everything)."],
  f_topMarket: ["{market} لوحده {pct}% من الإيراد.", "{market} alone is {pct}% of the revenue."],
  f_noPeriods: ["{n} سوق من غير فترات مسجلة: {names}.", "Markets with no period recorded ({n}): {names}."],
  f_onePeriod: ["{n} سوق عنده فترة واحدة، فمفيش مقارنة لسه.", "Markets with a single period, so nothing to compare yet: {n}."],
  f_bigPipeline: ["{market} عنده خط أنابيب {times} أضعاف إيراده، و{n} سوق كده.", "{market} has pipeline {times} times its revenue, and {n} markets are like that."],
  f_exploringHasRevenue: ["{market} لسه «بنستكشفه» لكن بقى له إيراد.", "{market} is still marked exploring but already has revenue."]
};
function gbiL(k, vars) {
  const v = GBI_T[k];
  let s = v ? (APP.lang === "ar" ? v[0] : v[1]) : k;
  if (vars) Object.keys(vars).forEach(function (key) { s = s.split("{" + key + "}").join(String(vars[key])); });
  return s;
}
function gbiEsc(s) { return String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function gbiIso(s) { return "<bdi>" + gbiEsc(s) + "</bdi>"; }
function gbiMoney(v) { return v === null || v === undefined ? '<span class="muted">' + gbiL("gbiNoRecord") + "</span>" : "<bdi>" + Math.round(v).toLocaleString("en-US") + "</bdi>"; }
function gbiPct(v) { return v === null || v === undefined ? '<span class="muted">' + gbiL("gbiNoRecord") + "</span>" : "<bdi>" + (Math.round(v * 1000) / 10) + "%</bdi>"; }

function viewGlobalBI() {
  const rs = GBIX.rows(DB.data), t = GBIX.totals(rs), regs = GBIX.regions(rs);
  const head = '<div class="page-head"><div><h1>' + gbiEsc(gbiL("gbiTitle")) + '</h1><p class="sub">' + gbiEsc(gbiL("gbiSub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="gbi-report">' + icon("download", 15) + gbiEsc(gbiL("gbiReport")) + "</button></div></div>";
  const kpi = function (label, value, sub) {
    return '<div class="kpi"><div class="kpi-label">' + gbiEsc(label) + '</div><div class="kpi-val">' + value + "</div>" + (sub ? '<div class="kpi-foot">' + sub + "</div>" : "") + "</div>";
  };
  const strip = '<div class="grid g4" style="gap:10px;margin-top:4px">' +
    kpi(gbiL("gbiRevenue"), gbiMoney(t.revenue)) +
    kpi(gbiL("gbiMarginPct"), gbiPct(t.marginPct)) +
    kpi(gbiL("gbiGrowth"), gbiPct(t.growth)) +
    kpi(gbiL("gbiMarketsRecorded"), "<bdi>" + t.withData + "</bdi>", '<span class="small muted">' + gbiEsc(gbiL("gbiOfMarkets", { n: t.markets })) + "</span>") + "</div>";

  const tableRows = rs.map(function (r) {
    const s = GBIX.score(r, t);
    return "<tr><td>" + gbiIso(r.name) + '</td><td class="small">' + gbiIso(r.region || "-") + '</td><td class="small">' + gbiIso(r.period || "-") + "</td><td>" + gbiMoney(r.revenue) +
      "</td><td>" + gbiMoney(r.margin) + "</td><td>" + gbiPct(r.marginPct) + "</td><td>" + gbiPct(r.growth) + "</td><td>" +
      (s.value === null ? '<span class="muted">' + gbiL("gbiNoRecord") + "</span>" : "<bdi>" + s.value + "</bdi>") + "</td></tr>";
  }).join("");
  const table = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + gbiEsc(gbiL("gbiTable")) + '</b><div class="small muted" style="margin:6px 0 10px">' + gbiEsc(gbiL("gbiTableHint")) + "</div>" +
    (rs.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + gbiEsc(gbiL("gbiMarket")) + "</th><th>" + gbiEsc(gbiL("gbiRegion")) + "</th><th>" + gbiEsc(gbiL("gbiPeriod")) + "</th><th>" + gbiEsc(gbiL("gbiRevenue")) + "</th><th>" + gbiEsc(gbiL("gbiMargin")) + "</th><th>" + gbiEsc(gbiL("gbiMarginPct")) + "</th><th>" + gbiEsc(gbiL("gbiGrowth")) + "</th><th>" + gbiEsc(gbiL("gbiScore")) + "</th></tr></thead><tbody>" + tableRows + "</tbody></table></div>" : '<div class="small muted">' + gbiEsc(gbiL("gbiEmpty")) + "</div>") + "</section>";

  const regionCards = regs.length ? '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + gbiEsc(gbiL("gbiRegions")) + '</b><div class="small muted" style="margin:6px 0 10px">' + gbiEsc(gbiL("gbiRegionsHint")) + '</div><div class="grid g3" style="gap:10px">' +
    regs.map(function (g) {
      return '<div class="card" style="padding:12px"><div class="card-title">' + gbiIso(g.region || "—") + '</div><div class="small muted">' + gbiEsc(gbiL("gbiMarkets")) + ": <bdi>" + g.markets + "</bdi></div><div style=\"margin-top:6px\">" + gbiMoney(g.revenue) + '</div><div class="small">' + gbiL("gbiShare") + ": " + gbiPct(g.share) + '</div><div class="small">' + gbiL("gbiMarginPct") + ": " + gbiPct(g.marginPct) + "</div></div>";
    }).join("") + "</div></section>" : "";

  const trendRows = rs.filter(function (r) { return r.count > 0; }).map(function (r) {
    const pts = GBIX.trend(DB.data, r.id, 6);
    const max = Math.max.apply(null, pts.map(function (p) { return p.revenue === null ? 0 : p.revenue; }).concat([1]));
    const bars = pts.map(function (p) {
      const h = p.revenue === null ? 0 : Math.max(4, Math.round((p.revenue / max) * 46));
      const tip = p.period + ": " + (p.revenue === null ? gbiL("gbiNoRecord") : Math.round(p.revenue).toLocaleString("en-US"));
      return '<span title="' + gbiEsc(tip) + '" style="display:inline-flex;flex-direction:column;align-items:center;gap:3px;margin-inline-end:6px">' +
        '<span style="display:block;width:16px;height:' + h + 'px;border-radius:3px;background:' + (p.margin !== null && p.margin < 0 ? "var(--danger,#c0392b)" : "var(--brand,#2a6df4)") + '"></span>' +
        '<span class="small muted" style="font-size:10px"><bdi>' + gbiEsc(p.period.slice(2)) + "</bdi></span></span>";
    }).join("");
    return '<div style="margin-top:10px"><div class="small"><bdi>' + gbiEsc(r.name) + '</bdi></div><div style="margin-top:4px;display:flex;align-items:flex-end">' + bars + "</div></div>";
  }).join("");
  const movement = trendRows ? '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + gbiEsc(gbiL("gbiTrend")) + '</b><div class="small muted" style="margin:6px 0 4px">' + gbiEsc(gbiL("gbiTrendHint")) + "</div>" + trendRows + "</section>" : "";

  const fs = GBIX.findings(DB.data);
  const findings = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + gbiEsc(gbiL("gbiFindings")) + '</b><ul class="small" style="margin:8px 0 0;padding-inline-start:18px">' +
    fs.map(function (f) { return "<li>" + gbiEsc(gbiL("f_" + f.key, f.vars)) + "</li>"; }).join("") + "</ul></section>";

  const opts = rs.map(function (r) { return '<option value="' + gbiEsc(r.id) + '">' + gbiEsc(r.name) + "</option>"; }).join("");
  const forms = '<div class="grid g2" style="gap:12px;margin-top:14px">' +
    '<section class="card" style="padding:14px"><b style="font-size:13px">' + gbiEsc(gbiL("gbiAddMarket")) + "</b>" +
    '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><input class="input" id="gbi_name" placeholder="' + gbiEsc(gbiL("gbiName")) + '" aria-label="' + gbiEsc(gbiL("gbiName")) + '" style="max-width:200px">' +
    '<input class="input" id="gbi_region" placeholder="' + gbiEsc(gbiL("gbiRegion")) + '" aria-label="' + gbiEsc(gbiL("gbiRegion")) + '" style="max-width:150px">' +
    '<select class="input" id="gbi_status" aria-label="' + gbiEsc(gbiL("gbiStatus")) + '" style="max-width:150px"><option value="active">' + gbiEsc(gbiL("gbiActive")) + '</option><option value="exploring">' + gbiEsc(gbiL("gbiExploring")) + '</option><option value="paused">' + gbiEsc(gbiL("gbiPaused")) + "</option></select></div>" +
    '<button class="btn btn-primary btn-sm" data-act="gbi-add-market" style="margin-top:10px">' + gbiEsc(gbiL("gbiAddMarketBtn")) + "</button></section>" +
    '<section class="card" style="padding:14px"><b style="font-size:13px">' + gbiEsc(gbiL("gbiAddPeriod")) + '</b><div class="small muted" style="margin:6px 0 8px">' + gbiEsc(gbiL("gbiAddPeriodHint")) + "</div>" +
    '<div class="row" style="gap:8px;flex-wrap:wrap"><select class="input" id="gbi_market" aria-label="' + gbiEsc(gbiL("gbiMarkets")) + '" style="max-width:170px">' + (opts || '<option value="">—</option>') + "</select>" +
    '<input class="input" id="gbi_period" placeholder="2026-12" aria-label="' + gbiEsc(gbiL("gbiPeriod")) + '" style="max-width:110px">' +
    '<input class="input" id="gbi_rev" placeholder="' + gbiEsc(gbiL("gbiRevenue")) + '" aria-label="' + gbiEsc(gbiL("gbiRevenue")) + '" style="max-width:110px">' +
    '<input class="input" id="gbi_cost" placeholder="' + gbiEsc(gbiL("gbiMargin")) + '" aria-label="' + gbiEsc(gbiL("gbiMargin")) + '" style="max-width:110px">' +
    '<input class="input" id="gbi_cust" placeholder="' + gbiEsc(gbiL("gbiCustomers")) + '" aria-label="' + gbiEsc(gbiL("gbiCustomers")) + '" style="max-width:100px">' +
    '<input class="input" id="gbi_pipe" placeholder="' + gbiEsc(gbiL("gbiPipeline")) + '" aria-label="' + gbiEsc(gbiL("gbiPipeline")) + '" style="max-width:120px"></div>' +
    '<button class="btn btn-primary btn-sm" data-act="gbi-add-period" style="margin-top:10px">' + gbiEsc(gbiL("gbiAddPeriodBtn")) + "</button></section></div>";

  return head + strip + table + movement + regionCards + findings + forms + '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + gbiEsc(gbiL("gbiCeiling")) + "</span></div>";
}

function gbiVal(sel) { const e = document.querySelector(sel); return e ? String(e.value || "").trim() : ""; }
function gbiNum(sel) { const v = gbiVal(sel); if (v === "") return ""; const n = Number(v); return isFinite(n) ? n : ""; }

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  const act = el.getAttribute("data-act");
  if (act.indexOf("gbi-") !== 0) return;
  if (act === "gbi-add-market") {
    const name = gbiVal("#gbi_name");
    if (!name) { toast(gbiL("gbiNeedName"), "err"); return; }
    if (typeof DB.allow === "function" && !DB.allow("write")) { toast(gbiL("gbiRefused"), "err"); return; }
    const rec = { id: "mk_" + Date.now().toString(36), name: name, region: gbiVal("#gbi_region"), status: gbiVal("#gbi_status") || "active", createdAt: new Date().toISOString() };
    if (!Array.isArray(DB.data.markets)) DB.data.markets = [];
    DB.data.markets.push(rec); DB.flush();
    toast(gbiL("gbiMarketAdded"), "ok"); renderPage(); return;
  }
  if (act === "gbi-add-period") {
    const mid = gbiVal("#gbi_market"), period = gbiVal("#gbi_period");
    if (!mid) { toast(gbiL("gbiNeedMarket"), "err"); return; }
    if (!/^\d{4}-\d{2}$/.test(period)) { toast(gbiL("gbiNeedPeriod"), "err"); return; }
    if (typeof DB.allow === "function" && !DB.allow("write")) { toast(gbiL("gbiRefused"), "err"); return; }
    if (!Array.isArray(DB.data.marketPeriods)) DB.data.marketPeriods = [];
    const existing = DB.data.marketPeriods.filter(function (p) { return p.marketId === mid && p.period === period; })[0];
    const rec = { marketId: mid, period: period, revenue: gbiNum("#gbi_rev"), cost: gbiNum("#gbi_cost"), customers: gbiNum("#gbi_cust"), pipeline: gbiNum("#gbi_pipe") };
    if (existing) { Object.assign(existing, rec); } else { DB.data.marketPeriods.push(rec); }
    DB.flush(); toast(gbiL("gbiPeriodAdded"), "ok"); renderPage(); return;
  }
  if (act === "gbi-report") {
    const fs = GBIX.findings(DB.data).map(function (f) { return gbiL("f_" + f.key, f.vars); });
    const html = GBIX.report(DB.data, APP.lang, fs);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "nexora-markets-" + new Date().toISOString().slice(0, 10) + ".html";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    toast(gbiL("gbiReportMade"), "ok"); return;
  }
});
