/* ============================================================================
   NEXORA domain layer — calculations over stored data, no DOM access.
   Keeping these here means the UI only renders what the domain computes, and
   the same functions can run unchanged against a server-backed store.
   ========================================================================== */

function taskStats() {
  const d = DB.data; const today = todayISO();
  const open = d.tasks.filter((x) => x.status !== "done");
  const overdue = open.filter((x) => x.due && x.due < today);
  return { total: d.tasks.length, open: open.length, overdue: overdue.length, done: d.tasks.length - open.length, overdueList: overdue };
}

function projectProgress(p) {
  const ts = DB.data.tasks.filter((x) => x.projectId === p.id);
  if (!ts.length) return { pct: 0, done: 0, total: 0 };
  const done = ts.filter((x) => x.status === "done").length;
  return { pct: Math.round((done / ts.length) * 100), done, total: ts.length };
}

function moneySeries(monthCount) {
  const d = DB.data; const months = lastMonths(monthCount || 6);
  const paid = d.invoices.filter((i) => i.status === "paid");
  const rev = months.map((m) => paid.filter((i) => (i.issue || "").slice(0, 7) === m.key).reduce((a, b) => a + Number(b.amount || 0), 0));
  const exp = months.map((m) => d.expenses.filter((e) => (e.date || "").slice(0, 7) === m.key).reduce((a, b) => a + Number(b.amount || 0), 0));
  return { months, rev, exp };
}

function businessTotals() {
  const d = DB.data;
  const { rev, exp } = moneySeries(6);
  const revenue = rev.reduce((a, b) => a + b, 0);
  const expenses = exp.reduce((a, b) => a + b, 0);
  const openLeads = d.leads.filter((l) => l.stage !== "won" && l.stage !== "lost");
  const pipeline = openLeads.reduce((a, b) => a + Number(b.value || 0), 0);
  const weighted = openLeads.reduce((a, b) => a + Number(b.value || 0) * (Number(b.probability || 0) / 100), 0);
  const receivable = d.invoices.filter((i) => i.status === "sent" || i.status === "overdue").reduce((a, b) => a + Number(b.amount || 0), 0);
  const stockValue = d.inventory.reduce((a, b) => a + Number(b.qty || 0) * Number(b.cost || 0), 0);
  return { revenue, expenses, profit: revenue - expenses, pipeline, weighted, receivable, stockValue, openLeads: openLeads.length };
}

function computeAlerts() {
  const d = DB.data; const today = todayISO(); const out = [];
  const st = taskStats();
  if (st.overdue) out.push({ icon: "clock", title: L(st.overdue + " مهمة متأخرة", st.overdue + " overdue tasks"), sub: L("افتح المهام لمراجعة المتأخرات", "Open Tasks to review them"), href: "#/tasks" });
  const lateInv = d.invoices.filter((i) => i.status !== "paid" && i.due && i.due < today);
  if (lateInv.length) out.push({ icon: "wallet", title: L(lateInv.length + " فاتورة متأخرة السداد", lateInv.length + " overdue invoices"), sub: fmtMoney(lateInv.reduce((a, b) => a + Number(b.amount || 0), 0)), href: "#/finance/invoices" });
  const low = d.inventory.filter((i) => Number(i.qty) <= Number(i.reorder));
  if (low.length) out.push({ icon: "box", title: L(low.length + " صنف تحت حد إعادة الطلب", low.length + " items below reorder point"), sub: low.slice(0, 3).map((i) => pick(i, "name")).join(" · "), href: "#/inventory" });
  const risk = d.projects.filter((p) => p.status === "at_risk");
  if (risk.length) out.push({ icon: "alert", title: L(risk.length + " مشروع معرض للخطر", risk.length + " projects at risk"), sub: risk.map((p) => pick(p, "name")).join(" · "), href: "#/projects" });
  const pendLeave = pendingLeaveCount(d.leaves || []);
  if (pendLeave) out.push({ icon: "briefcase", title: L(pendLeave + " طلب إجازة محتاج موافقة", pendLeave + " leave requests need approval"), sub: L("افتح الإجازات للمراجعة", "Open Leave to review them"), href: "#/hr/leave" });
  return out;
}

