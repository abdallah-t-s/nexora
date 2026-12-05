/* ==========================================================================
   NEXORA holding rules (module 9.15). Pure functions over several company
   datasets that already live on this device: no DOM, no storage, no network.
   The screen only formats what this returns, and the tests call it directly.
   ========================================================================== */
const HOLDX = {
  ZERO() {
    return { revenue: 0, outstanding: 0, overdue: 0, expenses: 0, net: 0, customers: 0, openTasks: 0, projects: 0, stock: 0, headcount: 0, records: 0 };
  },
  num(v) { const n = Number(v); return isFinite(n) ? n : 0; },
  sum(list, f) { return (Array.isArray(list) ? list : []).reduce((a, b) => a + HOLDX.num(f(b)), 0); },

  /* One company's numbers, from its own records only. Revenue counts invoices that are
     paid, so it is money actually collected; overdue is unpaid money past its due date. */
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

  /* The consolidated view: one row per company, the holding totals, each company's share
     of collected revenue, and a concentration index over those shares (HHI, 1 / n when even,
     1 when one company is everything). Findings name what is wrong, never a verdict alone. */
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
