/* ============================================================================
   NEXORA module 5.7 - the agent workforce, as arithmetic.

   The specification asks for a team of specialised agents working in a
   coordinated way according to tasks and permissions, with a lead agent that
   distributes the task to the specialists and gathers the results into one
   report.

   Every agent here is a computation over records this device already holds -
   invoices, leads, attendance, procedures and their runs, projects, purchase
   orders, personal tasks. None of them writes prose and none of them invents a
   figure: each returns a finding with the number behind it, labelled as a fact
   computed from the records, an estimate, or a suggestion. The lead agent
   decides which agents a request needs, honours each agent's permission, and
   merges what comes back into one report. A suggestion becomes a real record
   only when the person presses the button, and every run is written to the
   audit trail.

   Pure logic: no DOM, no storage, no timers. The node tests run this file.
   ========================================================================== */
const AWX = (function () {
  const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
  const str = (x) => String(x == null ? "" : x);
  const r2 = (n) => Math.round(num(n) * 100) / 100;

  function dayMs(v) { const t = Date.parse(str(v).slice(0, 10) + "T00:00:00"); return Number.isFinite(t) ? t : null; }
  function daysBetween(a, b) { const x = dayMs(a), y = dayMs(b); return x === null || y === null ? null : Math.round((x - y) / 864e5); }
  function monthOf(v) { const s = str(v).slice(0, 7); return /^\d{4}-\d{2}$/.test(s) ? s : ""; }
  function monthBefore(m) {
    const y = Number(str(m).slice(0, 4)), mm = Number(str(m).slice(5, 7));
    if (!y || !mm) return "";
    return new Date(Date.UTC(y, mm - 2, 1)).toISOString().slice(0, 7);
  }
  function sumBy(list, f) { return (list || []).reduce((s, x) => s + num(f(x)), 0); }
  function pct(a, b) { return num(b) ? r2((num(a) / num(b)) * 100) : null; }
  function rows(ctx, k) { const d = (ctx && ctx.data) || {}; return Array.isArray(d[k]) ? d[k] : []; }
  function prows(ctx, k) { const p = (ctx && ctx.personal) || {}; return Array.isArray(p[k]) ? p[k] : []; }
  function today(ctx) { return str((ctx && ctx.today) || new Date().toISOString().slice(0, 10)); }

  const DONE = ["done", "closed", "complete", "completed", "canceled", "cancelled"];
  const openTask = (t) => !!t && DONE.indexOf(str(t.status).toLowerCase()) === -1;
  const PRIO = { urgent: 4, high: 3, medium: 2, low: 1 };
  const weight = (t) => PRIO[str(t.priority).toLowerCase()] || 2;

  function finding(code, kind, figure, params, severity, action) {
    return { code: code, kind: kind, figure: figure, params: params || {}, severity: severity || 1, action: action || null };
  }
  /* a result is "ok" when it has findings, "clear" when it read real records and
     found nothing to raise, "nodata" when there were no records to read at all */
  function out(findings, figures, outside) {
    return { status: findings.length ? "ok" : (figures && figures.__records ? "clear" : "nodata"), findings: findings, figures: figures || {}, outside: !!outside };
  }
  function rec(n) { return { __records: n }; }
  function none() { return { status: "nodata", findings: [], figures: {}, outside: false }; }

  /* ------------------------------- finance -------------------------------- */
  function finance(ctx) {
    const inv = rows(ctx, "invoices"), exp = rows(ctx, "expenses"), t = today(ctx);
    if (!inv.length && !exp.length) return none();
    const f = [];
    const overdue = inv.filter((i) => str(i.status) !== "paid" && i.due && daysBetween(t, i.due) > 0);
    const overdueValue = sumBy(overdue, (i) => i.amount);
    const invoiced = sumBy(inv, (i) => i.amount);
    const paid = sumBy(inv.filter((i) => str(i.status) === "paid"), (i) => i.amount);
    const collection = pct(paid, invoiced);
    const m = monthOf(t), pm = monthBefore(m);
    const revNow = sumBy(inv.filter((i) => monthOf(i.issue || i.date) === m), (i) => i.amount);
    const revPrev = sumBy(inv.filter((i) => monthOf(i.issue || i.date) === pm), (i) => i.amount);
    const spentNow = sumBy(exp.filter((e) => monthOf(e.date) === m), (e) => e.amount);
    if (overdue.length) {
      const big = overdue.slice().sort((a, b) => num(b.amount) - num(a.amount))[0];
      f.push(finding("fin_overdue", "fact", overdue.length, { value: r2(overdueValue), customer: str(big.customer || big.number) }, overdueValue > invoiced * 0.2 ? 3 : 2));
      f.push(finding("fin_chase", "suggestion", r2(num(big.amount)), { customer: str(big.customer || big.number), number: str(big.number) }, 2,
        { coll: "tasks", title: "متابعة فاتورة متأخرة: " + str(big.number || ""), titleEn: "Chase overdue invoice: " + str(big.number || "") }));
    }
    if (collection !== null) f.push(finding("fin_collection", "fact", collection, { paid: r2(paid), invoiced: r2(invoiced) }, collection < 70 ? 3 : collection < 85 ? 2 : 1));
    if (revPrev || revNow) f.push(finding("fin_month_change", "fact", r2(revNow - revPrev), { now: r2(revNow), prev: r2(revPrev), month: m }, revNow < revPrev ? 2 : 1));
    if (spentNow) f.push(finding("fin_spend", "fact", r2(spentNow), { month: m }, 1));
    return out(f, Object.assign(rec(inv.length + exp.length), { overdueValue: r2(overdueValue), collection: collection, revenue: r2(revNow) }));
  }

  /* -------------------------------- sales --------------------------------- */
  function sales(ctx) {
    const leads = rows(ctx, "leads"), t = today(ctx);
    if (!leads.length) return none();
    const f = [];
    const open = leads.filter((l) => ["won", "lost"].indexOf(str(l.stage)) === -1);
    const weighted = sumBy(open, (l) => num(l.value) * (num(l.probability) / 100));
    const stale = open.filter((l) => l.due && daysBetween(t, l.due) > 0);
    const won = leads.filter((l) => str(l.stage) === "won");
    const lost = leads.filter((l) => str(l.stage) === "lost");
    const decided = won.length + lost.length;
    if (open.length) f.push(finding("sal_pipeline", "fact", r2(weighted), { count: open.length, gross: r2(sumBy(open, (l) => l.value)) }, 1));
    if (stale.length) f.push(finding("sal_stale", "fact", stale.length, { value: r2(sumBy(stale, (l) => l.value)) }, 3));
    if (decided >= 2) f.push(finding("sal_winrate", "fact", pct(won.length, decided), { won: won.length, decided: decided }, 1));
    else f.push(finding("sal_nohistory", "fact", decided, {}, 1));
    return out(f, Object.assign(rec(leads.length), { weighted: r2(weighted), open: open.length }));
  }

  /* ------------------------------ marketing -------------------------------- */
  function marketing(ctx) {
    const leads = rows(ctx, "leads");
    if (!leads.length) return none();
    const f = [];
    const by = {};
    leads.forEach((l) => {
      const k = str(l.source) || "-";
      by[k] = by[k] || { source: k, leads: 0, won: 0, wonValue: 0, value: 0 };
      by[k].leads += 1;
      by[k].value += num(l.value);
      if (str(l.stage) === "won") { by[k].won += 1; by[k].wonValue += num(l.value); }
    });
    const list = Object.keys(by).map((k) => by[k]).sort((a, b) => b.wonValue - a.wonValue || b.leads - a.leads);
    const best = list[0];
    const dead = list.filter((x) => x.won === 0 && x.leads >= 2).sort((a, b) => b.leads - a.leads)[0];
    if (best) f.push(finding("mkt_best_source", "fact", r2(best.wonValue), { source: best.source, leads: best.leads }, 1));
    if (dead) f.push(finding("mkt_dead_source", "fact", dead.leads, { source: dead.source }, 2));
    if (best) f.push(finding("mkt_focus", "suggestion", r2(best.value), { source: best.source, leads: best.leads }, 1));
    return out(f, Object.assign(rec(leads.length), { sources: list.length }), true);
  }

  /* --------------------------------- HR ------------------------------------ */
  function hr(ctx) {
    const emp = rows(ctx, "employees"), leaves = rows(ctx, "leaves"), att = rows(ctx, "attendance"), t = today(ctx);
    if (!emp.length && !leaves.length && !att.length) return none();
    const f = [];
    const pending = leaves.filter((l) => str(l.status) === "pending");
    const recent = att.filter((a) => { const d = daysBetween(t, a.date); return d !== null && d >= 0 && d <= 30; });
    const late = recent.filter((a) => str(a.status) === "late");
    const noOut = recent.filter((a) => !str(a.out));
    const depts = {};
    emp.forEach((e) => { const k = str(e.dept) || "-"; depts[k] = (depts[k] || 0) + 1; });
    if (pending.length) f.push(finding("hr_leaves_pending", "fact", pending.length, {}, 2));
    if (late.length) f.push(finding("hr_late", "fact", late.length, { days: recent.length, rate: pct(late.length, recent.length) }, late.length > 5 ? 3 : 2));
    if (noOut.length) f.push(finding("hr_no_checkout", "fact", noOut.length, {}, 2));
    if (emp.length) f.push(finding("hr_headcount", "fact", emp.length, { depts: Object.keys(depts).length }, 1));
    return out(f, Object.assign(rec(emp.length + att.length), { late: late.length, pending: pending.length }));
  }

  /* ------------------------------ operations ------------------------------- */
  function steps(proc) {
    return str(proc && proc.stepsText).split("\n").map((line) => {
      const s = str(line).trim();
      if (!s) return null;
      const m = s.match(/^(.*?)[:：]\s*([0-9.]+)\s*$/);
      return m ? { name: m[1].trim(), min: num(m[2]) } : { name: s, min: 0 };
    }).filter(Boolean);
  }
  function operations(ctx) {
    const procs = rows(ctx, "procedures"), runs = rows(ctx, "opsRuns");
    if (!procs.length && !runs.length) return none();
    const f = [];
    const units = sumBy(runs, (r) => r.quantity);
    const defects = sumBy(runs, (r) => r.defectQty);
    const rate = pct(defects, units);
    if (units) f.push(finding("ops_defects", "fact", rate, { units: r2(units), defects: r2(defects) }, rate >= 5 ? 3 : rate > 0 ? 2 : 1));
    /* the stage carrying the largest share of the real time, against its standard */
    let totalActual = 0, totalStandard = 0, stages = {};
    runs.forEach((r) => {
      const proc = procs.filter((p) => p.id === r.procedureId)[0];
      const st = steps(proc);
      const arr = Array.isArray(r.stageMin) ? r.stageMin : [];
      arr.forEach((min, i) => {
        const name = st[i] ? st[i].name : "—";
        stages[name] = stages[name] || { name: name, actual: 0, standard: 0 };
        stages[name].actual += num(min);
        stages[name].standard += (st[i] ? st[i].min : 0) * num(r.quantity);
        totalActual += num(min);
        totalStandard += (st[i] ? st[i].min : 0) * num(r.quantity);
      });
    });
    const top = Object.keys(stages).map((k) => stages[k]).sort((a, b) => b.actual - a.actual)[0];
    if (top && totalActual) {
      const share = pct(top.actual, totalActual);
      f.push(finding("ops_bottleneck", "fact", share, { stage: top.name, minutes: r2(top.actual), standard: r2(top.standard) }, share >= 50 ? 3 : 2));
    }
    if (totalStandard && totalActual) f.push(finding("ops_over_standard", "fact", r2(totalActual - totalStandard), { actual: r2(totalActual), standard: r2(totalStandard) }, totalActual > totalStandard ? 2 : 1));
    return out(f, Object.assign(rec(runs.length), { units: r2(units), defectRate: rate }));
  }

  /* --------------------------- project management --------------------------- */
  function projectmanager(ctx) {
    const projs = rows(ctx, "projects"), tasks = rows(ctx, "tasks"), t = today(ctx);
    if (!projs.length && !tasks.length) return none();
    const f = [];
    const late = projs.filter((p) => DONE.indexOf(str(p.status)) === -1 && p.end && daysBetween(t, p.end) > 0);
    const risk = projs.filter((p) => str(p.status) === "at_risk");
    const over = projs.filter((p) => num(p.budget) > 0 && num(p.spent) > num(p.budget));
    const soon = tasks.filter((x) => openTask(x) && x.due && daysBetween(x.due, t) >= 0 && daysBetween(x.due, t) <= 7);
    if (late.length) {
      const worst = late.slice().sort((a, b) => daysBetween(t, b.end) - daysBetween(t, a.end))[0];
      f.push(finding("prj_late", "fact", late.length, { days: daysBetween(t, worst.end), name: str(worst.name) }, 3));
    }
    if (risk.length) f.push(finding("prj_risk", "fact", risk.length, {}, 2));
    if (over.length) f.push(finding("prj_over_budget", "fact", over.length, { name: str(over[0].name), over: r2(num(over[0].spent) - num(over[0].budget)) }, 3));
    if (soon.length) f.push(finding("prj_due_week", "fact", soon.length, {}, 2));
    return out(f, Object.assign(rec(projs.length + tasks.length), { late: late.length }));
  }

  /* ------------------------------- research -------------------------------- */
  function textOf(rec2) {
    return [rec2.title, rec2.name, rec2.body, rec2.content, rec2.desc, rec2.notes, rec2.summary, rec2.text].map(str).join(" ");
  }
  function terms(q) {
    return str(q).toLowerCase().split(/[^0-9a-z\u0600-\u06FF]+/).filter((w) => w.length > 2);
  }
  function research(ctx) {
    const notes = rows(ctx, "notes").concat(rows(ctx, "docfiles")).concat(rows(ctx, "contracts"));
    if (!notes.length) return none();
    const t = terms(ctx && ctx.request);
    if (!t.length) return { status: "nodata", findings: [], figures: {}, outside: true, reason: "no-terms" };
    const scored = notes.map((n) => {
      const text = textOf(n).toLowerCase();
      const hits = t.filter((w) => text.indexOf(w) > -1);
      return { name: str(n.title || n.name || n.id), hits: hits.length, terms: hits };
    }).filter((x) => x.hits > 0).sort((a, b) => b.hits - a.hits);
    const f = [];
    if (scored.length) f.push(finding("res_hits", "fact", scored.length, { top: scored[0].name, terms: scored[0].terms.slice(0, 3).join(", ") }, 1));
    else f.push(finding("res_no_hits", "fact", 0, { terms: t.slice(0, 3).join(", ") }, 1));
    return out(f, Object.assign(rec(notes.length), { scanned: notes.length }), true);
  }

  /* ------------------------------- strategy -------------------------------- */
  function strategy(ctx) {
    const inv = rows(ctx, "invoices"), projs = rows(ctx, "projects"), t = today(ctx);
    if (!inv.length && !projs.length) return none();
    const f = [];
    const by = {};
    inv.forEach((i) => { const k = str(i.customer) || "-"; by[k] = (by[k] || 0) + num(i.amount); });
    const total = sumBy(Object.keys(by), (k) => by[k]);
    const ranked = Object.keys(by).map((k) => ({ customer: k, value: by[k] })).sort((a, b) => b.value - a.value);
    if (ranked.length && total) {
      const share = pct(ranked[0].value, total);
      let hhi = 0;
      ranked.forEach((r) => { const s = num(r.value) / total; hhi += s * s; });
      f.push(finding("str_concentration", "fact", share, { customer: ranked[0].customer, hhi: Math.round(hhi * 10000) }, share >= 40 ? 3 : share >= 25 ? 2 : 1));
      if (share >= 40) f.push(finding("str_diversify", "suggestion", share, { customer: ranked[0].customer }, 2));
    }
    const m = monthOf(t), pm = monthBefore(m);
    const now = sumBy(inv.filter((i) => monthOf(i.issue || i.date) === m), (i) => i.amount);
    const prev = sumBy(inv.filter((i) => monthOf(i.issue || i.date) === pm), (i) => i.amount);
    if (prev || now) f.push(finding("str_growth", "fact", pct(now - prev, prev === 0 ? null : prev), { now: r2(now), prev: r2(prev) }, now < prev ? 2 : 1));
    return out(f, Object.assign(rec(inv.length + projs.length), { hhi: null }), true);
  }

  /* ------------------------------ data analyst ------------------------------ */
  function dataanalyst(ctx) {
    const colls = ["customers", "leads", "projects", "tasks", "invoices", "expenses", "employees", "inventory", "notes", "purchases", "attendance", "leaves"];
    const counts = {};
    let total = 0;
    colls.forEach((k) => { const n = rows(ctx, k).length; counts[k] = n; total += n; });
    if (!total) return none();
    const f = [];
    f.push(finding("an_counts", "fact", total, { collections: colls.filter((k) => counts[k] > 0).length }, 1));
    const gaps = [];
    const noDue = rows(ctx, "invoices").filter((i) => !str(i.due)).length;
    if (noDue) gaps.push({ field: "invoice.due", n: noDue });
    const noOwner = rows(ctx, "tasks").filter((x) => !str(x.assignee)).length;
    if (noOwner) gaps.push({ field: "task.assignee", n: noOwner });
    const noMail = rows(ctx, "customers").filter((c) => !str(c.email)).length;
    if (noMail) gaps.push({ field: "customer.email", n: noMail });
    const gapTotal = sumBy(gaps, (g) => g.n);
    if (gapTotal) f.push(finding("an_gaps", "fact", gapTotal, { field: gaps[0].field, n: gaps[0].n }, 2));
    const seen = {}, dupes = [];
    rows(ctx, "customers").forEach((c) => { const k = str(c.name).trim(); if (!k) return; if (seen[k]) dupes.push(k); seen[k] = 1; });
    if (dupes.length) f.push(finding("an_dupes", "fact", dupes.length, { name: dupes[0] }, 2));
    return out(f, Object.assign(rec(total), { counts: counts }));
  }

  /* --------------------------- customer support ---------------------------- */
  function support(ctx) {
    const tasks = rows(ctx, "tasks"), projs = rows(ctx, "projects"), inv = rows(ctx, "invoices"), t = today(ctx);
    if (!tasks.length && !projs.length && !inv.length) return none();
    const f = [];
    const open = tasks.filter(openTask);
    const aging = open.filter((x) => x.due && daysBetween(t, x.due) > 30);
    if (aging.length) f.push(finding("sup_aging", "fact", aging.length, { days: Math.max.apply(null, aging.map((x) => daysBetween(t, x.due))) }, 2));
    /* a customer with money overdue and work still open is the one that leaves */
    const owed = {};
    inv.forEach((i) => { if (str(i.status) !== "paid" && i.due && daysBetween(t, i.due) > 0) { const k = str(i.customer); owed[k] = (owed[k] || 0) + num(i.amount); } });
    const risky = [];
    Object.keys(owed).forEach((name) => {
      const ids = projs.filter((p) => str(p.client) === name).map((p) => p.id);
      const mine = open.filter((x) => ids.indexOf(str(x.projectId)) > -1);
      if (mine.length) risky.push({ customer: name, tasks: mine.length, owed: owed[name] });
    });
    if (risky.length) {
      const worst = risky.sort((a, b) => b.owed - a.owed)[0];
      f.push(finding("sup_churn", "estimate", risky.length, { customer: worst.customer, owed: r2(worst.owed), tasks: worst.tasks }, 3));
      f.push(finding("sup_followup", "suggestion", r2(worst.owed), { customer: worst.customer }, 2,
        { coll: "tasks", title: "متابعة عميل عليه متأخرات وشغل مفتوح: " + worst.customer, titleEn: "Follow up a customer with overdue money and open work: " + worst.customer }));
    }
    return out(f, Object.assign(rec(tasks.length + projs.length + inv.length), { aging: aging.length }));
  }

  /* ------------------------------ procurement ------------------------------ */
  function procurement(ctx) {
    const po = rows(ctx, "purchases"), inv = rows(ctx, "inventory"), t = today(ctx);
    if (!po.length && !inv.length) return none();
    const f = [];
    const openPo = po.filter((o) => num(o.received) < num(o.qty));
    const outstanding = sumBy(openPo, (o) => num(o.qty) - num(o.received));
    const late = openPo.filter((o) => o.due && daysBetween(t, o.due) > 0);
    if (openPo.length) f.push(finding("prc_open_orders", "fact", openPo.length, { outstanding: r2(outstanding) }, 1));
    if (late.length) {
      const worst = late.sort((a, b) => daysBetween(t, b.due) - daysBetween(t, a.due))[0];
      f.push(finding("prc_late", "fact", late.length, { supplier: str(worst.supplier), days: daysBetween(t, worst.due) }, 3));
    }
    const low = inv.filter((i) => num(i.reorder) > 0 && num(i.qty) <= num(i.reorder));
    if (low.length) {
      const worst = low.slice().sort((a, b) => (num(a.qty) - num(a.reorder)) - (num(b.qty) - num(b.reorder)))[0];
      f.push(finding("prc_below_reorder", "fact", low.length, { item: str(worst.name), qty: r2(worst.qty), reorder: r2(worst.reorder) }, low.length > 2 ? 3 : 2));
      f.push(finding("prc_reorder", "suggestion", r2(num(worst.reorder) - num(worst.qty)), { item: str(worst.name), supplier: str(worst.supplier) }, 2,
        { coll: "tasks", title: "أمر شراء: " + str(worst.name), titleEn: "Raise a purchase order: " + str(worst.name) }));
    }
    return out(f, Object.assign(rec(po.length + inv.length), { low: low.length }));
  }

  /* -------------------------- personal productivity ------------------------ */
  function productivity(ctx) {
    const tasks = prows(ctx, "tasks"), appts = prows(ctx, "appointments"), t = today(ctx);
    if (!tasks.length && !appts.length) return none();
    const f = [];
    const open = tasks.filter((x) => !x.done);
    const overdue = open.filter((x) => x.due && daysBetween(t, x.due) > 0);
    const dueToday = open.filter((x) => str(x.due) === t);
    if (overdue.length) f.push(finding("pro_overdue", "fact", overdue.length, { title: str(overdue[0].title) }, 2));
    if (dueToday.length) f.push(finding("pro_today", "fact", dueToday.length, {}, 1));
    if (open.length) f.push(finding("pro_open", "fact", open.length, {}, 1));
    return out(f, Object.assign(rec(tasks.length + appts.length), { open: open.length }));
  }

  /* ------------------------------ optimization ----------------------------- */
  function optimization(ctx) {
    const tasks = rows(ctx, "tasks").filter(openTask);
    if (!tasks.length) return none();
    const f = [];
    const load = {};
    tasks.forEach((x) => { const k = str(x.assignee) || "—"; load[k] = (load[k] || 0) + weight(x); });
    const keys = Object.keys(load);
    const ranked = keys.map((k) => ({ who: k, load: load[k] })).sort((a, b) => b.load - a.load);
    const max = ranked[0], min = ranked[ranked.length - 1];
    const gap = max && min ? max.load - min.load : 0;
    if (max) f.push(finding("opt_load", "fact", max.load, { who: max.who, people: keys.length }, 1));
    if (keys.length > 1 && gap >= 4) {
      /* the fewest moves that bring the heaviest owner at or under the lightest */
      let from = max.load, to = min.load, moves = 0;
      const mine = tasks.filter((x) => (str(x.assignee) || "—") === max.who).length;
      while (from - to >= 4 && moves < mine) { from -= 3; to += 3; moves += 1; }
      f.push(finding("opt_move", "suggestion", moves, { from: max.who, to: min.who, gap: gap }, 2,
        { coll: "tasks", title: "إعادة توزيع: " + moves + " مهمة من " + max.who + " إلى " + min.who, titleEn: "Rebalance: " + moves + " tasks from " + max.who + " to " + min.who }));
    }
    return out(f, Object.assign(rec(tasks.length), { max: max ? max.load : 0, gap: gap }));
  }

  /* -------------------------------- registry ------------------------------- */
  /* The thirteen agents the specification names, in its own order. `words` is how
     the lead agent recognises that a request belongs to that agent; `reads` is
     the data the agent is allowed to touch, which the permission screen names. */
  const AGENTS = [
    { id: "finance", reads: ["invoices", "expenses"], run: finance,
      words: ["مالية", "ماليه", "فاتورة", "فواتير", "تحصيل", "مصاريف", "إيراد", "ايراد", "خزنة", "finance", "invoice", "invoices", "cash", "expense", "expenses", "revenue", "collection", "money"] },
    { id: "sales", reads: ["leads"], run: sales,
      words: ["مبيعات", "بيع", "عملاء محتملين", "فرص", "pipeline", "sales", "lead", "leads", "deal", "opportunity", "win"] },
    { id: "marketing", reads: ["leads", "customers"], run: marketing,
      words: ["تسويق", "حملة", "حملات", "قنوات", "marketing", "campaign", "channel", "source", "attribution"] },
    { id: "hr", reads: ["employees", "leaves", "attendance"], run: hr,
      words: ["موارد بشرية", "موظف", "موظفين", "حضور", "انصراف", "إجازة", "اجازة", "توظيف", "hr", "employee", "employees", "attendance", "leave", "leaves", "staff"] },
    { id: "operations", reads: ["procedures", "opsRuns"], run: operations,
      words: ["تشغيل", "عمليات", "اختناق", "عيوب", "جودة التشغيل", "operations", "ops", "bottleneck", "defect", "throughput", "procedure"] },
    { id: "projectmanager", reads: ["projects", "tasks"], run: projectmanager,
      words: ["مشروع", "مشروعات", "مشاريع", "تسليم", "project", "projects", "delivery", "milestone", "deadline"] },
    { id: "research", reads: ["notes", "docfiles", "contracts"], run: research,
      words: ["بحث", "ابحث", "مصادر", "معرفة", "مستندات", "research", "search", "sources", "find", "documents", "knowledge"] },
    { id: "strategy", reads: ["invoices", "projects"], run: strategy,
      words: ["استراتيجية", "استراتيجيه", "توسع", "تركّز", "تركيز", "strategy", "strategic", "growth", "expansion", "concentration"] },
    { id: "dataanalyst", reads: ["customers", "tasks", "invoices"], run: dataanalyst,
      words: ["بيانات", "تحليل", "جودة البيانات", "تكرار", "data", "analyst", "analysis", "quality", "duplicate", "report"] },
    { id: "support", reads: ["tasks", "customers", "invoices"], run: support,
      words: ["دعم", "عملاء", "شكوى", "شكاوى", "رضا", "support", "customer", "customers", "complaint", "churn", "satisfaction"] },
    { id: "procurement", reads: ["purchases", "inventory"], run: procurement,
      words: ["مشتريات", "شراء", "مورد", "موردين", "توريد", "مخزون", "procurement", "purchase", "supplier", "vendor", "inventory", "stock"] },
    { id: "productivity", reads: ["personal.tasks", "personal.appointments"], run: productivity,
      words: ["شخصي", "مهامي", "وقتي", "إنتاجية", "انتاجية", "personal", "my tasks", "productivity", "focus", "time"] },
    { id: "optimization", reads: ["tasks"], run: optimization,
      words: ["تحسين", "توزيع", "توزيع الحمل", "أمثل", "امثل", "optimize", "optimization", "rebalance", "balance", "load", "assign"] }
  ];
  const byId = {};
  AGENTS.forEach((a) => { byId[a.id] = a; });

  /* ------------------------------- permissions ----------------------------- */
  /* "on"   - reads and may propose an action
     "read" - reads, and may not propose an action (its findings stay text)
     "off"  - does not run at all, and the report says so instead of hiding it */
  const LEVELS = ["on", "read", "off"];
  function permits(perms, id) {
    const v = perms && typeof perms === "object" ? perms[id] : null;
    return LEVELS.indexOf(v) > -1 ? v : "on";
  }

  /* -------------------------------- routing -------------------------------- */
  function route(request) {
    const q = str(request).toLowerCase();
    const explicit = str(request).trim().toLowerCase();
    if (!q.trim() || explicit === "all" || explicit === "*" || explicit === "الكل") {
      return AGENTS.map((a) => a.id);
    }
    const hits = [];
    AGENTS.forEach((a) => {
      const score = a.words.reduce((s, w) => (q.indexOf(w) > -1 ? s + 1 : s), 0);
      if (score > 0) hits.push({ id: a.id, score: score });
    });
    if (!hits.length) return [];
    /* more hits first, then the specification's own order, so the same request
       always produces the same report */
    const order = {};
    AGENTS.forEach((a, i) => { order[a.id] = i; });
    return hits.sort((a, b) => b.score - a.score || order[a.id] - order[b.id]).map((h) => h.id);
  }

  /* ------------------------------ the lead agent --------------------------- */
  function coordinate(request, ctx, perms) {
    const c = ctx || {};
    const ids = route(request);
    const results = ids.map((id) => {
      const agent = byId[id];
      const level = permits(perms, id);
      if (level === "off") {
        return { id: id, level: level, mayAct: false, status: "blocked", findings: [], figures: {}, outside: false, reason: "off" };
      }
      const r = agent.run(Object.assign({}, c, { request: str(request) }));
      return {
        id: id, level: level, mayAct: level === "on",
        status: r.status, findings: r.findings || [], figures: r.figures || {},
        outside: !!r.outside, reason: r.reason || ""
      };
    });
    const findings = [];
    results.forEach((r) => { r.findings.forEach((f) => { findings.push(Object.assign({ agent: r.id, mayAct: r.mayAct }, f)); }); });
    const count = (k) => findings.filter((f) => f.kind === k).length;
    const blocked = results.filter((r) => r.status === "blocked").map((r) => r.id);
    const summary = {
      asked: str(request), routed: ids.length, ran: results.filter((r) => r.status !== "blocked").length,
      nodata: results.filter((r) => r.status === "nodata").map((r) => r.id),
      findings: findings.length, facts: count("fact"), estimates: count("estimate"), suggestions: count("suggestion"),
      severe: findings.filter((f) => f.severity >= 3).length,
      top: findings.slice().sort((a, b) => b.severity - a.severity)[0] || null,
      blocked: blocked
    };
    return { request: str(request), at: str(c.now || ""), agents: results, findings: findings, summary: summary, routed: ids.length > 0 };
  }

  return {
    AGENTS: AGENTS, byId: byId, LEVELS: LEVELS, permits: permits, route: route, coordinate: coordinate,
    daysBetween: daysBetween, monthBefore: monthBefore, terms: terms, steps: steps, weight: weight
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = AWX;