/* Personal space calculations — separate store, never touches business data. */
function personalStats() {
  const P = DB.personal; const today = todayISO(); const month = today.slice(0, 7);
  const spend = P.expenses.filter((e) => (e.date || "").slice(0, 7) === month).reduce((a, b) => a + Number(b.amount || 0), 0);
  const budget = Number(P.settings.budget || 0);
  const openTasks = P.tasks.filter((x) => !x.done);
  const goalAvg = P.goals.length ? P.goals.reduce((a, g) => a + (g.target ? Math.min(100, (Number(g.current) / Number(g.target)) * 100) : 0), 0) / P.goals.length : 0;
  return { spend, budget, left: budget - spend, openTasks: openTasks.length, todayTasks: openTasks.filter((x) => x.due <= today).length, goalAvg: Math.round(goalAvg) };
}

/* Notifications are stored, not recomputed from scratch: each condition the data
   produces becomes one record with a stable key, so read state and history
   survive a reload, and a condition that goes away is marked resolved instead of
   silently vanishing. */
function notificationList() {
  const stored = Array.isArray(DB.data.notifications) ? DB.data.notifications : (DB.data.notifications = []);
  const alerts = computeAlerts();
  const live = {};
  const out = [];
  alerts.forEach((a) => {
    const key = a.href + "|" + a.title;
    live[key] = true;
    const found = stored.filter((n) => n.key === key)[0];
    if (found) { if (found.resolvedAt) { delete found.resolvedAt; } out.push(found); return; }
    const rec = {
      id: "ntf_" + Date.now().toString(36) + "_" + stored.length,
      key: key, icon: a.icon, title: a.title, sub: a.sub, href: a.href,
      read: false, createdAt: new Date().toISOString()
    };
    if (typeof Tenancy !== "undefined") Tenancy.stamp(rec);
    stored.unshift(rec);
    out.push(rec);
  });
  let changed = false;
  stored.forEach((n) => { if (!live[n.key] && !n.resolvedAt) { n.resolvedAt = new Date().toISOString(); changed = true; } });
  if (alerts.length && out.length !== stored.filter((n) => !n.resolvedAt).length) changed = true;
  if (changed || stored.length) DB.save();
  return out;
}
function unreadNotifications() {
  return (DB.data.notifications || []).filter((n) => !n.read && !n.resolvedAt).length;
}
function markNotificationRead(id) {
  const n = (DB.data.notifications || []).filter((x) => x.id === id)[0];
  if (!n || n.read) return false;
  n.read = true;
  n.readAt = new Date().toISOString();
  DB.save();
  return true;
}

/* ---------------------------------------------------------------------------
   Automation rules (browser version).
   Each rule reads the local data and either creates a task or changes one. A
   rule is idempotent: the tasks it creates carry an autoKey, so running it twice
   never creates a duplicate. Rules run only when the user presses Run now, because
   a browser tab cannot run in the background. Scheduled runs, webhooks, email and
   outside services need a server.
   -------------------------------------------------------------------------- */
