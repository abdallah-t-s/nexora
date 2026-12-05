/* ---- holdx.js ---- */
const HOLDX = {
  ZERO() {
    return { revenue: 0, outstanding: 0, overdue: 0, expenses: 0, net: 0, customers: 0, openTasks: 0, projects: 0, stock: 0, headcount: 0, records: 0 };
  },
  num(v) { const n = Number(v); return isFinite(n) ? n : 0; },
  sum(list, f) { return (Array.isArray(list) ? list : []).reduce((a, b) => a + HOLDX.num(f(b)), 0); },

  metrics(d, today) {
    if (!d) return HOLDX.ZERO();
    const inv = Array.isArray(d.invoices) ? d.invoices : [];
    const paid = inv.filter((i) => i && i.status === "paid");
    const unpaid = inv.filter((i) => i && i.status !== "paid");
    const revenue = HOLDX.sum(paid, (i) => i.amount);
    const expenses = HOLDX.sum(d.expenses, (e) => e.amount);
    const tasks = Array.isArray(d.tasks) ? d.tasks : [];
    const day = today || "";
    const records = ["customers", "invoices", "expenses", "tasks", "projects", "inventory", "employees"]
      .reduce((a, k) => a + (Array.isArray(d[k]) ? d[k].length : 0), 0);
    return {
      revenue: revenue,
      expenses: expenses,
      net: revenue - expenses,
      outstanding: HOLDX.sum(unpaid, (i) => i.amount),
      overdue: HOLDX.sum(unpaid.filter((i) => i.due && day && i.due < day), (i) => i.amount),
      customers: Array.isArray(d.customers) ? d.customers.length : 0,
      openTasks: tasks.filter((t) => t && t.status !== "done").length,
      projects: Array.isArray(d.projects) ? d.projects.length : 0,
      stock: HOLDX.sum(d.inventory, (i) => HOLDX.num(i.qty) * HOLDX.num(i.cost)),
      headcount: Array.isArray(d.employees) ? d.employees.length : 0,
      records: records
    };
  },

  compute(list, today) {
    const rows = (Array.isArray(list) ? list : []).map((c) => ({
      id: c.id, name: c.name || c.id, nameEn: c.nameEn || c.name || c.id, m: HOLDX.metrics(c.data, today)
    }));
    const totals = HOLDX.ZERO();
    rows.forEach((r) => { Object.keys(totals).forEach((k) => { totals[k] += HOLDX.num(r.m[k]); }); });
    rows.forEach((r) => { r.share = totals.revenue > 0 ? r.m.revenue / totals.revenue : 0; });
    const hhi = rows.reduce((a, r) => a + r.share * r.share, 0);
    const ranked = rows.slice().sort((a, b) => b.m.revenue - a.m.revenue);
    const findings = [];
    rows.forEach((r) => {
      if (r.m.records === 0) findings.push({ code: "empty", id: r.id, n: 0 });
      if (r.m.net < 0) findings.push({ code: "loss", id: r.id, n: Math.abs(r.m.net) });
      if (r.m.revenue === 0 && r.m.expenses > 0) findings.push({ code: "expenseNoRevenue", id: r.id, n: r.m.expenses });
      if (r.m.overdue > 0) findings.push({ code: "overdue", id: r.id, n: r.m.overdue, share: r.m.outstanding > 0 ? r.m.overdue / r.m.outstanding : 0 });
      if (rows.length > 1 && r.m.revenue > 0 && r.share >= 0.6) findings.push({ code: "dominates", id: r.id, share: r.share });
    });
    if (rows.length > 1 && hhi > 0.25) findings.push({ code: "concentrated", hhi: hhi, n: rows.length });
    if (totals.net < 0) findings.push({ code: "holdingLoss", n: Math.abs(totals.net) });
    if (totals.revenue === 0) findings.push({ code: "noRevenue", n: 0 });
    return { rows: rows, totals: totals, hhi: hhi, top: ranked[0] || null, findings: findings };
  }
};
if (typeof module !== "undefined" && module.exports) module.exports = HOLDX;

