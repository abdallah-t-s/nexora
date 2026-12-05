/* ---- app6.js ---- */
/* ============ NEXORA app part 6: the HR screens ============
   Loaded on demand: the team register, the daily attendance register and the leave
   workflow. The numbers behind all three come from domain.js (attendanceStats,
   leaveBalance, leaveDays), which stays in the core bundle so the dashboard can raise
   a leave alert without this file. */
/* ---------------- HR ---------------- */
const ATT_BADGE = { present: "b-ok", late: "b-warn", leave: "b-violet", absent: "b-danger", none: "b-muted" };
const LEAVE_BADGE = { pending: "b-warn", approved: "b-ok", rejected: "b-muted" };

function viewHR(sub) {
  const d = DB.data;
  const tab = sub === "attendance" ? "attendance" : sub === "leave" ? "leave" : "team";
  const active = d.employees.filter((e) => e.status !== "ended");
  const head = '<div class="page-head"><div><h1>' + esc(t("hr.title")) + '</h1><p class="sub">' + esc(t("hr.sub")) + "</p></div>" +
    '<div class="page-actions">' +
    (tab === "leave" ? '<button class="btn btn-primary" data-act="hr-leave">' + icon("plus", 16) + esc(t("hr.lv.new")) + "</button>" : "") +
    '<button class="btn btn-' + (tab === "leave" ? "ghost" : "primary") + '" data-act="new" data-schema="employees">' + icon("plus", 16) + esc(t("hr.new")) + "</button></div></div>";
  const tabs = '<div class="tabs" style="margin-bottom:16px">' +
    [["team", "hr.tab.team"], ["attendance", "hr.tab.attendance"], ["leave", "hr.tab.leave"]].map((x) =>
      '<a class="tab' + (tab === x[0] ? " is-active" : "") + '" href="#/hr/' + x[0] + '">' + esc(t(x[1])) + "</a>").join("") + "</div>";
  if (tab === "attendance") return head + tabs + hrAttendance(active, d.attendance || [], d.leaves || []);
  if (tab === "leave") return head + tabs + hrLeave(active, d.leaves || []);
  return head + tabs + hrTeam(active, d);
}

function hrTeam(active, d) {
  const payroll = active.reduce((a, b) => a + Number(b.salary || 0), 0);
  const tenure = active.length ? (active.reduce((a, b) => a + Math.max(0, daysBetween(b.hired, todayISO()) / 365), 0) / active.length) : 0;
  const byDept = Object.keys(DEPTS).map((k) => ({ label: L(DEPTS[k].ar, DEPTS[k].en), value: d.employees.filter((e) => e.dept === k).length })).filter((x) => x.value > 0);
  const rows = d.employees.slice().sort((a, b) => (b.hired || "").localeCompare(a.hired || ""));
  return '<div class="kpis" style="margin-bottom:16px">' +
      kpi(t("hr.headcount"), String(active.length), L(d.employees.length + " سجل", d.employees.length + " records")) +
      kpi(t("hr.payroll"), fmtMoney(payroll, true), L("شهريًا", "per month")) +
      kpi(t("hr.avg_tenure"), NF1.format(tenure) + " " + t("hr.years"), "") +
      kpi(t("hr.perf"), (active.length ? Math.round(active.reduce((a, b) => a + Number(b.performance || 0), 0) / active.length) : 0) + "%", L("متوسط التقييم", "average rating")) +
    "</div>" +
    '<div class="grid g2" style="margin-bottom:16px">' +
      card(t("hr.by_dept"), "", hbarList(byDept)) +
      card(t("hr.payroll"), L("الأعلى راتبًا", "Top earners"),
        hbarList(active.slice().sort((a, b) => Number(b.salary) - Number(a.salary)).slice(0, 5).map((e) => ({ label: pick(e, "name"), value: Number(e.salary || 0), display: fmtMoney(e.salary, true) })))) +
    "</div>" +
    '<div class="card card-tight">' + dataTable([
      { label: t("hr.f.name"), render: (r) => '<div class="cell-main">' + esc(pick(r, "name")) + '</div><div class="cell-sub">' + esc(isAr() ? (r.role || "") : (r.roleEn || r.role || "")) + "</div>" },
      { label: t("hr.f.dept"), render: (r) => badge(DEPTS[r.dept] ? L(DEPTS[r.dept].ar, DEPTS[r.dept].en) : (r.dept || "—"), "b-violet") },
      { label: t("hr.f.salary"), align: "end", render: (r) => '<span class="num">' + fmtMoney(r.salary) + "</span>" },
      { label: t("hr.f.hired"), render: (r) => '<span class="small muted">' + esc(fmtDate(r.hired)) + "</span>" },
      { label: t("hr.perf"), render: (r) => '<div style="min-width:90px">' + progressBar(Number(r.performance || 0), Number(r.performance || 0) < 70) + '<div class="tiny muted" style="margin-top:4px">' + (r.performance || 0) + "%</div></div>" },
      { label: t("hr.f.status"), render: (r) => badge(t("hr.status." + r.status), r.status === "active" ? "b-ok" : r.status === "leave" ? "b-warn" : "b-muted") },
      { label: t("common.actions"), align: "end", render: (r) => rowActions("employees", r.id) }
    ], rows, { empty: t("hr.empty"), icon: "briefcase" }) + "</div>";
}