const AUTO_RULES = [
  { key: "overdue_invoice", icon: "wallet",
    ar: "فاتورة متأخرة ← مهمة تحصيل", en: "Overdue invoice → collection task",
    dAr: "لكل فاتورة غير مسدّدة عدّى ميعادها، تتفتح مهمة تحصيل عاجلة.", dEn: "For every unpaid invoice past its due date, an urgent collection task is created." },
  { key: "low_stock", icon: "box",
    ar: "مخزون تحت الحد ← مهمة إعادة طلب", en: "Low stock → reorder task",
    dAr: "لكل صنف كميته عند حد إعادة الطلب أو أقل، تتفتح مهمة إعادة طلب.", dEn: "For every item at or below its reorder point, a reorder task is created." },
  { key: "escalate_task", icon: "clock",
    ar: "مهمة متأخرة ← رفع الأولوية", en: "Overdue task → raise priority",
    dAr: "أي مهمة لسه مخلصتش وعدّى ميعادها بتتحوّل لأولوية عاجلة.", dEn: "Any unfinished task past its due date is raised to urgent priority." }
];
function automationList() {
  if (!Array.isArray(DB.data.automations)) DB.data.automations = [];
  let added = false;
  AUTO_RULES.forEach((r) => {
    if (!DB.data.automations.some((a) => a.key === r.key)) {
      const rec = { id: "aut_" + r.key, key: r.key, enabled: false };
      if (typeof Tenancy !== "undefined") Tenancy.stamp(rec);
      DB.data.automations.push(rec); added = true;
    }
  });
  if (added) DB.save();
  return DB.data.automations;
}
function setAutomation(key, enabled) {
  const a = automationList().filter((x) => x.key === key)[0];
  if (!a) return false;
  a.enabled = !!enabled; DB.save(); return true;
}
function runAutomations() {
  const today = todayISO(); const rules = automationList();
  const on = (k) => rules.some((a) => a.key === k && a.enabled);
  const res = { created: 0, changed: 0, ran: 0 };
  const log = (rule, text) => {
    if (!Array.isArray(DB.data.autoLog)) DB.data.autoLog = [];
    const rec = { id: "alg_" + Date.now().toString(36) + "_" + DB.data.autoLog.length, rule: rule, text: text, at: new Date().toISOString() };
    if (typeof Tenancy !== "undefined") Tenancy.stamp(rec);
    DB.data.autoLog.unshift(rec);
    if (DB.data.autoLog.length > 60) DB.data.autoLog.length = 60;
  };
  const mk = (key, title, priority, desc) => {
    if (DB.data.tasks.some((x) => x.autoKey === key)) return false;
    const rec = { id: "tsk_auto_" + Date.now().toString(36) + "_" + res.created, title: title, projectId: "", assignee: "", due: today, status: "todo", priority: priority, desc: desc, autoKey: key };
    if (typeof Tenancy !== "undefined") Tenancy.stamp(rec);
    DB.data.tasks.unshift(rec); res.created++; return true;
  };
  if (on("overdue_invoice")) {
    res.ran++;
    DB.data.invoices.filter((i) => i.status !== "paid" && i.due && i.due < today).forEach((i) => {
      if (mk("inv:" + i.id, L("تحصيل الفاتورة ", "Collect invoice ") + i.number, "urgent", i.customer || "")) log("overdue_invoice", L("اتفتحت مهمة تحصيل للفاتورة ", "Collection task created for invoice ") + i.number);
    });
  }
  if (on("low_stock")) {
    res.ran++;
    DB.data.inventory.filter((i) => Number(i.qty) <= Number(i.reorder)).forEach((i) => {
      if (mk("stk:" + i.id, L("إعادة طلب: ", "Reorder: ") + pick(i, "name"), "high", i.sku || "")) log("low_stock", L("اتفتحت مهمة إعادة طلب لـ ", "Reorder task created for ") + pick(i, "name"));
    });
  }
  if (on("escalate_task")) {
    res.ran++;
    DB.data.tasks.filter((x) => x.status !== "done" && x.due && x.due < today && x.priority !== "urgent").forEach((x) => {
      x.priority = "urgent"; res.changed++; log("escalate_task", L("اتحوّلت المهمة لأولوية عاجلة: ", "Task raised to urgent: ") + x.title);
    });
  }
  if (res.created || res.changed) DB.save();
  return res;
}

/* Customer 360: one customer with everything the other modules hold about them.
   Records are linked by customer name (invoices, projects) and company (leads),
   because that is how the local data model references a customer. */
function customer360(id) {
  const d = DB.data; const c = d.customers.filter((x) => x.id === id)[0];
  if (!c) return null;
  const today = todayISO();
  const invoices = d.invoices.filter((i) => i.customer === c.name);
  const projects = d.projects.filter((p) => p.client === c.name);
  const leads = d.leads.filter((l) => l.company && l.company === c.company);
  const sum = (a, f) => a.reduce((s, x) => s + Number(f(x) || 0), 0);
  const projIds = projects.map((p) => p.id);
  const tasks = d.tasks.filter((x) => projIds.indexOf(x.projectId) > -1);
  return {
    customer: c, invoices: invoices, projects: projects, leads: leads, tasks: tasks,
    billed: sum(invoices, (i) => i.amount),
    paid: sum(invoices.filter((i) => i.status === "paid"), (i) => i.amount),
    outstanding: sum(invoices.filter((i) => i.status !== "paid"), (i) => i.amount),
    overdue: sum(invoices.filter((i) => i.status !== "paid" && i.due && i.due < today), (i) => i.amount),
    openTasks: tasks.filter((x) => x.status !== "done").length
  };
}

