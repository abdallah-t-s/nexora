/* ---- app7.js ---- */
/* ============ NEXORA app part 7: the calendar ============
   Loaded on demand. The month view combines three kinds of date that already exist
   (task due dates, invoice due dates, project ends) with real appointments that carry a
   start and end time. Two appointments on one day may not overlap: the check lives in
   domain.js (appointmentConflicts) and the form below refuses a clash instead of saving it. */
/* ============ Calendar & scheduling ============ */
function calItems() {
  const d = DB.data; const out = [];
  (d.appointments || []).forEach(function (a) {
    out.push({ date: String(a.date || "").slice(0, 10), kind: "appt", label: (a.start || "") + " " + (a.title || ""), href: "#/calendar", tone: "b-violet", appt: a });
  });
  const push = function (date, kind, label, href, tone) {
    if (!date) return;
    out.push({ date: String(date).slice(0, 10), kind: kind, label: String(label || ""), href: href, tone: tone });
  };
  d.tasks.forEach(function (t) { push(t.due, "task", t.title, "#/tasks", t.status === "done" ? "b-ok" : (t.due < todayISO() ? "b-danger" : "b-muted")); });
  d.invoices.forEach(function (i) { push(i.due, "invoice", (i.number || i.id) + " · " + NF.format(Number(i.amount || 0)), "#/finance/invoices", i.status === "paid" ? "b-ok" : "b-warn"); });
  d.projects.forEach(function (p) { push(p.due || p.end, "project", pick(p, "name"), "#/projects", "b-cyan"); });
  return out;
}
function calShift(delta) {
  const cur = UI.calMonth || todayISO().slice(0, 7);
  let y = Number(cur.slice(0, 4)), m = Number(cur.slice(5, 7)) + delta;
  while (m < 1) { m += 12; y -= 1; }
  while (m > 12) { m -= 12; y += 1; }
  UI.calMonth = y + "-" + String(m).padStart(2, "0");
  UI.calDay = "";
}
function viewCalendar() {
  const cur = UI.calMonth || todayISO().slice(0, 7);
  const y = Number(cur.slice(0, 4)), m = Number(cur.slice(5, 7));
  const first = new Date(y, m - 1, 1);
  const startDow = first.getDay();
  const days = new Date(y, m, 0).getDate();
  const today = todayISO();
  const locale = isAr() ? "ar-EG" : "en-US";
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(first);
  const dowLabels = [0, 1, 2, 3, 4, 5, 6].map(function (n) {
    return new Intl.DateTimeFormat(locale, { weekday: "short" }).format(new Date(2026, 0, 4 + n));
  });
  const items = calItems().filter(function (i) { return i.date.slice(0, 7) === cur; });
  const byDay = {};
  items.forEach(function (i) { (byDay[i.date] = byDay[i.date] || []).push(i); });
  const sel = UI.calDay || (today.slice(0, 7) === cur ? today : cur + "-01");

  const head = '<div class="page-head"><div><h1>' + esc(t("cal.title")) + '</h1><p class="sub">' + esc(t("cal.sub")) + "</p></div>" +
    '<div class="page-actions">' +
    '<button class="btn btn-ghost" data-act="calprev" aria-label="' + esc(t("cal.prev")) + '">' + icon(isAr() ? "chevronRight" : "chevronLeft", 16) + "</button>" +
    '<button class="btn btn-ghost" data-act="caltoday">' + esc(t("cal.today")) + "</button>" +
    '<button class="btn btn-ghost" data-act="calnext" aria-label="' + esc(t("cal.next")) + '">' + icon(isAr() ? "chevronLeft" : "chevronRight", 16) + "</button>" +
    '<button class="btn btn-primary" data-act="cal-new">' + icon("plus", 16) + esc(t("cal.new")) + "</button>" +
    "</div></div>";

  let cells = "";
  for (let i = 0; i < startDow; i++) cells += '<div class="cal-cell is-blank"></div>';
  for (let day = 1; day <= days; day++) {
    const iso = cur + "-" + String(day).padStart(2, "0");
    const list = byDay[iso] || [];
    const cls = "cal-cell" + (iso === today ? " is-today" : "") + (iso === sel ? " is-sel" : "");
    cells += '<div class="' + cls + '" data-act="calday" data-date="' + iso + '" role="button" tabindex="0" aria-label="' + esc(iso + " · " + list.length + " " + t("cal.items")) + '">' +
      '<div class="cal-day">' + day + "</div>" +
      '<div class="cal-items">' + list.slice(0, 3).map(function (i) {
        return '<span class="cal-item"><span class="cal-dot ' + i.tone + '"></span>' + esc(i.label) + "</span>";
      }).join("") + "</div>" +
      (list.length > 3 ? '<div class="cal-more">+' + (list.length - 3) + "</div>" : "") +
      (list.length ? '<div class="cal-count">' + list.length + "</div>" : "") +
      "</div>";
  }
  const tail = (startDow + days) % 7;
  for (let i = 0; i < (tail ? 7 - tail : 0); i++) cells += '<div class="cal-cell is-blank"></div>';

  const dayItems = (byDay[sel] || []).filter(function (i) { return i.kind !== "appt"; });
  const dayAppts = appointmentsOn(sel, DB.data.appointments || []);
  const apptBlock = '<div data-cal="appts" style="margin-bottom:12px">' +
    (dayAppts.length ? dayAppts.map(function (a) {
      return '<div class="row-between" style="gap:8px;padding:8px 0;border-bottom:1px solid var(--line)">' +
        '<div style="min-width:0"><div class="small"><b class="num" dir="ltr">' + esc(a.start + " – " + a.end) + "</b> · " + esc(a.title || "") + "</div>" +
        '<div class="tiny muted">' + esc([a.withWho, a.place].filter(Boolean).join(" · ")) + "</div></div>" +
        '<button class="btn-quiet" data-act="cal-del" data-id="' + a.id + '" aria-label="' + esc(t("common.delete")) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 15) + "</button></div>";
    }).join("") : '<div class="small muted">' + esc(t("cal.appt.none")) + "</div>") + "</div>";
  const dayPanel = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(fmtDate(sel)) + '</div><div class="card-sub">' +
    esc(dayAppts.length + " " + t("cal.appt.count") + " · " + dayItems.length + " " + t("cal.items")) + "</div></div></div>" +
    apptBlock +
    (dayItems.length ? dayItems.map(function (i) {
      return '<a class="cal-row" href="' + i.href + '"><span class="badge ' + i.tone + '">' + esc(t("cal.kind." + i.kind)) + "</span><span>" + esc(i.label) + "</span></a>";
    }).join("") : '<div class="small muted" style="padding:8px 0">' + esc(t("cal.empty_day")) + "</div>") +
    "</div>";

  const grid = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(monthLabel) + '</div><div class="card-sub">' +
    esc(items.length + " " + t("cal.items") + " · " + t("cal.this_month")) + "</div></div></div>" +
    '<div class="cal-grid">' + dowLabels.map(function (d) { return '<div class="cal-dow">' + esc(d) + "</div>"; }).join("") + cells + "</div></div>";

  return head + '<div class="cal-wrap">' + grid + dayPanel + "</div>";
}


/* The appointment form is the shared record form plus one rule: no overlap on the day. */
if (typeof SCHEMAS !== "undefined") {
  SCHEMAS.appointments.onSave = function (candidate) {
    const c = appointmentConflicts(candidate, DB.data.appointments || []);
    if (!c.ok) { toast(t("cal.appt.bad_time"), "err"); return false; }
    if (c.clashes.length) {
      toast(t("cal.appt.clash") + ": " + c.clashes.map(function (x) { return x.start + "–" + x.end + " " + x.title; }).join(" · "), "err");
      return false;
    }
    return true;
  };
}
