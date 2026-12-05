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