/* Dependency schedule for one project: forward pass (earliest start/finish) and
   backward pass (latest start, slack), so the critical path falls out of the numbers.
   Durations are task.days, falling back to the task's own start..due span, minimum 1. */
function scheduleProject(projectId) {
  const all = (DB.data.tasks || []).filter((t) => t.projectId === projectId);
  const byId = {};
  all.forEach((t) => { byId[t.id] = t; });
  const dur = (t) => {
    const d = Number(t.days);
    if (d > 0) return Math.round(d);
    if (t.start && t.due) return Math.max(1, daysBetween(t.start, t.due) + 1);
    return 1;
  };
  const indeg = {}, succ = {};
  all.forEach((t) => { indeg[t.id] = 0; succ[t.id] = []; });
  all.forEach((t) => {
    (t.deps || []).filter((d) => byId[d] && d !== t.id).forEach((d) => { indeg[t.id]++; succ[d].push(t.id); });
  });
  const queue = all.filter((t) => indeg[t.id] === 0).map((t) => t.id);
  const order = [];
  while (queue.length) {
    const id = queue.shift();
    order.push(id);
    succ[id].forEach((n) => { indeg[n]--; if (indeg[n] === 0) queue.push(n); });
  }
  const start = (DB.data.projects.find((p) => p.id === projectId) || {}).start || todayISO();
  if (order.length !== all.length) {
    const stuck = all.filter((t) => order.indexOf(t.id) === -1).map((t) => t.title);
    return { ok: false, reason: "cycle", stuck, start };
  }
  const es = {}, ef = {};
  order.forEach((id) => {
    const deps = (byId[id].deps || []).filter((d) => byId[d]);
    es[id] = deps.length ? Math.max.apply(null, deps.map((d) => ef[d])) : 0;
    ef[id] = es[id] + dur(byId[id]);
  });
  const total = order.reduce((m, id) => Math.max(m, ef[id]), 0);
  const ls = {}, lf = {};
  order.slice().reverse().forEach((id) => {
    lf[id] = succ[id].length ? Math.min.apply(null, succ[id].map((n) => ls[n])) : total;
    ls[id] = lf[id] - dur(byId[id]);
  });
  const rows = order.map((id) => {
    const slack = ls[id] - es[id];
    return {
      id, title: byId[id].title, days: dur(byId[id]), deps: (byId[id].deps || []).length,
      es: es[id], ef: ef[id], slack,
      esDate: addDaysISO(start, es[id]), efDate: addDaysISO(start, ef[id]),
      critical: slack === 0
    };
  });
  return { ok: true, start, rows, total, critical: rows.filter((r) => r.critical).map((r) => r.title) };
}

function addDaysISO(isoDate, days) {
  const d = new Date(isoDate + "T00:00:00");
  d.setDate(d.getDate() + Number(days || 0));
  const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}

/* What has to be ordered, and how much. The suggested quantity is the shortfall to the
   reorder point, raised to the economic order quantity when the item carries the cost
   inputs for it, so the number is computed rather than typed. */
function reorderPlan() {
  return (DB.data.inventory || []).filter((i) => Number(i.qty) <= Number(i.reorder)).map((i) => {
    const shortfall = Math.max(0, Number(i.reorder) - Number(i.qty));
    let qty = shortfall || 1;
    if (i.demand && i.orderCost && i.holdCost && typeof OR !== "undefined" && OR.eoq) {
      const e = OR.eoq({ demand: i.demand, orderCost: i.orderCost, holdCost: i.holdCost, lead: i.lead || 0, dev: i.dev || 0, service: 95 });
      if (e && isFinite(e.q) && e.q > 0) qty = Math.max(shortfall, Math.round(e.q));
    }
    const unitCost = Number(i.cost || 0);
    return { itemId: i.id, name: typeof pick === "function" ? pick(i, "name") : i.name, sku: i.sku || "", qty, unitCost, total: qty * unitCost };
  });
}

function purchaseTotal(po) {
  return (po.lines || []).reduce((a, l) => a + Number(l.qty || 0) * Number(l.unitCost || 0), 0);
}

