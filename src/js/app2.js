/* ============ NEXORA app part 2: finance, HR, inventory ============ */
function viewFinance(sub) {
  const d = DB.data; const today = todayISO();
  const tab = sub === "expenses" ? "expenses" : sub === "cash" ? "cash" : "invoices";
  const paid = d.invoices.filter((i) => i.status === "paid");
  const collected = paid.reduce((a, b) => a + Number(b.amount || 0), 0);
  const receivable = d.invoices.filter((i) => i.status === "sent" || i.status === "overdue").reduce((a, b) => a + Number(b.amount || 0), 0);
  const expTotal = d.expenses.reduce((a, b) => a + Number(b.amount || 0), 0);
  const { months, rev, exp } = moneySeries();

  const head = '<div class="page-head"><div><h1>' + esc(t("fin.title")) + '</h1><p class="sub">' + esc(t("fin.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-ghost" data-act="new" data-schema="expenses">' + icon("plus", 15) + esc(t("fin.new_expense")) + "</button>" +
    '<button class="btn btn-primary" data-act="new" data-schema="invoices">' + icon("plus", 15) + esc(t("fin.new_invoice")) + "</button></div></div>" +
    '<div class="kpis" style="margin-bottom:16px">' +
      kpi(t("fin.collected"), fmtMoney(collected, true), L(paid.length + " فاتورة", paid.length + " invoices")) +
      kpi(t("fin.receivable"), fmtMoney(receivable, true), L("مرسلة وغير مسددة", "sent and unpaid")) +
      kpi(t("fin.expenses_total"), fmtMoney(expTotal, true), L(d.expenses.length + " مصروف", d.expenses.length + " entries")) +
      kpi(t("fin.net"), fmtMoney(collected - expTotal, true), L("محصّل − مصروفات", "collected − expenses")) +
    "</div>";

  const tabs = '<div class="tabs" style="margin-bottom:16px">' +
    [["invoices", "fin.tab.invoices"], ["expenses", "fin.tab.expenses"], ["cash", "fin.tab.cash"]].map((x) =>
      '<a class="tab' + (tab === x[0] ? " is-active" : "") + '" href="#/finance/' + x[0] + '">' + esc(t(x[1])) + "</a>").join("") + "</div>";

  if (tab === "invoices") {
    const rows = d.invoices.slice().sort((a, b) => (b.issue || "").localeCompare(a.issue || ""));
    const body = dataTable([
      { label: t("fin.f.number"), render: (r) => '<div class="cell-main num">' + esc(r.number) + "</div><div class=\"cell-sub\">" + esc(fmtDate(r.issue)) + "</div>" },
      { label: t("fin.f.customer"), render: (r) => esc(dn(r.customer)) },
      { label: t("fin.f.due"), render: (r) => '<span class="small' + (r.status !== "paid" && r.due < today ? " trend-down" : " muted") + '">' + esc(fmtDate(r.due)) + "</span>" },
      { label: t("fin.f.amount"), align: "end", render: (r) => '<span class="num">' + fmtMoney(r.amount) + "</span>" },
      { label: t("fin.f.status"), render: (r) => {
          const s = r.status !== "paid" && r.due < today ? "overdue" : r.status;
          return badge(t("fin.inv." + s), INV_BADGE[s]);
        } },
      { label: t("common.actions"), align: "end", render: (r) =>
        '<div class="t-actions">' + (r.status !== "paid" ? '<button class="btn btn-sm btn-ghost" data-act="pay" data-id="' + r.id + '">' + esc(t("fin.mark_paid")) + "</button>" : "") +
        '<button class="btn-quiet" data-act="edit" data-schema="invoices" data-id="' + r.id + '" aria-label="' + esc(t("common.edit")) + '" title="' + esc(t("common.edit")) + '">' + icon("edit", 15) + "</button>" +
        '<button class="btn-quiet" data-act="del" data-schema="invoices" data-id="' + r.id + '" aria-label="' + esc(t("common.delete")) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 15) + "</button></div>" }
    ], rows, { empty: t("fin.empty_inv"), icon: "wallet" });
    return head + tabs + '<div class="card card-tight">' + body + "</div>";
  }

  if (tab === "expenses") {
    const rows = d.expenses.slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    const byCat = Object.keys(EXP_CATS).map((c) => ({ label: L(EXP_CATS[c].ar, EXP_CATS[c].en), value: d.expenses.filter((e) => e.category === c).reduce((a, b) => a + Number(b.amount || 0), 0), display: fmtMoney(d.expenses.filter((e) => e.category === c).reduce((a, b) => a + Number(b.amount || 0), 0), true) })).filter((x) => x.value > 0);
    return head + tabs + '<div class="grid g2">' +
      '<div class="card card-tight">' + dataTable([
        { label: t("fin.f.date"), render: (r) => '<span class="small muted">' + esc(fmtDate(r.date)) + "</span>" },
        { label: t("fin.f.category"), render: (r) => '<div class="cell-main">' + esc(EXP_CATS[r.category] ? L(EXP_CATS[r.category].ar, EXP_CATS[r.category].en) : r.category) + '</div><div class="cell-sub">' + esc(r.vendor || "") + "</div>" },
        { label: t("fin.f.amount"), align: "end", render: (r) => '<span class="num">' + fmtMoney(r.amount) + "</span>" },
        { label: t("common.actions"), align: "end", render: (r) => rowActions("expenses", r.id) }
      ], rows, { empty: t("fin.empty_exp"), icon: "wallet" }) + "</div>" +
      card(t("fin.f.category"), "", hbarList(byCat)) + "</div>";
  }

  const cashRows = months.map((m, i) => ({ key: m.key, label: m.label, rev: rev[i], exp: exp[i], net: rev[i] - exp[i] }));
  return head + tabs + '<div class="grid g2">' +
    card(t("dash.chart.cash"), t("dash.chart.cash_sub"),
      lineChart([
        { name: t("fin.collected"), color: "#25C08A", points: rev },
        { name: t("fin.expenses_total"), color: "#F0616D", points: exp },
        { name: t("fin.net"), color: "#7545E8", points: cashRows.map((c) => c.net) }
      ], months.map((m) => m.label)) + legend([{ label: t("fin.collected"), color: "#25C08A" }, { label: t("fin.expenses_total"), color: "#F0616D" }, { label: t("fin.net"), color: "#7545E8" }]) +
      '<div class="note" style="margin-top:14px">' + icon("info", 15) + "<span>" + esc(t("fin.cash_note")) + "</span></div>") +
    card(t("fin.tab.cash"), "",
      '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(t("common.month")) + "</th><th style=\"text-align:end\">" + esc(t("fin.collected")) +
      '</th><th style="text-align:end">' + esc(t("fin.expenses_total")) + '</th><th style="text-align:end">' + esc(t("fin.net")) + "</th></tr></thead><tbody>" +
      cashRows.map((c) => '<tr><td>' + esc(c.label) + '</td><td class="num" style="text-align:end">' + fmtMoney(c.rev, true) +
        '</td><td class="num" style="text-align:end">' + fmtMoney(c.exp, true) + '</td><td class="num" style="text-align:end;font-weight:600;color:' + (c.net >= 0 ? "#3ED9A4" : "#FF8A93") + '">' + fmtMoney(c.net, true) + "</td></tr>").join("") +
      "</tbody></table></div>") + "</div>";
}

/* Purchase orders: a draft is built from the reorder plan, and receiving it is the only
   thing that moves stock. */
function purchaseCard() {
  const pos = (DB.data.purchases || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const plan = reorderPlan();
  const head = '<div class="row-between" style="gap:12px;align-items:flex-start;margin-bottom:12px"><div style="min-width:0">' +
    '<div class="card-title">' + esc(t("inv.po.title")) + '</div><div class="card-sub">' + esc(t("inv.po.note")) + "</div></div>" +
    '<button class="btn btn-ghost btn-sm" data-act="po-draft"' + (plan.length ? "" : " disabled") + ">" + icon("plus", 14) + esc(t("inv.po.create")) + "</button></div>";
  const rows = pos.length ? pos.map(function (po) {
    const open = po.status !== "received";
    return '<div class="row-between" style="gap:10px;padding:10px 0;border-bottom:1px solid var(--line)">' +
      '<div style="min-width:0"><div class="small"><b>' + esc(fmtDate(po.date)) + "</b> · " + (po.lines || []).length + " " + esc(t("inv.po.lines")) + "</div>" +
      '<div class="tiny muted">' + (po.lines || []).map(function (l) { return esc(l.name) + " × " + l.qty; }).join(" · ") + "</div></div>" +
      '<div class="row" style="gap:10px;align-items:center;white-space:nowrap">' +
      badge(t("inv.po." + (open ? "open" : "received")), open ? "b-warn" : "b-ok") +
      '<b class="num small">' + fmtMoney(purchaseTotal(po), true) + "</b>" +
      (open ? '<button class="btn btn-primary btn-sm" data-act="po-receive" data-id="' + po.id + '">' + esc(t("inv.po.receive")) + "</button>" : "") +
      "</div></div>";
  }).join("") : '<div class="small muted">' + esc(t("inv.po.empty")) + "</div>";
  return '<div class="card" style="margin-top:16px">' + head + rows + "</div>";
}

/* ---------------- Inventory ---------------- */
function viewInventory() {
  const d = DB.data;
  const value = d.inventory.reduce((a, b) => a + Number(b.qty || 0) * Number(b.cost || 0), 0);
  const low = d.inventory.filter((i) => Number(i.qty) <= Number(i.reorder));
  const units = d.inventory.reduce((a, b) => a + Number(b.qty || 0), 0);
  const rows = d.inventory.slice().sort((a, b) => (Number(a.qty) - Number(a.reorder)) - (Number(b.qty) - Number(b.reorder)));

  return '<div class="page-head"><div><h1>' + esc(t("inv.title")) + '</h1><p class="sub">' + esc(t("inv.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-ghost" data-act="go" data-href="#/or/eoq">' + icon("sigma", 15) + esc(t("or.tab.eoq")) + "</button>" +
    '<button class="btn btn-primary" data-act="new" data-schema="inventory">' + icon("plus", 16) + esc(t("inv.new")) + "</button></div></div>" +
    '<div class="kpis" style="margin-bottom:16px">' +
      kpi(t("inv.items"), String(d.inventory.length), fmtNum(units) + " " + t("inv.units")) +
      kpi(t("inv.value"), fmtMoney(value, true), L("بتكلفة الشراء", "at cost")) +
      kpi(t("inv.low"), '<span style="color:' + (low.length ? "#F2BE62" : "inherit") + '">' + low.length + "</span>", L("محتاجة طلب", "need ordering")) +
      kpi(t("inv.status.out"), String(d.inventory.filter((i) => Number(i.qty) === 0).length), L("أصناف نفدت", "items at zero")) +
    "</div>" +
    (low.length ? '<div class="note warn" style="margin-bottom:16px">' + icon("alert", 16) + "<span>" + esc(t("inv.low")) + ": " + low.map((i) => esc(pick(i, "name")) + " (" + i.qty + ")").join(" · ") + "</span></div>" : "") +
    '<div class="card card-tight">' + dataTable([
      { label: t("inv.f.name"), render: (r) => '<div class="cell-main">' + esc(pick(r, "name")) + '</div><div class="cell-sub mono">' + esc(r.sku || "") + " · " + esc(dn(r.warehouse) || "") + "</div>" },
      { label: t("inv.f.qty"), align: "end", render: (r) => '<span class="num" style="font-weight:600">' + fmtNum(r.qty) + "</span>" },
      { label: t("inv.f.reorder"), align: "end", render: (r) => '<span class="num muted">' + fmtNum(r.reorder) + "</span>" },
      { label: t("common.status"), render: (r) => {
          const s = Number(r.qty) === 0 ? "out" : Number(r.qty) <= Number(r.reorder) ? "low" : "ok";
          return badge(t("inv.status." + s), s === "ok" ? "b-ok" : s === "low" ? "b-warn" : "b-danger");
        } },
      { label: t("inv.f.cost"), align: "end", render: (r) => '<span class="num">' + fmtMoney(r.cost) + "</span>" },
      { label: t("common.value"), align: "end", render: (r) => '<span class="num">' + fmtMoney(Number(r.qty || 0) * Number(r.cost || 0)) + "</span>" },
      { label: L("EOQ", "EOQ"), align: "end", render: (r) => {
          if (!r.demand || !r.orderCost || !r.holdCost) return '<span class="muted small">—</span>';
          const e = OR.eoq({ demand: r.demand, orderCost: r.orderCost, holdCost: r.holdCost, lead: r.lead || 0, dev: r.dev || 0, service: 95 });
          return '<span class="num small" title="' + esc(t("or.eoq.q")) + '">' + fmtNum(Math.round(e.q)) + '</span> <span class="tiny muted">/ ROP ' + fmtNum(Math.round(e.rop)) + "</span>";
        } },
      { label: t("common.actions"), align: "end", render: (r) => rowActions("inventory", r.id) }
    ], rows, { empty: t("inv.empty"), icon: "box" }) + "</div>" + purchaseCard();
}
