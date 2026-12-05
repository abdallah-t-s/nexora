/* ============ Ledger screen ============
   Loaded on demand as its own bundle so the first screen stays small. Everything shown
   here comes from Ledger.report(), which posts the stored invoices and expenses as
   double-entry pairs and derives the trial balance, the profit and loss and the balance
   sheet from them. The screen never computes a total itself. */
function viewLedger(tab) {
  const rep = Ledger.report(Ledger.fromData(DB.data));
  const t2 = tab === "pl" ? "pl" : tab === "bs" ? "bs" : "tb";
  const head = '<div class="page-head"><div><h1>' + esc(t("ledger.title")) + '</h1><p class="sub">' + esc(t("ledger.sub")) + "</p></div>" +
    '<div class="page-actions">' + badge(rep.tb.balanced ? t("ledger.balanced") : t("ledger.unbalanced"), rep.tb.balanced ? "b-ok" : "b-danger") + "</div></div>";

  const kpis = '<div class="kpis" style="margin-bottom:16px">' +
    kpi(t("ledger.postings"), String(rep.tb.rows.filter(function (r) { return r.debit || r.credit; }).length), t("ledger.accounts")) +
    kpi(t("ledger.debits"), fmtMoney(rep.tb.debit, true), t("ledger.total")) +
    kpi(t("ledger.credits"), fmtMoney(rep.tb.credit, true), t("ledger.total")) +
    kpi(t("ledger.net"), fmtMoney(rep.net, true), t("ledger.period")) +
    "</div>";

  const tabs = '<div class="tabs" style="margin-bottom:16px">' +
    [["tb", "ledger.tab.tb"], ["pl", "ledger.tab.pl"], ["bs", "ledger.tab.bs"]].map(function (x) {
      return '<a class="tab' + (t2 === x[0] ? " is-active" : "") + '" href="#/ledger/' + x[0] + '">' + esc(t(x[1])) + "</a>";
    }).join("") + "</div>";

  if (t2 === "tb") {
    const rows = rep.tb.rows.filter(function (r) { return r.debit || r.credit; });
    if (!rows.length) return head + tabs + emptyState(t("ledger.empty"), t("ledger.empty_hint"), "wallet");
    const body = rows.map(function (r) {
      return '<div class="row-between" style="gap:10px;padding:9px 0;border-bottom:1px solid var(--line)">' +
        '<div style="min-width:0"><div class="small"><b class="mono">' + esc(r.code) + "</b> · " + esc(isAr() ? r.name : r.nameEn) + "</div>" +
        '<div class="tiny muted">' + esc(t("ledger.type." + r.type)) + "</div></div>" +
        '<div class="row" style="gap:18px;white-space:nowrap">' +
        '<span class="num small">' + (r.debit ? fmtMoney(r.debit, true) : "—") + "</span>" +
        '<span class="num small">' + (r.credit ? fmtMoney(r.credit, true) : "—") + "</span>" +
        '<b class="num small" style="min-width:74px;text-align:end">' + fmtMoney(r.balance, true) + "</b></div></div>";
    }).join("");
    const legend = '<div class="row-between small muted" style="padding-bottom:6px"><span>' + esc(t("ledger.account")) + "</span><span>" +
      esc(t("ledger.debit")) + " · " + esc(t("ledger.credit")) + " · " + esc(t("ledger.balance")) + "</span></div>";
    return head + kpis + tabs + card(t("ledger.tab.tb"), t("ledger.tb_note"), legend + body);
  }

  if (t2 === "pl") {
    const line = function (label, value, strong) {
      return '<div class="row-between" style="padding:10px 0;border-bottom:1px solid var(--line)"><span class="' + (strong ? "" : "muted") + '">' + esc(label) +
        '</span><b class="num">' + fmtMoney(value, true) + "</b></div>";
    };
    return head + kpis + tabs + card(t("ledger.tab.pl"), t("ledger.pl_note"),
      line(t("ledger.revenue"), rep.revenue) + line(t("ledger.expense"), rep.expense) + line(t("ledger.net"), rep.net, true) +
      '<div class="small muted" style="margin-top:10px">' + esc(t("ledger.margin")) + ": <b>" +
      (rep.revenue ? Math.round((rep.net / rep.revenue) * 100) : 0) + "%</b></div>");
  }

  const line = function (label, value, strong) {
    return '<div class="row-between" style="padding:10px 0;border-bottom:1px solid var(--line)"><span class="' + (strong ? "" : "muted") + '">' + esc(label) +
      '</span><b class="num">' + fmtMoney(value, true) + "</b></div>";
  };
  return head + kpis + tabs + card(t("ledger.tab.bs"), t("ledger.bs_note"),
    line(t("ledger.assets"), rep.assets) + line(t("ledger.liabilities"), rep.liabilities) + line(t("ledger.equity"), rep.equity) +
    '<div class="row-between" style="padding-top:12px"><span class="small">' + esc(t("ledger.check")) + "</span>" +
    badge(rep.balances ? t("ledger.balanced") : t("ledger.unbalanced"), rep.balances ? "b-ok" : "b-danger") + "</div>");
}