function createPurchaseFromReorder() {
  const lines = reorderPlan();
  if (!lines.length) return null;
  const po = {
    id: "po-" + Date.now().toString(36),
    date: todayISO(), status: "open",
    supplier: (lines.length === 1 ? "" : ""),
    lines
  };
  Store.add("purchases", po);
  return po;
}

/* Receiving is the only thing that moves stock here. It refuses a second receive on the
   same order, so stock can never be counted twice, and it reports a line whose item is gone. */
function receivePurchase(poId) {
  const po = (DB.data.purchases || []).find((p) => p.id === poId);
  if (!po) return { ok: false, reason: "missing" };
  if (po.status === "received") return { ok: false, reason: "already" };
  const added = [], skipped = [];
  (po.lines || []).forEach((l) => {
    const it = (DB.data.inventory || []).find((x) => x.id === l.itemId);
    if (!it) { skipped.push(l.itemId); return; }
    it.qty = Number(it.qty || 0) + Number(l.qty || 0);
    added.push({ itemId: it.id, qty: Number(l.qty || 0) });
  });
  po.status = "received";
  po.receivedAt = todayISO();
  Store.flush();
  return { ok: true, added, skipped };
}

/* ---------------- HR: attendance and leave ----------------
   The working week here is Sunday to Thursday, so a Friday or a Saturday never counts as
   a working day and a weekend never eats a leave day. Everything in this block is pure
   except the three writes at the bottom: the same functions run in the browser and in the
   node test file, so the numbers on the HR screen are the numbers the tests check. */
const HR_WEEKEND = [5, 6];
const LEAVE_ENTITLEMENT = 21;
function parseISODate(isoDate) {
  const p = String(isoDate || "").split("-");
  if (p.length !== 3) return null;
  const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  return isNaN(d.getTime()) ? null : d;
}
function isoOfDate(d) {
  const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}
function isWorkday(isoDate) {
  const d = parseISODate(isoDate);
  if (!d) return false;
  return HR_WEEKEND.indexOf(d.getDay()) === -1;
}
function workdaysBetween(fromISO, toISO) {
  const a = parseISODate(fromISO), b = parseISODate(toISO);
  if (!a || !b || b < a) return 0;
  let n = 0;
  const d = new Date(a.getTime());
  while (d <= b) { if (isWorkday(isoOfDate(d))) n++; d.setDate(d.getDate() + 1); }
  return n;
}
function minutesOf(hhmm) {
  const p = String(hhmm || "").split(":");
  if (p.length < 2) return null;
  const h = Number(p[0]), m = Number(p[1]);
  if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}
/* Hours worked, to a tenth of an hour, or null when the times do not make a day. */
function hoursBetween(inTime, outTime) {
  const a = minutesOf(inTime), b = minutesOf(outTime);
  if (a == null || b == null || b <= a) return null;
  return Math.round((b - a) / 6) / 10;
}
function shiftStart(emp) { return (emp && emp.shiftStart) || "09:00"; }
function isLate(rec, emp) {
  const a = minutesOf(rec && rec.in), s = minutesOf(shiftStart(emp));
  return a != null && s != null && a > s;
}
/* Leave is counted in working days, inclusive of both dates. */
function leaveDays(lv) { return lv ? workdaysBetween(lv.from, lv.to) : 0; }
function leaveDaysInRange(lv, fromISO, toISO) {
  if (!lv || !lv.from || !lv.to) return 0;
  const from = lv.from > fromISO ? lv.from : fromISO;
  const to = lv.to < toISO ? lv.to : toISO;
  return from > to ? 0 : workdaysBetween(from, to);
}
/* Accrued annual allowance: the year's entitlement earned pro rata from the later of
   1 January and the hire date, up to the month the balance is asked for. Half days are
   the smallest unit, and only approved annual leave is deducted. */