/* ---- app22.js ---- */
const HD_T = {
  title: ["الشركات القابضة والمجموعة", "Holding & group view"],
  sub: ["نظرة واحدة على كل الشركات اللي على الجهاز: إيراد محصّل ومصروفات وصافي ومستحقات لكل شركة، وإجمالي المجموعة، ونصيب كل شركة، وتركّز الإيراد في شركة واحدة.", "One view over every company on this device: collected revenue, expenses, net and receivables per company, the group total, each company's share, and how concentrated revenue is in one company."],
  revenueL: ["إيراد محصّل", "Revenue collected"],
  expensesL: ["مصروفات", "Expenses"],
  netL: ["الصافي", "Net"],
  overdueL: ["متأخرات", "Overdue"],
  outstandingL: ["مستحقات", "Outstanding"],
  customersL: ["عملاء", "Customers"],
  openTasksL: ["مهام مفتوحة", "Open tasks"],
  projectsL: ["مشروعات", "Projects"],
  stockL: ["قيمة المخزون", "Stock value"],
  headcountL: ["فريق", "Team"],
  companiesL: ["شركات", "Companies"],
  shareL: ["نصيب الإيراد", "Revenue share"],
  groupL: ["إجمالي المجموعة", "Group total"],
  tableL: ["مقارنة الشركات", "Companies compared"],
  concL: ["تركّز الإيراد", "Revenue concentration"],
  hhiL: ["مؤشر التركّز (HHI)", "Concentration index (HHI)"],
  topL: ["أكبر شركة", "Largest company"],
  evenL: ["موزّع بالتساوي", "Spread evenly"],
  concHigh: ["الإيراد متجمّع في شركة واحدة أكتر من اللازم. لو الشركة دي اتأثرت، المجموعة كلها بتتأثر معاها.", "Revenue sits in one company more than is healthy. If that company is hit, the whole group is hit with it."],
  concOk: ["الإيراد موزّع على أكتر من شركة، مفيش شركة واحدة شايلة المجموعة.", "Revenue is spread over more than one company, no single one carries the group."],
  concOne: ["شركة واحدة على الجهاز، فالتركّز مش بيتقاس.", "One company on the device, so concentration is not measured."],
  findingsL: ["ملاحظات محسوبة", "Computed findings"],
  noFindings: ["مفيش حاجة محتاجة انتباه في أرقام المجموعة دلوقتي.", "Nothing in the group numbers needs attention right now."],
  emptyTable: ["مفيش شركات لسه.", "No companies yet."],
  loadingL: ["بيقرا بيانات الشركات من على الجهاز…", "Reading the companies' data from this device…"],
  refreshL: ["حدّث", "Refresh"],
  manageL: ["الشركات", "Companies"],
  activeL: ["المفتوحة", "Open"],
  ceiling: ["الحد الحقيقي: ده تجميع على الجهاز لشركات محفوظة على الجهاز ده. القوائم المجمّعة المحاسبية الحقيقية، والحسابات المشتركة اللي بتفتح الشركة عند أكتر من شخص، وصلاحيات بين الشركات محتاجة سيرفر.", "The real ceiling: this is an on-device roll-up of companies stored on this device. Real consolidated financial statements, shared accounts that open a company for more than one person, and permissions between companies need a server."],
  f_empty: ["شركة من غير أي سجلات.", "A company with no records."],
  f_loss: ["شركة مصروفاتها أكتر من إيرادها المحصّل.", "A company spends more than it collected."],
  f_expenseNoRevenue: ["شركة عليها مصروفات ومفيش فيها إيراد محصّل.", "A company carries expenses with no collected revenue."],
  f_overdue: ["شركة عندها متأخرات من مستحقاتها.", "A company has money past due out of what it is owed."],
  f_dominates: ["شركة واحدة شايلة أغلب إيراد المجموعة.", "One company carries most of the group's revenue."],
  f_concentrated: ["إيراد المجموعة متجمّع في عدد قليل من الشركات.", "The group's revenue sits in a small number of companies."],
  f_holdingLoss: ["المجموعة كلها مصروفاتها أكتر من إيرادها المحصّل.", "The group as a whole spends more than it collected."],
  f_noRevenue: ["مفيش إيراد محصّل في أي شركة، فالنسب مش بتتحسب.", "No collected revenue in any company, so the shares are not computed."]
};
function hd(k) { const v = HD_T[k]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : k; }
function hdNum(n, d) {
  if (n === null || n === undefined || !isFinite(n)) return "—";
  const s = (Number(n) || 0).toFixed(d || 0).split(".");
  s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return s.join(".");
}
function hdPct(v) { return v === null || v === undefined ? "—" : hdNum(v * 100, 0) + "%"; }
function hdBar(v, color) {
  return '<span style="display:block;height:6px;border-radius:3px;background:' + (color || "var(--cyan)") + ";width:" + Math.max(2, Math.min(100, Math.round((v || 0) * 100))) + '%"></span>';
}
function hdName(row) { return APP.lang === "ar" ? row.name : row.nameEn; }

