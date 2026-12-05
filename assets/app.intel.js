/* ---- intel.js ---- */
/* ---- Customer intelligence: RFM scoring, churn risk, concentration --------
   Pure functions over customers and invoices. No DOM, no storage: the same
   numbers can run in a test or behind an API later. Recency is days since the
   customer's newest invoice, frequency is how many invoices they have,
   monetary is what they were billed in total. */
function rfmQuintiles(values, higherIsBetter) {
  const sorted = values.slice().sort(function (a, b) { return a - b; });
  return function (v) {
    const below = sorted.filter(function (x) { return x < v; }).length;
    const same = sorted.filter(function (x) { return x === v; }).length;
    const pos = (below + same / 2) / Math.max(1, sorted.length);
    const q = Math.max(1, Math.min(5, Math.ceil(pos * 5)));
    return higherIsBetter ? q : 6 - q;
  };
}

const RFM_RULES = [
  { id: "champions", test: function (s) { return s.r >= 4 && s.f >= 4 && s.m >= 3; } },
  { id: "loyal", test: function (s) { return s.f >= 4 && s.r >= 3; } },
  { id: "new", test: function (s) { return s.r >= 5 && s.f <= 1; } },
  { id: "potential", test: function (s) { return s.r >= 4 && s.f <= 2; } },
  { id: "at_risk", test: function (s) { return s.r <= 2 && s.f >= 3; } },
  { id: "hibernating", test: function (s) { return s.r <= 2 && s.m >= 3; } },
  { id: "lost", test: function (s) { return s.r <= 2 && s.f <= 2; } }
];
function rfmSegment(s) {
  for (let i = 0; i < RFM_RULES.length; i++) if (RFM_RULES[i].test(s)) return RFM_RULES[i].id;
  return "needs_attention";
}

/* Churn risk 0-100: how long they have been quiet against their own buying
   rhythm, whether their spending fell over the last half year, and how much of
   what they owe is already overdue. */
function churnRisk(row, asOfISO) {
  const asOf = parseISODate(asOfISO || todayISO());
  const inv = (row.invoices || []).filter(function (i) { return i.issue; });
  const issues = inv.map(function (i) { return i.issue; }).sort();
  let gap = 90;
  if (issues.length >= 2) {
    const span = (parseISODate(issues[issues.length - 1]) - parseISODate(issues[0])) / 864e5;
    gap = Math.max(15, Math.round(span / (issues.length - 1)));
  }
  const rec = Math.min(1, row.recency / (gap * 3));
  const sum = function (list) { return list.reduce(function (s, i) { return s + Number(i.amount || 0); }, 0); };
  const daysAgo = function (i) { return (asOf - parseISODate(i.issue)) / 864e5; };
  const recent = sum(inv.filter(function (i) { return daysAgo(i) <= 180; }));
  const prev = sum(inv.filter(function (i) { const d = daysAgo(i); return d > 180 && d <= 360; }));
  const drop = prev > 0 ? Math.max(0, Math.min(1, (prev - recent) / prev)) : (recent > 0 ? 0 : 1);
  const todayISOv = asOfISO || todayISO();
  const overdue = sum(inv.filter(function (i) { return i.status !== "paid" && i.due && i.due < todayISOv; }));
  const od = Math.min(1, overdue / Math.max(1, row.monetary));
  const score = Math.round(55 * rec + 25 * drop + 20 * od);
  return {
    score: score, band: score >= 70 ? "high" : score >= 40 ? "medium" : "low",
    gap: gap, drop: Math.round(drop * 100), overdueShare: Math.round(od * 100)
  };
}