function leaveBalance(emp, leaves, asOfISO) {
  const asOf = asOfISO || todayISO();
  const year = asOf.slice(0, 4);
  const yearStart = year + "-01-01";
  const entitlement = Number((emp && emp.leaveEntitlement) || LEAVE_ENTITLEMENT);
  const start = emp && emp.hired && emp.hired > yearStart ? emp.hired : yearStart;
  const s = parseISODate(start), e = parseISODate(asOf);
  let accrued = 0;
  if (s && e && e >= s) {
    const months = Math.min(12, (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth()) + 1);
    accrued = Math.round((entitlement * months) / 12 * 2) / 2;
  }
  const mine = (leaves || []).filter((l) => l.empId === (emp && emp.id) && (l.from || "").slice(0, 4) === year);
  const sumOf = (status, type) => mine.filter((l) => l.status === status && l.type === type)
    .reduce((a, l) => a + leaveDaysInRange(l, yearStart, year + "-12-31"), 0);
  const used = sumOf("approved", "annual");
  const pending = sumOf("pending", "annual");
  return {
    entitlement: entitlement,
    accrued: accrued,
    used: used,
    pending: pending,
    remaining: Math.max(0, Math.round((accrued - used) * 2) / 2),
    sick: sumOf("approved", "sick"),
    unpaid: sumOf("approved", "unpaid")
  };
}
/* The register for a date range: who showed up, who was late, who was out, and the hours
   actually worked. Absence is a working day in the range with neither a record nor an
   approved leave, never a guess. */
function attendanceStats(records, employees, leaves, fromISO, toISO) {
  /* Absence can only be claimed for days the register actually covers, so the window
     starts at the earliest record in the range. A register with no records reports no
     data rather than a screen full of absences. */
  const inRange = (records || []).filter((r) => r.date >= fromISO && r.date <= toISO);
  const firstRec = inRange.reduce((a, r) => (!a || r.date < a ? r.date : a), "");
  const startISO = firstRec && firstRec > fromISO ? firstRec : fromISO;
  const total = firstRec ? workdaysBetween(startISO, toISO) : 0;
  const rows = (employees || []).filter((emp) => emp.status !== "ended").map((emp) => {
    const mine = (records || []).filter((r) => r.empId === emp.id && r.date >= fromISO && r.date <= toISO);
    const present = mine.filter((r) => r.status !== "absent").length;
    const late = mine.filter((r) => r.status === "late" || (r.status !== "absent" && isLate(r, emp))).length;
    const hours = mine.reduce((a, r) => { const h = hoursBetween(r.in, r.out); return a + (h == null ? 0 : h); }, 0);
    const onLeave = (leaves || []).filter((l) => l.empId === emp.id && l.status === "approved")
      .reduce((a, l) => a + leaveDaysInRange(l, fromISO, toISO), 0);
    const expected = Math.max(0, total - onLeave);
    return {
      empId: emp.id, name: typeof pick === "function" ? pick(emp, "name") : emp.name,
      present: present, late: late, onLeave: onLeave, absent: Math.max(0, expected - present),
      hours: Math.round(hours * 10) / 10, expected: expected,
      rate: expected ? Math.round((present / expected) * 100) : 0
    };
  });
  const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  return {
    days: total, rows: rows, present: sum("present"), late: sum("late"), absent: sum("absent"),
    hours: Math.round(sum("hours") * 10) / 10, expected: sum("expected"),
    rate: sum("expected") ? Math.round((sum("present") / sum("expected")) * 100) : 0,
    noData: !firstRec
  };
}
/* One person's line for one date, and what the register can do next. */
function attendanceToday(empId, records, dateISO) {
  const date = dateISO || todayISO();
  const rec = (records || []).filter((r) => r.empId === empId && r.date === date)[0] || null;
  const open = !!(rec && rec.in && !rec.out);
  return { record: rec, open: open, canIn: !rec, canOut: open };
}
function pendingLeaveCount(leaves) {
  return (leaves || []).filter((l) => l.status === "pending").length;
}

