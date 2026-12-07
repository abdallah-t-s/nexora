/* ============================================================================
   NEXORA global business intelligence (module 9.14).
   Pure arithmetic over the markets and the periods the user records: what each
   market earns, what it costs, how it moved, which region carries the business,
   and how concentrated it is. Nothing here touches the DOM and nothing here
   invents a figure: a market with no record is named as having no record, not
   counted as zero, and a comparison needs two periods before it says anything.
   ========================================================================== */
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

  /* Herfindahl-Hirschman over the markets that have revenue: 10,000 is one market
     holding everything, near 0 is an even split. Null when nothing is recorded. */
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

  /* An opportunity score, and it says how much of itself it could use: growth 40,
     margin 30, pipeline against revenue 20, size against the whole book 10. A
     market missing an input loses that part instead of being scored as if it were
     zero, and a market with no input at all gets no score. */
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
