/* ==========================================================================
   NEXORA personal space screen (module 5), in its own bundle. The personal
   store and its permissions stay in the core (store.js, tenancy.js); this file
   is the screen and the figures it draws.
   ========================================================================== */
function viewPersonal(sub) {
  const P = DB.personal;
  const tab = ["tasks", "goals", "habits", "finance"].indexOf(sub) > -1 ? sub : "overview";
  const banner = '<div class="personal-banner">' + icon("shield", 18) + "<span>" + esc(t("per.isolation")) + "</span></div>";
  const head = '<div class="page-head"><div><h1>' + esc(t("per.title")) + '</h1><p class="sub">' + esc(t("per.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="ptasks">' + icon("plus", 15) + esc(t("per.new_task")) + "</button></div></div>";
  const tabs = '<div class="tabs" style="margin-bottom:18px">' +
    [["overview", "per.tab.overview"], ["tasks", "per.tab.tasks"], ["goals", "per.tab.goals"], ["habits", "per.tab.habits"], ["finance", "per.tab.finance"]].map((x) =>
      '<a class="tab' + (tab === x[0] ? " is-active" : "") + '" href="#/personal/' + x[0] + '">' + esc(t(x[1])) + "</a>").join("") + "</div>";

  const today = todayISO();
  const monthKeyNow = today.slice(0, 7);
  const spend = P.expenses.filter((e) => (e.date || "").slice(0, 7) === monthKeyNow).reduce((a, b) => a + Number(b.amount || 0), 0);
  const budget = Number(P.settings.budget || 0);

  if (tab === "overview") {
    const todayTasks = P.tasks.filter((x) => !x.done && x.due <= today);
    const goalsHTML = P.goals.map((g) => {
      const pct = g.target ? Math.min(100, Math.round((Number(g.current) / Number(g.target)) * 100)) : 0;
      return '<div style="margin-bottom:13px"><div class="row-between small" style="margin-bottom:6px"><span>' + esc(g.title) + '</span><b class="num">' + pct + "%</b></div>" +
        progressBar(pct) + '<div class="tiny muted" style="margin-top:4px">' + fmtNum(g.current) + " / " + fmtNum(g.target) + " " + esc(g.unit || "") + "</div></div>";
    }).join("");
    const days = lastDays(7);
    const habitsHTML = P.habits.map((h) => '<div class="habit-row"><div><div style="font-size:13px;font-weight:600">' + esc(pick(h, "name")) + '</div><div class="tiny muted">' + habitStreak(h) + " " + esc(t("per.streak")) + "</div></div>" +
      '<div class="habit-days">' + days.map((d) => '<div class="habit-day' + ((h.logs || []).indexOf(d) > -1 ? " on" : "") + (d === today ? " today" : "") + '">' + d.slice(8) + "</div>").join("") + "</div></div>").join("");
    return head + banner + tabs +
      '<div class="kpis" style="margin-bottom:16px">' +
        kpi(t("per.today_tasks"), String(todayTasks.length), L(P.tasks.filter((x) => !x.done).length + " مفتوحة", P.tasks.filter((x) => !x.done).length + " open")) +
        kpi(t("per.spend_month"), fmtMoney(spend, true), budget ? L("من " + fmtMoney(budget, true), "of " + fmtMoney(budget, true)) : "") +
        kpi(t("per.goals_progress"), P.goals.length ? Math.round(P.goals.reduce((a, g) => a + (g.target ? Math.min(100, (g.current / g.target) * 100) : 0), 0) / P.goals.length) + "%" : "—", "") +
        kpi(t("per.habits_week"), String(P.habits.length), L("عادة متابعة", "habits tracked")) +
      "</div>" +
      '<div class="grid g2">' +
        card(t("per.today_tasks"), "", todayTasks.length ? '<div class="stack" style="gap:2px">' + todayTasks.map((x) =>
          '<div class="row-between" style="padding:10px 2px;border-bottom:1px solid var(--line)"><span class="row" style="gap:10px"><input type="checkbox" aria-label="' + esc(x.title) + '" data-act="ptoggle" data-id="' + x.id + '"><span style="font-size:13px">' + esc(x.title) + '</span></span>' +
          '<span class="small muted nowrap">' + esc(fmtDate(x.due)) + "</span></div>").join("") + "</div>" : emptyState(t("per.done_today"), "", "checkCircle")) +
        card(t("per.goals_progress"), "", goalsHTML || emptyState(t("per.empty"), "", "target")) +
      "</div>" +
      '<div style="margin-top:16px">' + card(t("per.habits_week"), "", habitsHTML || emptyState(t("per.empty"), "", "flame")) + "</div>";
  }

  if (tab === "tasks") {
    const rows = P.tasks.slice().sort((a, b) => (a.due || "").localeCompare(b.due || ""));
    return head + banner + tabs + '<div class="card card-tight">' + dataTable([
      { label: "", render: (r) => '<input type="checkbox" aria-label="' + esc(r.title || r.name || "") + '" data-act="ptoggle" data-id="' + r.id + '"' + (r.done ? " checked" : "") + ">" },
      { label: t("per.f.title"), render: (r) => '<span style="' + (r.done ? "text-decoration:line-through;color:var(--muted)" : "font-weight:600") + '">' + esc(r.title) + "</span>" },
      { label: t("per.f.due"), render: (r) => '<span class="small' + (!r.done && r.due < today ? " trend-down" : " muted") + '">' + esc(fmtDate(r.due)) + "</span>" },
      { label: t("common.actions"), align: "end", render: (r) => rowActions("ptasks", r.id) }
    ], rows, { empty: t("per.empty"), icon: "check" }) + "</div>";
  }

  if (tab === "goals") {
    const cards = P.goals.map((g) => {
      const pct = g.target ? Math.min(100, Math.round((Number(g.current) / Number(g.target)) * 100)) : 0;
      return '<div class="card"><div class="row-between" style="align-items:flex-start"><div><div class="card-title">' + esc(g.title) + '</div><div class="card-sub">' + esc(t("per.f.deadline")) + ": " + esc(fmtDate(g.deadline)) + "</div></div>" +
        '<div class="row" style="gap:4px"><button class="btn-quiet" data-act="goalinc" data-id="' + g.id + '" title="+1">' + icon("plus", 15) + "</button>" +
        '<button class="btn-quiet" data-act="edit" data-schema="pgoals" data-id="' + g.id + '" aria-label="' + esc(t("common.edit")) + '" title="' + esc(t("common.edit")) + '">' + icon("edit", 15) + "</button>" +
        '<button class="btn-quiet" data-act="del" data-schema="pgoals" data-id="' + g.id + '" aria-label="' + esc(t("common.delete")) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 15) + "</button></div></div>" +
        '<div class="row-between small" style="margin:14px 0 7px"><span class="muted">' + fmtNum(g.current) + " / " + fmtNum(g.target) + " " + esc(g.unit || "") + '</span><b>' + pct + "%</b></div>" + progressBar(pct) + "</div>";
    }).join("");
    return head + banner + tabs + '<div class="row" style="margin-bottom:14px"><button class="btn btn-primary" data-act="new" data-schema="pgoals">' + icon("plus", 15) + esc(t("per.new_goal")) + "</button></div>" +
      (P.goals.length ? '<div class="grid g2">' + cards + "</div>" : emptyState(t("per.empty"), "", "target"));
  }

  if (tab === "habits") {
    const days = lastDays(7);
    const rows = P.habits.map((h) => '<div class="habit-row"><div><div style="font-size:13.5px;font-weight:600">' + esc(pick(h, "name")) + '</div>' +
      '<div class="tiny muted">' + habitStreak(h) + " " + esc(t("per.streak")) + " · " + (h.logs || []).length + " " + esc(L("مرة", "times")) + "</div></div>" +
      '<div class="row" style="gap:10px"><div class="habit-days">' + days.map((d) => '<button class="habit-day' + ((h.logs || []).indexOf(d) > -1 ? " on" : "") + (d === today ? " today" : "") + '" data-act="habit" data-id="' + h.id + '" data-date="' + d + '">' + d.slice(8) + "</button>").join("") + "</div>" +
      '<button class="btn-quiet" data-act="del" data-schema="phabits" data-id="' + h.id + '" aria-label="' + esc(t("common.delete")) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 14) + "</button></div></div>").join("");
    return head + banner + tabs + '<div class="row" style="margin-bottom:14px"><button class="btn btn-primary" data-act="new" data-schema="phabits">' + icon("plus", 15) + esc(t("per.new_habit")) + "</button></div>" +
      (P.habits.length ? '<div class="card"><div class="habit-grid">' + rows + "</div></div>" : emptyState(t("per.empty"), "", "flame"));
  }

  const left = budget - spend;
  const rows = P.expenses.slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return head + banner + tabs +
    '<div class="grid g2" style="margin-bottom:16px">' +
      card(t("per.spend_month"), "", '<div class="big-num num">' + fmtMoney(spend) + "</div>" +
        (budget ? '<div class="row-between small" style="margin:12px 0 7px"><span class="muted">' + esc(t("per.balance")) + '</span><b style="color:' + (left >= 0 ? "#3ED9A4" : "#FF8A93") + '">' + fmtMoney(left) + "</b></div>" + progressBar(budget ? (spend / budget) * 100 : 0, spend > budget) : "")) +
      card(t("per.budget"), "", '<div class="field"><label>' + esc(t("per.budget")) + '</label><input class="input" type="number" id="pbudget" value="' + budget + '">' +
        '<button class="btn btn-ghost btn-sm" style="margin-top:8px" data-act="savebudget">' + esc(t("common.save")) + "</button></div>") +
    "</div>" +
    '<div class="row" style="margin-bottom:14px"><button class="btn btn-primary" data-act="new" data-schema="pexpenses">' + icon("plus", 15) + esc(t("per.new_expense")) + "</button></div>" +
    '<div class="card card-tight">' + dataTable([
      { label: t("per.f.category"), render: (r) => '<span class="cell-main">' + esc(r.category) + "</span>" },
      { label: t("common.date"), render: (r) => '<span class="small muted">' + esc(fmtDate(r.date)) + "</span>" },
      { label: t("common.amount"), align: "end", render: (r) => '<span class="num">' + fmtMoney(r.amount) + "</span>" },
      { label: t("common.actions"), align: "end", render: (r) => rowActions("pexpenses", r.id) }
    ], rows, { empty: t("per.empty"), icon: "wallet" }) + "</div>";
}
