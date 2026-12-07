/* ============================================================================
   NEXORA competitive intelligence (module 9.8).
   Pure arithmetic over what the user records about competitors: their prices,
   their features, the market trends they read, and where our own offer stands
   against them. Nothing here touches the DOM and nothing here invents a figure:
   a competitor with no price recorded is named as having none, a comparison
   needs two prices before it says anything, and every figure keeps the source
   the user typed beside it.
   ========================================================================== */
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

  /* Every offer name that carries at least one price, ours included. */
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

  /* One offer name: our price, every competitor's price with its source, the
     cheapest and dearest, the median, our index against that median (100 = the
     middle of the market) and the gap to the cheapest competitor. A name with no
     competitor price gets an index of null rather than 0. */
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

  /* The feature comparison for one offer name: what we carry that they do not,
     and what they carry that we do not, with the competitors named. */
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

  /* One metric over time: the points in period order, the move from the first to
     the last, and the source of the newest point. */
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

  /* What the records say, each finding carrying the name and the figure behind it. */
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