function rfmTable(customers, invoices, asOfISO) {
  const asOf = asOfISO || todayISO();
  const base = (customers || []).map(function (c) {
    const inv = (invoices || []).filter(function (i) { return i.customer === c.name; });
    const issues = inv.map(function (i) { return i.issue; }).filter(Boolean).sort();
    const last = issues.length ? issues[issues.length - 1] : (c.since || asOf);
    const recency = Math.max(0, Math.round((parseISODate(asOf) - parseISODate(last)) / 864e5));
    const monetary = inv.reduce(function (s, i) { return s + Number(i.amount || 0); }, 0);
    return { customer: c, name: c.name, recency: recency, frequency: inv.length, monetary: monetary, last: last, invoices: inv };
  });
  const R = rfmQuintiles(base.map(function (b) { return b.recency; }), false);
  const F = rfmQuintiles(base.map(function (b) { return b.frequency; }), true);
  const M = rfmQuintiles(base.map(function (b) { return b.monetary; }), true);
  return base.map(function (b) {
    b.r = R(b.recency); b.f = F(b.frequency); b.m = M(b.monetary);
    b.rfm = "" + b.r + b.f + b.m;
    if (b.frequency === 0) {
      /* no invoices means no buying history: nothing to score, nothing to lose */
      b.r = 1; b.f = 1; b.m = 1; b.rfm = "111"; b.segment = "no_history";
      b.churn = { score: 0, band: "none", gap: 0, drop: 0, overdueShare: 0 };
    } else {
      b.segment = rfmSegment(b);
      b.churn = churnRisk(b, asOf);
    }
    return b;
  });
}

function customerIntel(customers, invoices, asOfISO) {
  const rows = rfmTable(customers, invoices, asOfISO).sort(function (a, b) { return b.monetary - a.monetary; });
  const billed = rows.reduce(function (s, r) { return s + r.monetary; }, 0);
  const segments = {}, churn = { none: 0, low: 0, medium: 0, high: 0 };
  rows.forEach(function (r) {
    segments[r.segment] = (segments[r.segment] || 0) + 1;
    churn[r.churn.band] += 1;
  });
  const shares = rows.map(function (r) { return billed ? r.monetary / billed : 0; }).sort(function (a, b) { return b - a; });
  const hhi = Math.round(shares.reduce(function (s, x) { return s + x * x; }, 0) * 10000);
  return {
    rows: rows, segments: segments, churn: churn, billed: billed, count: rows.length,
    top1: shares.length ? shares[0] : 0,
    top5: shares.slice(0, 5).reduce(function (s, x) { return s + x; }, 0),
    hhi: hhi,
    atRiskValue: rows.filter(function (r) { return r.churn.band === "high"; }).reduce(function (s, r) { return s + r.monetary; }, 0),
    active90: rows.filter(function (r) { return r.frequency > 0 && r.recency <= 90; }).length
  };
}

/* ---- app9.js ---- */
/* ==========================================================================
   NEXORA customer intelligence — RFM scoring, churn risk and concentration,
   computed from the customer list and the invoice history. Loaded as its own
   bundle (assets/app.intel.js); the maths lives in domain.js so it can be
   tested without a DOM and moved to a server unchanged.
   ========================================================================== */