let HD_CACHE = null;
function hdKey() { return (DB.companies || []).map((c) => c.id).join("|"); }
function hdLoad() {
  const key = hdKey();
  const ids = (DB.companies || []).map((c) => c.id);
  Promise.all(ids.map((id) => (typeof DB.readCompanyDataset === "function" ? DB.readCompanyDataset(id).catch(() => null) : Promise.resolve(null))))
    .then((sets) => {
      const data = {};
      ids.forEach((id, i) => { data[id] = sets[i] || null; });
      HD_CACHE = { key: key, data: data };
      if (hdKey() === key) renderPage();
    });
}
function hdList() {
  const cache = (HD_CACHE && HD_CACHE.key === hdKey() && HD_CACHE.data) || {};
  return (DB.companies || []).map((c) => ({
    id: c.id, name: c.name, nameEn: c.nameEn,
    data: c.id === (typeof DB.activeCompany === "function" ? DB.activeCompany() : null) ? DB.data : cache[c.id]
  }));
}

function viewHolding() {
  const head = '<div class="page-head"><div><h1>' + esc(hd("title")) + '</h1><p class="sub">' + esc(hd("sub")) + "</p></div>" +
    '<div class="page-actions">' +
    '<button class="btn btn-ghost" data-act="hd-refresh">' + icon("activity", 15) + esc(hd("refreshL")) + "</button>" +
    '<a class="btn btn-primary" href="#/companies">' + icon("briefcase", 15) + esc(hd("manageL")) + "</a></div></div>";

  if (!HD_CACHE || HD_CACHE.key !== hdKey()) {
    hdLoad();
    return head + '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(hd("loadingL")) + "</span></div>";
  }

  const res = HOLDX.compute(hdList(), todayISO());
  const t2 = res.totals;
  const activeId = typeof DB.activeCompany === "function" ? DB.activeCompany() : null;
  const conc = res.rows.length < 2 ? hd("concOne") : res.hhi > 0.25 ? hd("concHigh") : hd("concOk");

  const tiles = '<div class="grid g3" style="gap:12px">' +
    '<div class="kpi"><div class="kpi-label">' + esc(hd("revenueL")) + '</div><div class="kpi-val num">' + esc(hdNum(t2.revenue, 0)) + '</div><div class="kpi-foot"><span>' + esc(hd("groupL")) + "</span></div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(hd("expensesL")) + '</div><div class="kpi-val num">' + esc(hdNum(t2.expenses, 0)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(hd("netL")) + '</div><div class="kpi-val num" style="color:' + (t2.net < 0 ? "var(--danger)" : "var(--ok)") + '">' + esc(hdNum(t2.net, 0)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(hd("overdueL")) + '</div><div class="kpi-val num">' + esc(hdNum(t2.overdue, 0)) + '</div><div class="kpi-foot"><span>' + esc(hdNum(t2.outstanding, 0) + " " + hd("outstandingL")) + "</span></div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(hd("customersL")) + '</div><div class="kpi-val num">' + esc(hdNum(t2.customers, 0)) + '</div><div class="kpi-foot"><span>' + esc(hdNum(t2.openTasks, 0) + " " + hd("openTasksL")) + "</span></div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(hd("companiesL")) + '</div><div class="kpi-val num">' + esc(hdNum(res.rows.length, 0)) + '</div><div class="kpi-foot"><span>' + esc(hdNum(t2.headcount, 0) + " " + hd("headcountL")) + "</span></div></div></div>";

  const rows = res.rows.length ? res.rows.map((r) => {
    const isActive = r.id === activeId;
    return "<tr><td>" + (isActive ? '<bdi><b>' + esc(hdName(r)) + "</b></bdi> " + '<span class="badge b-muted">' + esc(hd("activeL")) + "</span>" : "<bdi>" + esc(hdName(r)) + "</bdi>") +
      '</td><td style="text-align:end">' + esc(hdNum(r.m.revenue, 0)) +
      '</td><td style="text-align:end">' + esc(hdNum(r.m.expenses, 0)) +
      '</td><td style="text-align:end;color:' + (r.m.net < 0 ? "var(--danger)" : "inherit") + '">' + esc(hdNum(r.m.net, 0)) +
      '</td><td style="width:150px"><span class="small">' + esc(hdPct(r.share)) + "</span>" + hdBar(r.share) +
      '</td><td style="text-align:end">' + esc(hdNum(r.m.customers, 0)) +
      '</td><td style="text-align:end">' + esc(hdNum(r.m.openTasks, 0)) +
      '</td><td style="text-align:end">' + esc(hdNum(r.m.overdue, 0)) + "</td></tr>";
  }).join("") : '<tr><td colspan="8" class="muted small">' + esc(hd("emptyTable")) + "</td></tr>";
  const totalRow = res.rows.length ? '<tr style="font-weight:600;border-top:1px solid var(--line)"><td>' + esc(hd("groupL")) +
    '</td><td style="text-align:end">' + esc(hdNum(t2.revenue, 0)) + '</td><td style="text-align:end">' + esc(hdNum(t2.expenses, 0)) +
    '</td><td style="text-align:end;color:' + (t2.net < 0 ? "var(--danger)" : "inherit") + '">' + esc(hdNum(t2.net, 0)) +
    '</td><td class="small muted">' + esc(hdPct(res.rows.length ? 1 : 0)) + '</td><td style="text-align:end">' + esc(hdNum(t2.customers, 0)) +
    '</td><td style="text-align:end">' + esc(hdNum(t2.openTasks, 0)) + '</td><td style="text-align:end">' + esc(hdNum(t2.overdue, 0)) + "</td></tr>" : "";

  const tableCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(hd("tableL")) + "</b>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(hd("companiesL")) + '</th><th style="text-align:end">' + esc(hd("revenueL")) +
    '</th><th style="text-align:end">' + esc(hd("expensesL")) + '</th><th style="text-align:end">' + esc(hd("netL")) + '</th><th>' + esc(hd("shareL")) +
    '</th><th style="text-align:end">' + esc(hd("customersL")) + '</th><th style="text-align:end">' + esc(hd("openTasksL")) +
    '</th><th style="text-align:end">' + esc(hd("overdueL")) + "</th></tr></thead><tbody>" + rows + totalRow + "</tbody></table></div></section>";

  const concCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(hd("concL")) + "</b>" +
    '<div class="row" style="gap:26px;flex-wrap:wrap;margin-top:10px">' +
    '<div><div class="small muted">' + esc(hd("hhiL")) + '</div><div class="num" style="font-size:20px">' + esc(res.rows.length > 1 ? hdNum(res.hhi, 2) : "—") + "</div></div>" +
    '<div><div class="small muted">' + esc(hd("topL")) + '</div><div style="font-size:15px"><bdi>' + esc(res.top ? hdName(res.top) : "—") + "</bdi> " + esc(res.top && res.rows.length > 1 ? hdPct(res.top.share) : "") + "</div></div>" +
    "</div>" + '<p class="small" style="margin:10px 0 0;color:var(--text-soft)">' + esc(conc) + "</p></section>";

  const nameOf = (id) => { const r = res.rows.find((x) => x.id === id); return r ? hdName(r) : id; };
  const findings = res.findings.length ? res.findings.map((f) =>
    '<div class="row" style="gap:8px;align-items:flex-start;padding:6px 0"><span style="color:var(--warn);margin-top:2px">' + icon("zap", 14) + '</span><span class="small">' +
    esc(hd("f_" + f.code)) + (f.id ? ' <b><bdi>' + esc(nameOf(f.id)) + "</bdi></b>" : "") +
    (f.n ? " <b>" + esc(hdNum(f.n, 0)) + "</b>" : "") + (f.share ? " " + esc(hdPct(f.share)) : "") + (f.code === "concentrated" ? " " + esc(hdNum(f.hhi, 2)) : "") + "</span></div>").join("")
    : '<div class="small muted">' + esc(hd("noFindings")) + "</div>";
  const findCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(hd("findingsL")) + "</b>" + findings + "</section>";

  const ceiling = '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(hd("ceiling")) + "</span></div>";
  return head + tiles + tableCard + concCard + findCard + ceiling;
}

document.addEventListener("click", function (e) {
  const btn = e.target && e.target.closest ? e.target.closest("[data-act='hd-refresh']") : null;
  if (!btn) return;
  e.preventDefault();
  HD_CACHE = null;
  renderPage();
});