/* Today's register. A check-in is refused on a weekend and a second check-in on the same
   day, and the check-out is what turns the two times into hours. */
function hrAttendance(active, att, leaves) {
  const today = todayISO();
  const from = addDaysISO(today, -29);
  const st = attendanceStats(att, active, leaves, from, today);
  const workday = isWorkday(today);
  const rows = active.map(function (emp) {
    const x = attendanceToday(emp.id, att, today);
    const onLeave = leaves.some(function (l) { return l.empId === emp.id && l.status === "approved" && today >= l.from && today <= l.to; });
    const state = onLeave ? "leave" : !x.record ? "none" : (x.record.status === "late" ? "late" : "present");
    return { emp: emp, rec: x.record, open: x.open, canIn: x.canIn && !onLeave && workday, state: state, hours: x.record ? hoursBetween(x.record.in, x.record.out) : null };
  });
  const presentNow = rows.filter((r) => r.state === "present" || r.state === "late").length;
  const lateNow = rows.filter((r) => r.state === "late").length;
  const leaveNow = rows.filter((r) => r.state === "leave").length;
  const kpis = '<div class="kpis" style="margin-bottom:16px">' +
    kpi(t("hr.att.kpi_present"), String(presentNow), L("من " + active.length, "of " + active.length)) +
    kpi(t("hr.att.kpi_late"), '<span style="color:' + (lateNow ? "#F2BE62" : "inherit") + '">' + lateNow + "</span>", "") +
    kpi(t("hr.att.kpi_leave"), String(leaveNow), "") +
    kpi(t("hr.att.kpi_rate"), st.noData ? "—" : st.rate + "%", L("آخر ٣٠ يوم", "last 30 days")) +
    "</div>";
  const todayCard = card(t("hr.att.today"), t("hr.att.today_sub"),
    (!workday ? '<div class="note" style="margin-bottom:12px">' + icon("info", 15) + "<span>" + esc(t("hr.att.weekend_note")) + "</span></div>" : "") +
    '<div data-hr="today">' + dataTable([
      { label: t("hr.f.name"), render: (r) => '<div class="cell-main">' + esc(pick(r.emp, "name")) + '</div><div class="cell-sub">' + esc(isAr() ? (r.emp.role || "") : (r.emp.roleEn || r.emp.role || "")) + "</div>" },
      { label: t("hr.att.f.in"), render: (r) => '<span class="num small">' + esc(r.rec && r.rec.in ? r.rec.in : "—") + "</span>" },
      { label: t("hr.att.f.out"), render: (r) => '<span class="num small">' + esc(r.rec && r.rec.out ? r.rec.out : "—") + "</span>" },
      { label: t("hr.att.f.hours"), align: "end", render: (r) => '<span class="num small">' + (r.hours == null ? "—" : NF1.format(r.hours)) + "</span>" },
      { label: t("common.status"), render: (r) => badge(t("hr.att.state." + r.state), ATT_BADGE[r.state]) },
      { label: t("common.actions"), align: "end", render: (r) =>
        '<div class="t-actions">' + (r.canIn ? '<button class="btn btn-sm btn-primary" data-act="hr-in" data-id="' + r.emp.id + '">' + esc(t("hr.att.in")) + "</button>" : "") +
        (r.open ? '<button class="btn btn-sm btn-ghost" data-act="hr-out" data-id="' + r.emp.id + '">' + esc(t("hr.att.out")) + "</button>" : "") + "</div>" }
    ], rows, { empty: t("hr.empty"), icon: "clock" }) + "</div>");
  const sumCard = card(t("hr.att.sum"), t("hr.att.sum_sub"), '<div data-hr="sum">' + (st.noData
    ? '<div class="small muted">' + esc(t("hr.att.empty")) + "</div>"
    : dataTable([
      { label: t("hr.f.name"), render: (r) => esc(r.name) },
      { label: t("hr.att.present_of"), align: "end", render: (r) => '<span class="num" dir="ltr">' + r.present + " / " + r.expected + "</span>" },
      { label: t("hr.att.late_days"), align: "end", render: (r) => '<span class="num' + (r.late ? " trend-down" : " muted") + '">' + r.late + "</span>" },
      { label: t("hr.att.absent"), align: "end", render: (r) => '<span class="num' + (r.absent ? " trend-down" : " muted") + '">' + r.absent + "</span>" },
      { label: t("hr.att.f.hours"), align: "end", render: (r) => '<span class="num">' + NF1.format(r.hours) + "</span>" },
      { label: t("hr.att.rate"), render: (r) => '<div style="min-width:90px">' + progressBar(r.rate, r.rate < 90) + '<div class="tiny muted" dir="ltr" style="margin-top:4px">' + r.rate + "%</div></div>" }
    ], st.rows, { empty: t("hr.att.empty"), icon: "clock" })) + "</div>");
  return kpis + '<div class="grid g2">' + todayCard + sumCard + "</div>";
}