/* ---- the three writes: check in, check out, decide a leave request ---- */
function clockHHMM() {
  const d = new Date(); const p = (n) => String(n).padStart(2, "0");
  return p(d.getHours()) + ":" + p(d.getMinutes());
}
function checkIn(empId, atHHMM, dateISO) {
  const date = dateISO || todayISO();
  const emp = (DB.data.employees || []).filter((e) => e.id === empId)[0];
  if (!emp) return { ok: false, reason: "no-employee" };
  if (!isWorkday(date)) return { ok: false, reason: "weekend" };
  const existing = (DB.data.attendance || []).filter((r) => r.empId === empId && r.date === date)[0];
  if (existing) return { ok: false, reason: "already" };
  const at = atHHMM || clockHHMM();
  const rec = { id: uid("att"), empId: empId, date: date, in: at, out: "", status: isLate({ in: at }, emp) ? "late" : "present" };
  Store.add("attendance", rec);
  return { ok: true, record: rec };
}
function checkOut(empId, atHHMM, dateISO) {
  const date = dateISO || todayISO();
  const rec = (DB.data.attendance || []).filter((r) => r.empId === empId && r.date === date)[0];
  if (!rec) return { ok: false, reason: "no-record" };
  if (rec.out) return { ok: false, reason: "already" };
  const at = atHHMM || clockHHMM();
  const hours = hoursBetween(rec.in, at);
  if (hours == null) return { ok: false, reason: "bad-time" };
  rec.out = at;
  Store.flush();
  return { ok: true, record: rec, hours: hours };
}
/* A request is decided once. Approving more days than the balance holds is allowed but
   reported, so the screen can say so instead of the balance going quietly negative. */
function decideLeave(id, status) {
  const lv = (DB.data.leaves || []).filter((l) => l.id === id)[0];
  if (!lv) return { ok: false, reason: "missing" };
  if (lv.status !== "pending") return { ok: false, reason: "decided" };
  if (status !== "approved" && status !== "rejected") return { ok: false, reason: "bad-status" };
  const emp = (DB.data.employees || []).filter((e) => e.id === lv.empId)[0];
  const days = leaveDays(lv);
  let warn = "";
  if (status === "approved" && emp && lv.type === "annual" && days > leaveBalance(emp, DB.data.leaves, todayISO()).remaining) warn = "over";
  lv.status = status;
  lv.decided = todayISO();
  Store.flush();
  return { ok: true, days: days, warn: warn };
}

/* ---------------- Appointments ----------------
   A real diary entry: a date and a start and end time. Two appointments on the same day
   may not overlap, and the check that refuses the overlap is the same function the screen
   uses, so a clash can never be saved from the interface either. */
function appointmentSpan(a) {
  const s = minutesOf(a && a.start), e = minutesOf(a && a.end);
  if (s == null || e == null || e <= s) return null;
  return { s: s, e: e };
}
/* Two spans clash when each starts before the other ends; touching ends do not clash. */
function spansClash(x, y) { return x.s < y.e && x.e > y.s; }
function appointmentConflicts(candidate, appointments) {
  const span = appointmentSpan(candidate);
  if (!span) return { ok: false, reason: "bad-time", clashes: [] };
  if (!candidate.date) return { ok: false, reason: "no-date", clashes: [] };
  const clashes = (appointments || []).filter(function (a) {
    if (!a || a.id === candidate.id || a.date !== candidate.date) return false;
    const other = appointmentSpan(a);
    return other ? spansClash(span, other) : false;
  });
  return { ok: true, reason: clashes.length ? "clash" : "", clashes: clashes };
}
function appointmentsOn(dateISO, appointments) {
  return (appointments || []).filter(function (a) { return a.date === dateISO; })
    .sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); });
}
function appointmentHours(a) {
  const span = appointmentSpan(a);
  return span ? Math.round((span.e - span.s) / 6) / 10 : 0;
}
/* Busiest day and booked hours in a month, computed from the appointments themselves. */
function appointmentMonthStats(monthKey) {
  const mine = (DB.data.appointments || []).filter(function (a) { return String(a.date || "").slice(0, 7) === monthKey; });
  const byDay = {};
  mine.forEach(function (a) { byDay[a.date] = (byDay[a.date] || 0) + 1; });
  let busiest = "", most = 0;
  Object.keys(byDay).forEach(function (d) { if (byDay[d] > most) { most = byDay[d]; busiest = d; } });
  return {
    count: mine.length,
    hours: Math.round(mine.reduce(function (a, x) { return a + appointmentHours(x); }, 0) * 10) / 10,
    busiest: busiest,
    busiestCount: most
  };
}
function removeAppointment(id) {
  const a = (DB.data.appointments || []).filter(function (x) { return x.id === id; })[0];
  if (!a) return { ok: false, reason: "missing" };
  Store.remove("appointments", id);
  return { ok: true };
}
