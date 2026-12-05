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