/* Leave: requests waiting on a decision, the balance each person has left, and the
   history. The balance is accrued pro rata and counted in working days. */
function hrLeave(active, leaves) {
  const today = todayISO();
  const empName = function (id) { const e = active.filter((x) => x.id === id)[0]; return e ? pick(e, "name") : "—"; };
  const decideBtns = function (id) {
    return '<div class="t-actions"><button class="btn btn-sm btn-primary" data-act="hr-leave-ok" data-id="' + id + '">' + esc(t("hr.lv.approve")) + "</button>" +
      '<button class="btn btn-sm btn-ghost" data-act="hr-leave-no" data-id="' + id + '">' + esc(t("hr.lv.reject")) + "</button></div>";
  };
  const pending = leaves.filter((l) => l.status === "pending").sort((a, b) => String(a.from).localeCompare(String(b.from)));
  const pendCard = card(t("hr.lv.pending"), t("hr.lv.pending_sub"), '<div data-hr="pending">' + (pending.length ? pending.map(function (l) {
      return '<div class="row-between" style="gap:10px;padding:10px 0;border-bottom:1px solid var(--line)">' +
        '<div style="min-width:0"><div class="small"><b>' + esc(empName(l.empId)) + "</b> · " + esc(t("hr.lv.type." + l.type)) + "</div>" +
        '<div class="tiny muted">' + esc(fmtDate(l.from)) + " → " + esc(fmtDate(l.to)) + " · " + leaveDays(l) + " " + esc(t("hr.lv.days")) + (l.reason ? " · " + esc(l.reason) : "") + "</div></div>" +
        decideBtns(l.id) + "</div>";
    }).join("") : '<div class="small muted">' + esc(t("hr.lv.none_pending")) + "</div>") + "</div>");
  const balRows = active.map(function (emp) { return { emp: emp, b: leaveBalance(emp, leaves, today) }; });
  const balCard = card(t("hr.lv.balance"), t("hr.lv.balance_sub"), '<div data-hr="bal">' + dataTable([
      { label: t("hr.f.name"), render: (r) => esc(pick(r.emp, "name")) },
      { label: t("hr.lv.accrued"), align: "end", render: (r) => '<span class="num">' + NF1.format(r.b.accrued) + "</span>" },
      { label: t("hr.lv.used"), align: "end", render: (r) => '<span class="num">' + NF1.format(r.b.used) + "</span>" },
      { label: t("hr.lv.pending_days"), align: "end", render: (r) => '<span class="num muted">' + NF1.format(r.b.pending) + "</span>" },
      { label: t("hr.lv.remaining"), render: (r) => '<div style="min-width:90px">' + progressBar(r.b.accrued ? Math.round((r.b.remaining / r.b.accrued) * 100) : 0, r.b.remaining <= 2) + '<div class="tiny muted" dir="ltr" style="margin-top:4px">' + NF1.format(r.b.remaining) + " " + esc(t("hr.lv.days")) + "</div></div>" }
    ], balRows, { empty: t("hr.empty"), icon: "calendar" }) + "</div>");
  const all = leaves.slice().sort((a, b) => String(b.from).localeCompare(String(a.from)));
  const hist = card(t("hr.lv.history"), "", '<div data-hr="hist">' + dataTable([
      { label: t("hr.f.name"), render: (r) => esc(empName(r.empId)) },
      { label: t("hr.lv.f.type"), render: (r) => badge(t("hr.lv.type." + r.type), "b-violet") },
      { label: t("hr.lv.f.from"), render: (r) => '<span class="small muted">' + esc(fmtDate(r.from)) + " → " + esc(fmtDate(r.to)) + "</span>" },
      { label: t("hr.lv.days"), align: "end", render: (r) => '<span class="num">' + leaveDays(r) + "</span>" },
      { label: t("common.status"), render: (r) => badge(t("hr.lv.status." + r.status), LEAVE_BADGE[r.status] || "b-muted") },
      { label: t("common.actions"), align: "end", render: (r) => (r.status === "pending" ? decideBtns(r.id) : '<span class="small muted">—</span>') }
    ], all, { empty: t("hr.lv.empty"), icon: "calendar" }) + "</div>");
  return '<div class="grid g2" style="margin-bottom:16px">' + pendCard + balCard + "</div>" + hist;
}