const INTEL_I18N = {
  ar: {
    "nav.intel": "ذكاء العملاء",
    "intel.title": "ذكاء العملاء", "intel.sub": "تقييم RFM لكل عميل من فواتيره، درجة خطر فقدان، وتركّز الإيراد.",
    "intel.k.customers": "عملاء", "intel.k.customers_foot": "عندهم فواتير أو سجل شراء",
    "intel.k.active": "نشطين آخر ٩٠ يوم", "intel.k.active_foot": "آخر فاتورة خلال ٩٠ يوم",
    "intel.k.atrisk": "إيراد معرّض للفقدان", "intel.k.atrisk_foot": "مجموع مبيعات العملاء بخطر عالي",
    "intel.k.conc": "تركّز أكبر ٥ عملاء", "intel.k.conc_foot": "نسبتهم من إجمالي الفواتير",
    "intel.seg": "توزيع الشرائح", "intel.seg_sub": "شريحة لكل عميل من درجة R و F و M.",
    "intel.conc": "التركّز", "intel.conc_sub": "الاعتماد على قلّة من العملاء خطر في حد ذاته.",
    "intel.top1": "أكبر عميل", "intel.top5": "أكبر ٥ عملاء", "intel.hhi": "مؤشر التركّز HHI",
    "intel.hhi_foot": "فوق ٢٥٠٠ يعني تركّز عالي",
    "intel.churn": "خطر فقدان العملاء", "intel.churn_sub": "مرتب بالدرجة: مدة السكون مقابل إيقاع الشراء، تراجع الصرف، والمتأخرات.",
    "intel.col.cust": "العميل", "intel.col.rec": "آخر شراء (يوم)", "intel.col.freq": "عدد الفواتير",
    "intel.col.mon": "إجمالي الفواتير", "intel.col.rfm": "RFM", "intel.col.seg": "الشريحة",
    "intel.col.churn": "خطر الفقدان", "intel.empty": "مفيش عملاء أو فواتير لسه",
    "intel.seg.champions": "أبطال", "intel.seg.loyal": "مخلصين", "intel.seg.new": "جديد",
    "intel.seg.potential": "واعد", "intel.seg.at_risk": "معرّض للفقدان", "intel.seg.hibernating": "نايم",
    "intel.seg.lost": "مفقود", "intel.seg.no_history": "بدون فواتير", "intel.band.none": "—", "intel.seg.needs_attention": "محتاج متابعة",
    "intel.band.low": "منخفض", "intel.band.medium": "متوسط", "intel.band.high": "عالي",
    "note.intel": "الحساب كله في المتصفح من فواتيرك وعملائك: شرائح RFM، درجة خطر الفقدان، والتركّز. التنبيه التلقائي لما عميل يسكت أو يتراجع محتاج سيرفر."
  },
  en: {
    "nav.intel": "Customer intel",
    "intel.title": "Customer intelligence", "intel.sub": "An RFM score for every customer from their invoices, a churn risk score, and revenue concentration.",
    "intel.k.customers": "Customers", "intel.k.customers_foot": "With invoices or a buying history",
    "intel.k.active": "Active in 90 days", "intel.k.active_foot": "Newest invoice within 90 days",
    "intel.k.atrisk": "Revenue at risk", "intel.k.atrisk_foot": "Billed to customers with high churn risk",
    "intel.k.conc": "Top 5 concentration", "intel.k.conc_foot": "Their share of everything billed",
    "intel.seg": "Segment spread", "intel.seg_sub": "One segment per customer, from the R, F and M scores.",
    "intel.conc": "Concentration", "intel.conc_sub": "Depending on a few customers is a risk on its own.",
    "intel.top1": "Biggest customer", "intel.top5": "Top 5 customers", "intel.hhi": "HHI concentration",
    "intel.hhi_foot": "Above 2,500 means high concentration",
    "intel.churn": "Churn risk", "intel.churn_sub": "Ordered by score: silence against their own buying rhythm, falling spend, and overdue money.",
    "intel.col.cust": "Customer", "intel.col.rec": "Last order (days)", "intel.col.freq": "Invoices",
    "intel.col.mon": "Billed", "intel.col.rfm": "RFM", "intel.col.seg": "Segment",
    "intel.col.churn": "Churn risk", "intel.empty": "No customers or invoices yet",
    "intel.seg.champions": "Champions", "intel.seg.loyal": "Loyal", "intel.seg.new": "New",
    "intel.seg.potential": "Potential", "intel.seg.at_risk": "At risk", "intel.seg.hibernating": "Hibernating",
    "intel.seg.lost": "Lost", "intel.seg.no_history": "No invoices", "intel.band.none": "n/a", "intel.seg.needs_attention": "Needs attention",
    "intel.band.low": "Low", "intel.band.medium": "Medium", "intel.band.high": "High",
    "note.intel": "All of it is computed in this browser from your own customers and invoices: RFM segments, a churn score, and concentration. Automatic alerts when a customer goes quiet or spends less need a server."
  }
};
if (typeof I18N !== "undefined") {
  Object.keys(INTEL_I18N).forEach(function (lang) {
    if (I18N[lang]) Object.keys(INTEL_I18N[lang]).forEach(function (k) { I18N[lang][k] = INTEL_I18N[lang][k]; });
  });
}

