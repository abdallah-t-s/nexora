/* ---- gbix.js ---- */
const GBIX = (function () {
  function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
  function has(v) { return v !== "" && v !== null && v !== undefined && v !== false && isFinite(Number(v)); }

  function markets(d) { return (d && Array.isArray(d.markets) ? d.markets : []).filter((m) => m && m.id); }
  function periods(d) { return (d && Array.isArray(d.marketPeriods) ? d.marketPeriods : []).filter((p) => p && p.marketId && p.period); }

  function forMarket(d, id) {
    return periods(d).filter((p) => p.marketId === id).sort((a, b) => String(a.period).localeCompare(String(b.period)));
  }
  function latest(d, id) { const list = forMarket(d, id); return list.length ? list[list.length - 1] : null; }
  function previous(d, id) { const list = forMarket(d, id); return list.length > 1 ? list[list.length - 2] : null; }

  function row(d, m) {
    const p = latest(d, m.id), prev = previous(d, m.id);
    const revenue = p && has(p.revenue) ? num(p.revenue) : null;
    const cost = p && has(p.cost) ? num(p.cost) : null;
    const margin = revenue !== null && cost !== null ? revenue - cost : null;
    const marginPct = margin !== null && revenue ? margin / revenue : null;
    const customers = p && has(p.customers) ? num(p.customers) : null;
    const pipeline = p && has(p.pipeline) ? num(p.pipeline) : null;
    const perCustomer = revenue !== null && customers ? revenue / customers : null;
    const prevRevenue = prev && has(prev.revenue) ? num(prev.revenue) : null;
    const growth = revenue !== null && prevRevenue !== null && prevRevenue !== 0 ? (revenue - prevRevenue) / prevRevenue : null;
    return {
      id: m.id, name: String(m.name || ""), region: String(m.region || ""), currency: String(m.currency || ""),
      status: String(m.status || "active"), period: p ? String(p.period) : "",
      revenue: revenue, cost: cost, margin: margin, marginPct: marginPct, customers: customers,
      pipeline: pipeline, perCustomer: perCustomer, prevRevenue: prevRevenue, growth: growth,
      count: forMarket(d, m.id).length
    };
  }

  function rows(d) { return markets(d).map((m) => row(d, m)); }

  function sum(list, k) {
    const vals = list.map((r) => r[k]).filter((v) => v !== null);
    return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
  }

  function totals(rs) {
    const list = Array.isArray(rs) ? rs : [];
    const revenue = sum(list, "revenue"), cost = sum(list, "cost");
    const margin = revenue !== null && cost !== null ? revenue - cost : null;
    return {
      markets: list.length,
      withData: list.filter((r) => r.revenue !== null).length,
      revenue: revenue, cost: cost, margin: margin,
      marginPct: margin !== null && revenue ? margin / revenue : null,
      customers: sum(list, "customers"), pipeline: sum(list, "pipeline"),
      growth: (function () {
        const now = sum(list, "revenue"), before = sum(list, "prevRevenue");
        return now !== null && before !== null && before !== 0 ? (now - before) / before : null;
      })()
    };
  }

  function shares(rs) {
    const list = Array.isArray(rs) ? rs : [];
    const t = totals(list).revenue;
    return list.map((r) => ({ id: r.id, name: r.name, revenue: r.revenue, share: t && r.revenue !== null ? r.revenue / t : null }));
  }

  function hhi(rs) {
    const list = (Array.isArray(rs) ? rs : []).filter((r) => r.revenue !== null && r.revenue > 0);
    const t = list.reduce((a, r) => a + r.revenue, 0);
    if (!list.length || !t) return null;
    return Math.round(list.reduce((a, r) => a + Math.pow(r.revenue / t, 2), 0) * 10000);
  }

  function regions(rs) {
    const list = Array.isArray(rs) ? rs : [];
    const names = [];
    list.forEach((r) => { const k = r.region || ""; if (names.indexOf(k) < 0) names.push(k); });
    const t = totals(list).revenue;
    return names.map((k) => {
      const mine = list.filter((r) => (r.region || "") === k);
      const tt = totals(mine);
      return {
        region: k, markets: mine.length, revenue: tt.revenue, cost: tt.cost, margin: tt.margin,
        marginPct: tt.marginPct, customers: tt.customers, pipeline: tt.pipeline, growth: tt.growth,
        share: t && tt.revenue !== null ? tt.revenue / t : null
      };
    }).sort((a, b) => (b.revenue === null ? -1 : b.revenue) - (a.revenue === null ? -1 : a.revenue));
  }

  function trend(d, id, count) {
    const list = forMarket(d, id).slice(-(count || 6));
    return list.map((p) => {
      const revenue = has(p.revenue) ? num(p.revenue) : null;
      const cost = has(p.cost) ? num(p.cost) : null;
      return { period: String(p.period), revenue: revenue, margin: revenue !== null && cost !== null ? revenue - cost : null };
    });
  }

  function score(r, t) {
    const parts = [];
    if (r.growth !== null) parts.push({ k: "growth", w: 40, v: Math.max(0, Math.min(1, (r.growth + 0.2) / 0.4)) });
    if (r.marginPct !== null) parts.push({ k: "margin", w: 30, v: Math.max(0, Math.min(1, r.marginPct / 0.5)) });
    if (r.pipeline !== null && r.revenue) parts.push({ k: "pipeline", w: 20, v: Math.max(0, Math.min(1, r.pipeline / r.revenue)) });
    if (r.revenue !== null && t && t.revenue) parts.push({ k: "size", w: 10, v: Math.min(1, (r.revenue / t.revenue) * 3) });
    if (!parts.length) return { value: null, used: 0, of: 4 };
    const wsum = parts.reduce((a, p) => a + p.w, 0);
    return { value: Math.round((parts.reduce((a, p) => a + p.v * p.w, 0) / wsum) * 100), used: parts.length, of: 4 };
  }

  function findings(d) {
    const rs = rows(d), t = totals(rs), out = [];
    const withData = rs.filter((r) => r.revenue !== null);
    if (!rs.length) return [{ key: "noMarkets", vars: {} }];
    if (!withData.length) return [{ key: "noRecords", vars: { markets: rs.length } }];

    const best = withData.filter((r) => r.marginPct !== null).sort((a, b) => b.marginPct - a.marginPct)[0];
    if (best) out.push({ key: "bestMargin", vars: { market: best.name, pct: Math.round(best.marginPct * 1000) / 10 } });
    const worst = withData.filter((r) => r.margin !== null && r.margin < 0).sort((a, b) => a.margin - b.margin)[0];
    if (worst) out.push({ key: "negativeMargin", vars: { market: worst.name, amount: Math.round(worst.margin) } });
    const fast = withData.filter((r) => r.growth !== null).sort((a, b) => b.growth - a.growth)[0];
    if (fast && fast.growth > 0) out.push({ key: "fastestGrowth", vars: { market: fast.name, pct: Math.round(fast.growth * 1000) / 10 } });
    const slow = withData.filter((r) => r.growth !== null).sort((a, b) => a.growth - b.growth)[0];
    if (slow && slow.growth < 0) out.push({ key: "shrinking", vars: { market: slow.name, pct: Math.round(Math.abs(slow.growth) * 1000) / 10 } });

    const h = hhi(withData);
    if (h !== null) out.push({ key: "concentration", vars: { hhi: h, markets: withData.length } });
    const top = shares(withData).filter((s) => s.share !== null).sort((a, b) => b.share - a.share)[0];
    if (top && top.share !== null) out.push({ key: "topMarket", vars: { market: top.name, pct: Math.round(top.share * 1000) / 10 } });

    const empty = rs.filter((r) => r.count === 0);
    if (empty.length) out.push({ key: "noPeriods", vars: { n: empty.length, names: empty.map((r) => r.name).join("، ") } });
    const single = rs.filter((r) => r.count === 1);
    if (single.length) out.push({ key: "onePeriod", vars: { n: single.length } });
    const pipe = withData.filter((r) => r.pipeline !== null && r.revenue !== null && r.pipeline > r.revenue * 3);
    if (pipe.length) out.push({ key: "bigPipeline", vars: { n: pipe.length, market: pipe[0].name, times: Math.round((pipe[0].pipeline / pipe[0].revenue) * 10) / 10 } });
    const exploring = rs.filter((r) => r.status === "exploring" && r.revenue !== null && r.revenue > 0);
    if (exploring.length) out.push({ key: "exploringHasRevenue", vars: { market: exploring[0].name } });
    return out;
  }

  const REPORT_L = {
    title: ["تحليل الأسواق والمناطق", "Markets and regions analysis"],
    made: ["اتعمل في", "Made at"],
    market: ["السوق", "Market"], region: ["المنطقة", "Region"], period: ["الفترة", "Period"],
    revenue: ["الإيراد", "Revenue"], cost: ["التكلفة", "Cost"], margin: ["الهامش", "Margin"],
    marginPct: ["نسبة الهامش", "Margin %"], growth: ["النمو", "Growth"],
    score: ["درجة الفرصة", "Opportunity"],
    total: ["الإجمالي", "Total"], noRecord: ["من غير سجل", "No record"],
    findingsL: ["اللي السجلات بتقوله", "What the records say"],
    ceiling: ["الأرقام دي من السجلات اللي على الجهاز. بيانات الأسواق والاتجاهات الاقتصادية من برّه المنصة ومحدش بيسحبها هنا لوحده.", "These figures come from the records on this device. Market data and economic trends come from outside the platform and nothing here pulls them in on its own."]
  };
  function rl(k, lang) { const v = REPORT_L[k]; return v ? (lang === "ar" ? v[0] : v[1]) : k; }

  function esc(s) { return String(s === null || s === undefined ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

  function report(d, lang, findingsText) {
    const L = lang === "ar" ? "ar" : "en";
    const rs = rows(d), t = totals(rs);
    const money = (v) => (v === null || v === undefined ? rl("noRecord", L) : Math.round(v).toLocaleString("en-US"));
    const pct = (v) => (v === null || v === undefined ? rl("noRecord", L) : (Math.round(v * 1000) / 10) + "%");
    const rowsHtml = rs.map((r) => {
      const s = score(r, t);
      return "<tr><td>" + esc(r.name) + "</td><td>" + esc(r.region) + "</td><td>" + esc(r.period) + "</td><td>" + money(r.revenue) +
        "</td><td>" + money(r.cost) + "</td><td>" + money(r.margin) + "</td><td>" + pct(r.marginPct) + "</td><td>" + pct(r.growth) +
        "</td><td>" + (s.value === null ? rl("noRecord", L) : s.value + "/100") + "</td></tr>";
    }).join("");
    const fHtml = (findingsText || []).map((x) => "<li>" + esc(x) + "</li>").join("");
    return "<!doctype html><html lang=\"" + L + "\" dir=\"" + (L === "ar" ? "rtl" : "ltr") + "\"><head><meta charset=\"utf-8\"><title>" +
      esc(rl("title", L)) + "</title><style>body{font:14px/1.6 system-ui,Segoe UI,Arial;margin:24px;color:#12203a}h1{font-size:20px}table{border-collapse:collapse;width:100%;margin:14px 0}th,td{border:1px solid #cfd8e6;padding:6px 8px;text-align:start;font-size:13px}th{background:#eef3fb}.muted{color:#5a6b85;font-size:12px}</style></head><body><h1>" +
      esc(rl("title", L)) + "</h1><div class=\"muted\">" + esc(rl("made", L)) + " " + esc(new Date().toISOString().slice(0, 16).replace("T", " ")) + "</div><table><thead><tr><th>" +
      [rl("market", L), rl("region", L), rl("period", L), rl("revenue", L), rl("cost", L), rl("margin", L), rl("marginPct", L), rl("growth", L), rl("score", L)].map(esc).join("</th><th>") +
      "</th></tr></thead><tbody>" + rowsHtml + "<tr><th>" + esc(rl("total", L)) + "</th><th></th><th></th><th>" + money(t.revenue) + "</th><th>" + money(t.cost) + "</th><th>" + money(t.margin) +
      "</th><th>" + pct(t.marginPct) + "</th><th>" + pct(t.growth) + "</th><th></th></tr></tbody></table>" +
      (fHtml ? "<h2>" + esc(rl("findingsL", L)) + "</h2><ul>" + fHtml + "</ul>" : "") +
      "<p class=\"muted\">" + esc(rl("ceiling", L)) + "</p></body></html>";
  }

  function stats(d) { return { markets: markets(d).length, periods: periods(d).length, regions: regions(rows(d)).length }; }

  return {
    markets: markets, periods: periods, forMarket: forMarket, latest: latest, previous: previous,
    row: row, rows: rows, totals: totals, shares: shares, hhi: hhi, regions: regions, trend: trend,
    score: score, findings: findings, report: report, stats: stats
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = GBIX;

/* ---- app.globalbi.js ---- */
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
