/* ---- auto.js ---- */
/* ============================================================================
   NEXORA automation — a real rule builder over the stored data.
   A rule is a trigger (a condition over the store), an optional number, and an
   action. Running a rule evaluates the condition now and applies the action to
   every matching record. Each record the engine creates carries a marker, so
   running the same rule twice never duplicates anything, and a second run
   reports how many matches it skipped.
   A browser tab cannot run while it is closed, so rules run only when the user
   presses Run. Scheduled runs, webhooks, email and outside services need a
   server; API.automationHook() in api.js is the seam for that.
   ========================================================================== */

const AUTO_TRIGGERS = [
  { k: "invoice_overdue", icon: "wallet", param: "days", def: 0 },
  { k: "invoice_amount", icon: "wallet", param: "amount", def: 5000 },
  { k: "stock_low", icon: "alert", param: "", def: 0 },
  { k: "task_overdue", icon: "clock", param: "days", def: 0 },
  { k: "leave_pending", icon: "briefcase", param: "", def: 0 },
  { k: "customer_idle", icon: "users", param: "days", def: 60 },
  { k: "expense_large", icon: "wallet", param: "amount", def: 5000 },
  { k: "project_deadline", icon: "clock", param: "days", def: 7 }
];
const AUTO_ACTIONS = [
  { k: "create_task", icon: "plus" },
  { k: "create_note", icon: "edit" },
  { k: "raise_priority", icon: "alert" }
];
function autoTrigger(k) { return AUTO_TRIGGERS.filter(function (x) { return x.k === k; })[0] || null; }
function autoAction(k) { return AUTO_ACTIONS.filter(function (x) { return x.k === k; })[0] || null; }
function autoDays(a, b) { return Math.round((Date.parse(a) - Date.parse(b)) / 86400000); }
function autoId(pre) { return pre + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

/* Five starter rules, all off until the user turns one on. */
const AUTO_SEED = [
  { id: "aut_overdue_invoice", name: "تحصيل الفواتير المتأخرة", nameEn: "Collect overdue invoices", trigger: "invoice_overdue", param: 0, action: "create_task", priority: "urgent", enabled: false },
  { id: "aut_low_stock", name: "إعادة طلب الأصناف الناقصة", nameEn: "Reorder low stock", trigger: "stock_low", param: 0, action: "create_task", priority: "high", enabled: false },
  { id: "aut_overdue_task", name: "رفع أولوية المهام المتأخرة", nameEn: "Raise overdue task priority", trigger: "task_overdue", param: 0, action: "raise_priority", priority: "urgent", enabled: false },
  { id: "aut_leave", name: "متابعة طلبات الإجازة المعلقة", nameEn: "Chase pending leave requests", trigger: "leave_pending", param: 0, action: "create_task", priority: "medium", enabled: false },
  { id: "aut_idle_customer", name: "متابعة عميل من غير فواتير", nameEn: "Follow up a quiet customer", trigger: "customer_idle", param: 60, action: "create_note", priority: "low", enabled: false }
];

/* Rules live in the store, so they are exported with the backup and carried by
   the tenancy stamp like every other record. Old records that only carried a
   fixed `key` are migrated to the trigger/action shape once. */
function automationList() {
  if (!Array.isArray(DB.data.automations)) DB.data.automations = [];
  let changed = false;
  const legacy = {
    overdue_invoice: { trigger: "invoice_overdue", action: "create_task", priority: "urgent" },
    low_stock: { trigger: "stock_low", action: "create_task", priority: "high" },
    escalate_task: { trigger: "task_overdue", action: "raise_priority", priority: "urgent" }
  };
  DB.data.automations.forEach(function (a) {
    if (a.key && !a.trigger) {
      const m = legacy[a.key] || legacy.overdue_invoice;
      a.trigger = m.trigger; a.param = a.param === undefined ? 0 : a.param; a.action = m.action;
      a.priority = a.priority || m.priority; a.name = a.name || a.key; a.nameEn = a.nameEn || a.key;
      delete a.key; changed = true;
    }
  });
  AUTO_SEED.forEach(function (r) {
    if (!DB.data.automations.some(function (a) { return a.id === r.id; })) {
      const rec = { id: r.id, name: r.name, nameEn: r.nameEn, trigger: r.trigger, param: r.param, action: r.action, priority: r.priority, title: "", enabled: !!r.enabled };
      if (typeof Tenancy !== "undefined") Tenancy.stamp(rec);
      DB.data.automations.push(rec); changed = true;
    }
  });
  if (changed) DB.save();
  return DB.data.automations;
}
function setAutomation(idOrKey, enabled) {
  const a = automationList().filter(function (x) { return x.id === idOrKey || x.key === idOrKey; })[0];
  if (!a) return false;
  a.enabled = !!enabled; DB.save(); return true;
}
function autoEmpName(id) {
  const e = (DB.data.employees || []).filter(function (x) { return x.id === id; })[0];
  return e ? pick(e, "name") : String(id || "");
}

/* The condition, evaluated against the store as it is right now. Every match
   carries a stable key so an action can be applied once and only once. */
function ruleItems(rule) {
  const d = DB.data, today = todayISO(), n = Number(rule.param || 0);
  const t = rule.trigger;
  if (t === "invoice_overdue") {
    return (d.invoices || []).filter(function (i) { return i.status !== "paid" && i.due && autoDays(today, i.due) > n; })
      .map(function (i) { return { kind: "invoice", id: i.id, key: "inv:" + i.id, label: (i.number || i.id) + (i.customer ? " · " + i.customer : ""), days: autoDays(today, i.due) }; });
  }
  if (t === "invoice_amount") {
    return (d.invoices || []).filter(function (i) { return i.status !== "paid" && Number(i.amount || 0) >= n; })
      .map(function (i) { return { kind: "invoice", id: i.id, key: "inv:" + i.id, label: (i.number || i.id) + " · " + fmtMoney(i.amount) }; });
  }
  if (t === "stock_low") {
    return (d.inventory || []).filter(function (i) { return Number(i.qty || 0) <= Number(i.reorder || 0); })
      .map(function (i) { return { kind: "item", id: i.id, key: "stk:" + i.id, label: pick(i, "name") + " · " + Number(i.qty || 0) }; });
  }
  if (t === "task_overdue") {
    return (d.tasks || []).filter(function (x) { return x.status !== "done" && x.due && autoDays(today, x.due) > n; })
      .map(function (x) { return { kind: "task", id: x.id, key: "tsk:" + x.id, label: x.title || x.id, days: autoDays(today, x.due) }; });
  }
  if (t === "leave_pending") {
    return (d.leaves || []).filter(function (l) { return l.status === "pending"; })
      .map(function (l) { return { kind: "leave", id: l.id, key: "lv:" + l.id, label: autoEmpName(l.empId) + " · " + l.from + " → " + l.to }; });
  }
  if (t === "customer_idle") {
    return (d.customers || []).filter(function (c) {
      const mine = (d.invoices || []).filter(function (i) { return i.customer === c.name; });
      if (!mine.length) return false;
      const last = mine.map(function (i) { return i.issue || ""; }).sort().pop() || "";
      return !last || autoDays(today, last) >= n;
    }).map(function (c) { return { kind: "customer", id: c.id, key: "cus:" + c.id, label: pick(c, "name") }; });
  }
  if (t === "expense_large") {
    const month = today.slice(0, 7);
    return (d.expenses || []).filter(function (e) { return Number(e.amount || 0) >= n && String(e.date || "").slice(0, 7) === month; })
      .map(function (e) { return { kind: "expense", id: e.id, key: "exp:" + e.id, label: String(e.category || "") + " · " + fmtMoney(e.amount) }; });
  }
  if (t === "project_deadline") {
    return (d.projects || []).filter(function (p) {
      if (p.status === "done" || !p.end) return false;
      const left = autoDays(p.end, today);
      return left >= 0 && left <= n;
    }).map(function (p) { return { kind: "project", id: p.id, key: "prj:" + p.id, label: pick(p, "name"), days: autoDays(p.end, today) }; });
  }
  return [];
}

/* A trigger and an action that cannot work together are refused rather than
   silently doing nothing. */
function ruleCheck(rule) {
  if (!autoTrigger(rule.trigger)) return L("اختر شرطًا من القائمة.", "Choose a trigger from the list.");
  if (!autoAction(rule.action)) return L("اختر إجراءً من القائمة.", "Choose an action from the list.");
  if (rule.action === "raise_priority" && rule.trigger !== "task_overdue") {
    return L("رفع الأولوية بيشتغل مع شرط «مهمة متأخرة» بس.", "Raise priority works only with the overdue-task trigger.");
  }
  if (rule.param !== undefined && rule.param !== null && rule.param !== "" && isNaN(Number(rule.param))) {
    return L("الرقم في الشرط مش صحيح.", "The number in the condition is not valid.");
  }
  return "";
}
function ruleValid(rule) { return ruleCheck(rule) === ""; }

function autoLog(rule, res) {
  if (!Array.isArray(DB.data.autoLog)) DB.data.autoLog = [];
  const text = L(
    pick(rule, "name") + ": " + res.matched + " مطابق، " + res.created + " اتفتح، " + res.changed + " اتعدّل، " + res.skipped + " متكرر اتخطى",
    pick(rule, "name") + ": " + res.matched + " matched, " + res.created + " created, " + res.changed + " changed, " + res.skipped + " already done"
  );
  const rec = { id: autoId("alg"), rule: rule.id, ruleName: pick(rule, "name"), text: text, matched: res.matched, created: res.created, changed: res.changed, skipped: res.skipped, at: new Date().toISOString() };
  if (typeof Tenancy !== "undefined") Tenancy.stamp(rec);
  DB.data.autoLog.unshift(rec);
  if (DB.data.autoLog.length > 60) DB.data.autoLog.length = 60;
}

function ruleTitle(rule, item) {
  const custom = String(rule.title || "").trim();
  if (custom) return custom.split("{name}").join(item.label);
  if (rule.action === "create_note") return L("ملاحظة: ", "Note: ") + item.label;
  return L("متابعة: ", "Follow up: ") + item.label;
}

/* Apply one rule. Returns what it matched, created, changed and skipped. */
function ruleRun(rule) {
  const res = { matched: 0, created: 0, changed: 0, skipped: 0, invalid: false };
  const items = ruleItems(rule);
  res.matched = items.length;
  if (!ruleValid(rule)) { res.invalid = true; return res; }
  const today = todayISO();
  const d = DB.data;
  items.forEach(function (it) {
    const mark = "rl:" + rule.id + ":" + it.key;
    if (rule.action === "create_task") {
      if (!Array.isArray(d.tasks)) d.tasks = [];
      if (d.tasks.some(function (x) { return x.autoKey === mark; })) { res.skipped++; return; }
      const rec = {
        id: autoId("tsk"), title: ruleTitle(rule, it), projectId: it.kind === "project" ? it.id : "", assignee: "",
        start: today, due: today, status: "todo", priority: rule.priority || "high",
        desc: L("اتفتحت تلقائيًا من قاعدة: ", "Created automatically by the rule: ") + pick(rule, "name"), autoKey: mark
      };
      if (typeof Tenancy !== "undefined") Tenancy.stamp(rec);
      d.tasks.unshift(rec); res.created++;
    } else if (rule.action === "create_note") {
      if (!Array.isArray(d.notes)) d.notes = [];
      if (d.notes.some(function (x) { return x.autoKey === mark; })) { res.skipped++; return; }
      const rec = {
        id: autoId("nt"), title: ruleTitle(rule, it), tags: "automation",
        body: L("اتكتبت تلقائيًا من قاعدة الأتمتة «", "Written automatically by the automation rule \"") + pick(rule, "name") + L("» بسبب: ", "\" because: ") + it.label,
        link: "", pinned: false, updated: today, autoKey: mark
      };
      if (typeof Tenancy !== "undefined") Tenancy.stamp(rec);
      d.notes.unshift(rec); res.created++;
    } else if (rule.action === "raise_priority") {
      const tk = (d.tasks || []).filter(function (x) { return x.id === it.id; })[0];
      if (!tk || tk.priority === "urgent") { res.skipped++; return; }
      tk.priority = "urgent"; res.changed++;
    }
  });
  rule.lastRun = new Date().toISOString();
  rule.lastMatched = items.length;
  autoLog(rule, res);
  DB.save();
  return res;
}

/* Run every enabled rule. Called only from the Run button. */
function runAutomations() {
  const rules = automationList().filter(function (r) { return r.enabled; });
  const tot = { rules: rules.length, matched: 0, created: 0, changed: 0, skipped: 0, invalid: 0 };
  rules.forEach(function (r) {
    const o = ruleRun(r);
    tot.matched += o.matched; tot.created += o.created; tot.changed += o.changed; tot.skipped += o.skipped;
    if (o.invalid) tot.invalid++;
  });
  return tot;
}

/* ------------------------------------------------------------------ screen */
function viewAutomation() {
  const rules = automationList();
  const logs = DB.data.autoLog || [];
  const on = rules.filter(function (r) { return r.enabled; }).length;
  const matchedNow = rules.reduce(function (s, r) { return s + (ruleValid(r) ? ruleItems(r).length : 0); }, 0);
  const last = logs.length ? logs[0].at : "";
  const head = '<div class="page-head"><div><h1>' + esc(t("au.title")) + '</h1><p class="sub">' + esc(t("au.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-ghost" data-act="new" data-schema="automations">' + icon("plus", 15) + esc(t("au.new")) + "</button>" +
    '<button class="btn btn-primary" data-act="autorun">' + icon("zap", 15) + esc(t("au.run")) + "</button></div></div>";
  const kpis = '<div class="kpis">' +
    kpi(t("au.k.rules"), String(rules.length), t("au.k.rules_foot")) +
    kpi(t("au.k.on"), String(on), t("au.k.on_foot")) +
    kpi(t("au.k.matched"), String(matchedNow), t("au.k.matched_foot")) +
    kpi(t("au.k.last"), last ? fmtDate(last.slice(0, 10)) : "—", t("au.k.last_foot")) + "</div>";

  const paramText = function (r, tg) {
    const n = Number(r.param || 0);
    if (!tg || !tg.param) return "";
    const op = r.trigger === "project_deadline" ? "\u2264" : "\u2265";
    if (tg.param === "days") return n === 0 ? "" : op + " " + n + " " + t("au.unit.days");
    return op + " " + fmtMoney(n);
  };
  const rows = rules.map(function (r) {
    const tg = autoTrigger(r.trigger), ac = autoAction(r.action);
    const items = ruleValid(r) ? ruleItems(r) : [];
    return '<tr><td><div style="font-weight:600">' + esc(pick(r, "name")) + "</div>" +
      '<div class="small muted">' + (tg ? esc(t("au.tr." + tg.k)) + (tg.param ? " " + esc(paramText(r, tg)) : "") : esc(t("au.bad_trigger"))) + " \u2192 " + (ac ? esc(t("au.ac." + ac.k)) : esc(t("au.bad_action"))) + "</div></td>" +
      '<td class="num">' + (ruleValid(r) ? esc(String(items.length)) : '<span class="badge b-warn">' + esc(t("au.invalid")) + "</span>") + "</td>" +
      '<td><button class="chip' + (r.enabled ? " is-active" : "") + '" data-act="autotoggle" data-key="' + esc(r.id) + '" aria-pressed="' + (r.enabled ? "true" : "false") + '">' + esc(r.enabled ? t("au.on") : t("au.off")) + "</button></td>" +
      "<td>" + rowActions("automations", r.id) + "</td></tr>";
  }).join("");

  const table = rules.length
    ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(t("au.col.rule")) + "</th><th>" + esc(t("au.col.matches")) + "</th><th>" + esc(t("au.col.state")) + "</th><th></th></tr></thead><tbody>" + rows + "</tbody></table></div>"
    : emptyState(t("au.empty"), t("au.sub"), "zap");

  const logList = logs.length
    ? '<div class="stack" style="gap:8px">' + logs.slice(0, 12).map(function (g) {
      return '<div class="small" data-autolog="1" style="display:flex;gap:9px;align-items:flex-start"><span class="muted num" style="white-space:nowrap">' + esc(fmtDate(String(g.at || "").slice(0, 10))) + "</span><span>" + esc(g.text || "") + "</span></div>";
    }).join("") + "</div>"
    : '<p class="small muted">' + esc(t("au.log.empty")) + "</p>";

  return head + kpis +
    card(t("au.rules"), t("au.rules_sub"), table) +
    '<div style="margin-top:16px">' + card(t("au.log"), t("au.log_sub"), logList) + "</div>" +
    '<div style="margin-top:16px">' + card(t("au.server"), "", '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(t("au.server_note")) + "</span></div>") + "</div>";
}