const INTEL_CHURN_BADGE = { none: "b-muted", high: "b-danger", medium: "b-warn", low: "b-ok" };

function viewIntel() {
  const d = DB.data;
  const intel = customerIntel(d.customers || [], d.invoices || []);
  const head = '<div class="page-head"><div><h1>' + esc(t("intel.title")) + '</h1><p class="sub">' + esc(t("intel.sub")) + "</p></div></div>";

  const kpis = '<div class="kpis">' +
    kpi(t("intel.k.customers"), String(intel.count), t("intel.k.customers_foot")) +
    kpi(t("intel.k.active"), String(intel.active90), t("intel.k.active_foot")) +
    kpi(t("intel.k.atrisk"), fmtMoney(intel.atRiskValue), t("intel.k.atrisk_foot")) +
    kpi(t("intel.k.conc"), Math.round(intel.top5 * 100) + "%", t("intel.k.conc_foot")) + "</div>";

  const segKeys = Object.keys(intel.segments).sort(function (a, b) { return intel.segments[b] - intel.segments[a]; });
  const segRows = segKeys.map(function (k) {
    return { label: t("intel.seg." + k), value: intel.segments[k], display: String(intel.segments[k]) };
  });
  const segCard = segRows.length
    ? hbarList(segRows)
    : '<p class="small muted">' + esc(t("intel.empty")) + "</p>";

  const concRows = [
    { label: t("intel.top1"), display: Math.round(intel.top1 * 100) + "%" },
    { label: t("intel.top5"), display: Math.round(intel.top5 * 100) + "%" },
    { label: t("intel.hhi"), display: String(intel.hhi) }
  ];
  const conc = '<div class="stack" style="gap:9px">' + concRows.map(function (r) {
    return '<div class="row-between" style="border-top:1px solid var(--line);padding:8px 0"><span class="small">' + esc(r.label) + '</span><b class="num">' + esc(r.display) + "</b></div>";
  }).join("") + '<p class="small muted">' + esc(t("intel.hhi_foot")) + "</p></div>";

  const rows = intel.rows.length ? intel.rows.map(function (r) {
    return "<tr><td><div style=\"font-weight:600\">" + esc(pick(r.customer, "name")) + "</div>" +
      '<div class="small muted">' + esc(t("intel.seg." + r.segment)) + "</div></td>" +
      '<td class="num">' + r.recency + "</td>" +
      '<td class="num">' + r.frequency + "</td>" +
      '<td class="num">' + esc(fmtMoney(r.monetary)) + "</td>" +
      '<td class="num">' + esc(r.rfm) + "</td>" +
      "<td>" + badge(t("intel.seg." + r.segment), r.segment === "champions" || r.segment === "loyal" ? "b-ok" : r.segment === "at_risk" || r.segment === "lost" ? "b-danger" : r.segment === "no_history" ? "b-muted" : "b-cyan") + "</td>" +
      "<td>" + badge(r.churn.band === "none" ? t("intel.band.none") : t("intel.band." + r.churn.band) + " · " + r.churn.score, INTEL_CHURN_BADGE[r.churn.band]) + "</td></tr>";
  }).join("") : "";

  const table = intel.rows.length
    ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(t("intel.col.cust")) + "</th><th>" + esc(t("intel.col.rec")) + "</th><th>" + esc(t("intel.col.freq")) + "</th><th>" + esc(t("intel.col.mon")) + "</th><th>" + esc(t("intel.col.rfm")) + "</th><th>" + esc(t("intel.col.seg")) + "</th><th>" + esc(t("intel.col.churn")) + "</th></tr></thead><tbody>" + rows + "</tbody></table></div>"
    : emptyState(t("intel.empty"), t("intel.sub"), "users");

  return head + kpis +
    '<div class="grid g2" style="align-items:start">' +
    card(t("intel.seg"), t("intel.seg_sub"), segCard) +
    card(t("intel.conc"), t("intel.conc_sub"), conc) +
    "</div>" +
    '<div style="margin-top:16px">' + card(t("intel.churn"), t("intel.churn_sub"), table) + "</div>";
}
