/* ---- awx.js ---- */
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
  function out(findings, figures, outside) {
    return { status: findings.length ? "ok" : (figures && figures.__records ? "clear" : "nodata"), findings: findings, figures: figures || {}, outside: !!outside };
  }
  function rec(n) { return { __records: n }; }
  function none() { return { status: "nodata", findings: [], figures: {}, outside: false }; }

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

  function support(ctx) {
    const tasks = rows(ctx, "tasks"), projs = rows(ctx, "projects"), inv = rows(ctx, "invoices"), t = today(ctx);
    if (!tasks.length && !projs.length && !inv.length) return none();
    const f = [];
    const open = tasks.filter(openTask);
    const aging = open.filter((x) => x.due && daysBetween(t, x.due) > 30);
    if (aging.length) f.push(finding("sup_aging", "fact", aging.length, { days: Math.max.apply(null, aging.map((x) => daysBetween(t, x.due))) }, 2));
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
      let from = max.load, to = min.load, moves = 0;
      const mine = tasks.filter((x) => (str(x.assignee) || "—") === max.who).length;
      while (from - to >= 4 && moves < mine) { from -= 3; to += 3; moves += 1; }
      f.push(finding("opt_move", "suggestion", moves, { from: max.who, to: min.who, gap: gap }, 2,
        { coll: "tasks", title: "إعادة توزيع: " + moves + " مهمة من " + max.who + " إلى " + min.who, titleEn: "Rebalance: " + moves + " tasks from " + max.who + " to " + min.who }));
    }
    return out(f, Object.assign(rec(tasks.length), { max: max ? max.load : 0, gap: gap }));
  }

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

  const LEVELS = ["on", "read", "off"];
  function permits(perms, id) {
    const v = perms && typeof perms === "object" ? perms[id] : null;
    return LEVELS.indexOf(v) > -1 ? v : "on";
  }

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
    const order = {};
    AGENTS.forEach((a, i) => { order[a.id] = i; });
    return hits.sort((a, b) => b.score - a.score || order[a.id] - order[b.id]).map((h) => h.id);
  }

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

/* ---- app.workforce.js ---- */
if (typeof I18N !== "undefined") {
  const AWF_NOTE = {
    ar: "فريق من ١٣ وكيل متخصص على الجهاز: وكيل رئيسي بيقرا طلبك ويوزّعه على الوكلاء اللي يخصوه، وكل وكيل بيحسب من سجلاتك (الفواتير، الفرص، الحضور، الإجراءات والتشغيلات، المشروعات، أوامر الشراء، مهامك الشخصية) ويرجّع نتيجة معاها الرقم اللي طلّعها، ومصنّفة: حقيقة من سجلاتك، أو تقدير، أو اقتراح. كل وكيل ليه صلاحية تحددها: يشتغل ويقترح، أو يقرا بس، أو يتوقف — واللي بيتوقف بيتقال في التقرير بدل ما يختفي. الاقتراح مابيتنفّذش لوحده: بيتحوّل مهمة لما إنت تدوس، وكل تشغيل بيتسجل في سجل التدقيق. الحد الحقيقي: مفيش تشغيل في الخلفية ولا وكيل بيصحى لوحده، والوكلاء اللي محتاجين بيانات من برّه أو موديل لغوي بيقولوا كده على الشاشة — التشغيل المستقل في الخلفية محتاج سيرفر.",
    en: "A team of 13 specialised agents on this device: a lead agent reads your request, hands it to the agents it belongs to, and each agent computes from your own records (invoices, opportunities, attendance, procedures and runs, projects, purchase orders, your personal tasks) and returns a result with the number behind it, labelled as a fact from your records, an estimate, or a suggestion. Every agent has a permission you set: work and propose, read only, or stopped - and a stopped agent is named in the report instead of quietly disappearing. A suggestion never acts on its own: it becomes a task when you press the button, and every run is written to the audit trail. The real ceiling: there is no background execution and no agent that wakes on its own, and the agents that need outside data or a language model say so on the screen - autonomous background work needs a server."
  };
  Object.keys(AWF_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.workforce"] = AWF_NOTE[lang]; });
}

const AWF_T = {
  wfTitle: ["فريق الوكلاء", "Agent workforce"],
  wfSub: ["طلب واحد، وكيل رئيسي يوزّعه على المتخصصين، وتقرير واحد بالنتائج والأرقام.", "One request, a lead agent that hands it to the specialists, and one report with the findings and their figures."],
  wfReq: ["اكتب طلبك", "Your request"],
  wfReqPh: ["مثال: راجع المالية والمبيعات، وإيه اللي متأخر؟", "For example: check finance and sales, and what is late?"],
  wfRun: ["وزّع الطلب", "Distribute the request"],
  wfAll: ["شغّل كل الوكلاء", "Run every agent"],
  wfReport: ["تقرير الوكيل الرئيسي", "The lead agent's report"],
  wfNoReport: ["لسه مفيش تشغيل. اكتب طلبك واضغط «وزّع الطلب»، أو شغّل كل الوكلاء.", "Nothing has run yet. Write your request and press \"Distribute the request\", or run every agent."],
  wfNoRoute: ["مفيش وكيل متخصص في الطلب ده. جرّب كلمة زي: مالية، مبيعات، تسويق، موارد بشرية، تشغيل، مشروعات، بحث، استراتيجية، بيانات، دعم، مشتريات، شخصي، تحسين.", "No specialist agent covers that request. Try a word such as: finance, sales, marketing, HR, operations, projects, research, strategy, data, support, procurement, personal, optimization."],
  wfRan: ["وكيل اشتغل", "agents ran"],
  wfFound: ["نتيجة", "findings"],
  wfSevere: ["منها خطيرة", "of them severe"],
  wfKindFact: ["حقيقة من سجلاتك", "fact from your records"],
  wfKindEst: ["تقدير", "estimate"],
  wfKindSugg: ["اقتراح", "suggestion"],
  wfFacts: ["حقائق", "facts"],
  wfEstimates: ["تقديرات", "estimates"],
  wfSuggestions: ["اقتراحات", "suggestions"],
  wfMakeTask: ["حوّلها مهمة", "Make it a task"],
  wfTaskMade: ["اتعملت مهمة", "Task created"],
  wfDone: ["اتعملت", "Created"],
  wfRefused: ["الدور الحالي مش مسموحله بالكتابة.", "The current role is not allowed to write."],
  wfNodata: ["مفيش سجلات للقراءة عند الوكيل ده.", "This agent has no records to read."],
  wfBlocked: ["وكلاء متوقفين (مش هيشتغلوا): ", "Agents stopped (they will not run): "],
  wfPermTitle: ["صلاحيات الوكلاء", "Agent permissions"],
  wfPermHint: ["«يشتغل» يقرا ويقترح، «يقرا بس» يقرا من غير ما يقترح إجراء، «متوقف» مابيشتغلش خالص.", "\"Work\" reads and proposes, \"read only\" reads without proposing an action, \"stopped\" does not run at all."],
  wfPermOn: ["يشتغل", "Work"],
  wfPermRead: ["يقرا بس", "Read only"],
  wfPermOff: ["متوقف", "Stopped"],
  wfReads: ["بيقرا", "Reads"],
  wfAgentCol: ["الوكيل", "Agent"],
  wfLevelCol: ["الصلاحية", "Permission"],
  wfLog: ["آخر تشغيل", "Last run"],
  wfLogLine: ["{at} — طلب: «{q}» — {n} وكيل، {f} نتيجة.", "{at} — request: \"{q}\" — {n} agents, {f} findings."],
  wfCeiling: ["كل وكيل بيحسب من سجلاتك على الجهاز، ومفيش وكيل بيكتب كلام من عنده ولا بينفّذ حاجة لوحده. اللي بيحتاج سيرفر: تشغيل مستقل في الخلفية، وبيانات من برّه المنصة، وموديل لغوي بيكتب بنفسه.", "Every agent computes from your records on this device; no agent writes prose of its own and none acts on its own. What needs a server: autonomous background execution, data from outside the platform, and a language model that writes by itself."],
  "ag.finance": ["وكيل المالية", "Financial agent"],
  "ag.sales": ["وكيل المبيعات", "Sales agent"],
  "ag.marketing": ["وكيل التسويق", "Marketing agent"],
  "ag.hr": ["وكيل الموارد البشرية", "HR agent"],
  "ag.operations": ["وكيل العمليات", "Operations agent"],
  "ag.projectmanager": ["وكيل إدارة المشروعات", "Project manager agent"],
  "ag.research": ["وكيل البحث", "Research agent"],
  "ag.strategy": ["وكيل الاستراتيجية", "Strategy agent"],
  "ag.dataanalyst": ["وكيل تحليل البيانات", "Data analyst agent"],
  "ag.support": ["وكيل دعم العملاء", "Customer support agent"],
  "ag.procurement": ["وكيل المشتريات", "Procurement agent"],
  "ag.productivity": ["وكيل الإنتاجية الشخصية", "Personal productivity agent"],
  "ag.optimization": ["وكيل التحسين", "Optimization agent"],
  "rd.finance": ["الفواتير والمصاريف", "invoices and expenses"],
  "rd.sales": ["الفرص", "opportunities"],
  "rd.marketing": ["الفرص والعملاء", "opportunities and customers"],
  "rd.hr": ["الموظفين والحضور والإجازات", "employees, attendance and leave"],
  "rd.operations": ["الإجراءات والتشغيلات", "procedures and runs"],
  "rd.projectmanager": ["المشروعات والمهام", "projects and tasks"],
  "rd.research": ["الملاحظات والمستندات والعقود", "notes, documents and contracts"],
  "rd.strategy": ["الفواتير والمشروعات", "invoices and projects"],
  "rd.dataanalyst": ["كل المجموعات الأساسية", "the main collections"],
  "rd.support": ["المهام والعملاء والفواتير", "tasks, customers and invoices"],
  "rd.procurement": ["أوامر الشراء والمخزون", "purchase orders and inventory"],
  "rd.productivity": ["مهامك الشخصية ومواعيدك", "your personal tasks and appointments"],
  "rd.optimization": ["المهام المفتوحة", "open tasks"],
  "out.marketing": ["الحد الحقيقي: مصاريف الحملات ونسبة إسناد كل قناة محتاجين بيانات من برّه المنصة — الوكيل بيحكم على المصادر المسجّلة عندك بس.", "The real ceiling: campaign spend and per-channel attribution need data from outside the platform - this agent judges the sources recorded on your device only."],
  "out.research": ["الحد الحقيقي: البحث في مصادر خارجية (الويب أو قواعد بيانات مدفوعة) محتاج سيرفر — الوكيل بيدوّر في سجلاتك إنت بس.", "The real ceiling: searching outside sources (the web or paid databases) needs a server - this agent searches your own records only."],
  "out.strategy": ["الحد الحقيقي: بيانات السوق والمنافسين من برّه محتاجة سيرفر — الأرقام هنا من سجلاتك.", "The real ceiling: market and competitor data live outside and need a server - the figures here come from your own records."],
  "f.fin_overdue": ["{figure} فاتورة متأخرة بقيمة {value} — أكبرها عند {customer}", "{figure} overdue invoices worth {value} - the largest is with {customer}"],
  "f.fin_chase": ["تحصيل أكبر فاتورة متأخرة: {number} عند {customer} بمبلغ {figure}", "Chase the largest overdue invoice: {number} with {customer}, {figure}"],
  "f.fin_collection": ["نسبة التحصيل {figure}% — محصّل {paid} من {invoiced}", "Collection rate {figure}% - {paid} collected of {invoiced}"],
  "f.fin_month_change": ["إيراد {month}: {now} مقابل {prev} الشهر اللي فات (الفرق {figure})", "Revenue for {month}: {now} against {prev} last month (change {figure})"],
  "f.fin_spend": ["مصاريف {month}: {figure}", "Spending for {month}: {figure}"],
  "f.sal_pipeline": ["{count} فرصة مفتوحة بوزن {figure} من أصل {gross}", "{count} open opportunities weighted at {figure} out of {gross}"],
  "f.sal_stale": ["{figure} فرصة فات ميعاد قرارها بقيمة {value}", "{figure} opportunities are past their decision date, worth {value}"],
  "f.sal_winrate": ["نسبة الفوز {figure}% ({won} من {decided})", "Win rate {figure}% ({won} of {decided})"],
  "f.sal_nohistory": ["{figure} صفقة محسومة فقط — مش كفاية لحساب نسبة فوز", "Only {figure} decided deals - not enough history for a win rate"],
  "f.mkt_best_source": ["أفضل مصدر: {source} — {figure} مكسوب من {leads} فرصة", "Best source: {source} - {figure} won from {leads} opportunities"],
  "f.mkt_dead_source": ["{source}: {figure} فرصة بدون أي كسب", "{source}: {figure} opportunities and no win"],
  "f.mkt_focus": ["اقتراح: ركّز على {source} — {leads} فرصة بقيمة {figure}", "Suggestion: concentrate on {source} - {leads} opportunities worth {figure}"],
  "f.hr_leaves_pending": ["{figure} طلب إجازة مستني قرار", "{figure} leave requests are waiting for a decision"],
  "f.hr_late": ["{figure} تأخير في {days} يوم حضور ({rate}%)", "{figure} late arrivals across {days} attendance days ({rate}%)"],
  "f.hr_no_checkout": ["{figure} يوم حضور بدون تسجيل انصراف", "{figure} attendance days with no check-out"],
  "f.hr_headcount": ["{figure} موظف على {depts} أقسام", "{figure} employees across {depts} departments"],
  "f.ops_defects": ["نسبة العيوب {figure}% ({defects} من {units} وحدة)", "Defect rate {figure}% ({defects} of {units} units)"],
  "f.ops_bottleneck": ["الاختناق: مرحلة «{stage}» شايلة {figure}% من الوقت ({minutes} دقيقة مقابل {standard} معياري)", "Bottleneck: \"{stage}\" carries {figure}% of the time ({minutes} minutes against a standard of {standard})"],
  "f.ops_over_standard": ["وقت فعلي {actual} دقيقة مقابل معياري {standard} (الفرق {figure})", "Actual time {actual} minutes against a standard of {standard} (gap {figure})"],
  "f.prj_late": ["{figure} مشروع متأخر — أقدمها «{name}» متأخر {days} يوم", "{figure} late projects - the oldest, \"{name}\", is {days} days late"],
  "f.prj_risk": ["{figure} مشروع بحالة «معرّض للخطر»", "{figure} projects are marked at risk"],
  "f.prj_over_budget": ["{figure} مشروع فوق ميزانيته — «{name}» بزيادة {over}", "{figure} projects are over budget - \"{name}\" is {over} over"],
  "f.prj_due_week": ["{figure} مهمة مستحقة خلال ٧ أيام", "{figure} tasks are due within seven days"],
  "f.res_hits": ["{figure} سجل عندك فيه كلام عن الموضوع — أقربها «{top}» ({terms})", "{figure} of your records mention this - the closest is \"{top}\" ({terms})"],
  "f.res_no_hits": ["مفيش سجل عندك فيه «{terms}»", "None of your records mention \"{terms}\""],
  "f.str_concentration": ["أكبر عميل ({customer}) شايل {figure}% من الإيراد (HHI {hhi})", "The largest customer ({customer}) carries {figure}% of revenue (HHI {hhi})"],
  "f.str_diversify": ["اقتراح: قلّل الاعتماد على {customer} ({figure}%)", "Suggestion: reduce the dependence on {customer} ({figure}%)"],
  "f.str_growth": ["الإيراد {now} مقابل {prev} الشهر اللي فات ({figure}%)", "Revenue {now} against {prev} last month ({figure}%)"],
  "f.an_counts": ["{figure} سجل في {collections} مجموعات", "{figure} records across {collections} collections"],
  "f.an_gaps": ["{figure} سجل ناقص ({field} — {n} منهم)", "{figure} records with a missing field ({field} - {n} of them)"],
  "f.an_dupes": ["{figure} اسم عميل مكرر — «{name}»", "{figure} duplicated customer names - \"{name}\""],
  "f.sup_aging": ["{figure} مهمة عميل مفتوحة بقالها أكتر من ٣٠ يوم (أقدمها {days} يوم)", "{figure} open customer tasks are more than 30 days old (the oldest is {days} days)"],
  "f.sup_churn": ["تقدير: {figure} عميل عنده متأخرات وشغل مفتوح — أكبرها {customer} ({owed} و{tasks} مهمة)", "Estimate: {figure} customers have overdue money and open work - the largest is {customer} ({owed} and {tasks} tasks)"],
  "f.sup_followup": ["اقتراح: كلّم {customer} بخصوص {figure}", "Suggestion: call {customer} about {figure}"],
  "f.prc_open_orders": ["{figure} أمر شراء مفتوح بكمية متبقية {outstanding}", "{figure} open purchase orders with {outstanding} still outstanding"],
  "f.prc_late": ["{figure} توريد متأخر — {supplier} متأخر {days} يوم", "{figure} late deliveries - {supplier} is {days} days late"],
  "f.prc_below_reorder": ["{figure} صنف عند حد إعادة الطلب أو تحته — «{item}» باقي {qty} والحد {reorder}", "{figure} items are at or below their reorder point - \"{item}\" is down to {qty} against a reorder point of {reorder}"],
  "f.prc_reorder": ["اقتراح: أمر شراء لـ«{item}» بكمية {figure} من {supplier}", "Suggestion: order {figure} of \"{item}\" from {supplier}"],
  "f.pro_overdue": ["{figure} مهمة شخصية متأخرة — أقربها «{title}»", "{figure} personal tasks are overdue - the first is \"{title}\""],
  "f.pro_today": ["{figure} مهمة شخصية مستحقة النهارده", "{figure} personal tasks are due today"],
  "f.pro_open": ["{figure} مهمة شخصية مفتوحة", "{figure} personal tasks are open"],
  "f.opt_load": ["أعلى حمل عند {who}: {figure} من {people} أشخاص", "The heaviest load is {who} at {figure} across {people} people"],
  "f.opt_move": ["اقتراح: انقل {figure} مهمة من {from} إلى {to} (فرق الحمل {gap})", "Suggestion: move {figure} tasks from {from} to {to} (the load gap is {gap})"]
};
function wfL(k, vars) {
  const v = AWF_T[k];
  let s = v ? (APP.lang === "ar" ? v[0] : v[1]) : k;
  if (vars) Object.keys(vars).forEach(function (x) { s = s.split("{" + x + "}").join(String(vars[x])); });
  return s;
}
function wfNum(n) { return (Math.round(Number(n || 0) * 100) / 100).toLocaleString("en-US"); }
function wfPerms() { return (DB.data && DB.data.agentPerms && typeof DB.data.agentPerms === "object") ? DB.data.agentPerms : {}; }
function wfCtx() {
  return { data: (DB.data || {}), personal: (DB.personal || {}), today: new Date().toISOString().slice(0, 10), now: new Date().toISOString() };
}
function wfToday() { return new Date().toISOString().slice(0, 10); }

function wfIsolate(params) {
  const out = Object.assign({}, params);
  ["customer", "item", "supplier", "name", "stage", "from", "to", "source", "top", "who", "title", "number", "field", "terms"].forEach(function (k) {
    if (typeof out[k] === "string" && out[k]) out[k] = "\u2068" + out[k] + "\u2069";
  });
  return out;
}
function wfSentence(f) {
  const params = wfIsolate(Object.assign({}, f.params, { figure: wfNum(f.figure) }));
  ["value", "gross", "paid", "invoiced", "now", "prev", "minutes", "standard", "actual", "over", "owed", "outstanding", "qty", "reorder", "gap", "days", "rate", "hhi", "people", "leads", "won", "decided", "tasks", "count"].forEach(function (k) {
    if (params[k] != null && params[k] !== "") params[k] = "\u2066" + wfNum(params[k]) + "\u2069";
  });
  ["month", "field"].forEach(function (k) {
    if (params[k] != null && params[k] !== "") params[k] = "\u2066" + String(params[k]) + "\u2069";
  });
  params.figure = "\u2066" + params.figure + "\u2069";
  return wfL("f." + f.code, params);
}
function wfKindBadge(kind) {
  if (kind === "fact") return '<span class="badge b-cyan">' + esc(wfL("wfKindFact")) + "</span>";
  if (kind === "estimate") return '<span class="badge b-amber">' + esc(wfL("wfKindEst")) + "</span>";
  return '<span class="badge b-muted">' + esc(wfL("wfKindSugg")) + "</span>";
}

function wfSummary(r) {
  const s = r.summary;
  return '<div class="kpis">' +
    kpi(wfL("wfRan"), wfNum(s.ran)) +
    kpi(wfL("wfFound"), wfNum(s.findings), wfL("wfSevere") + " " + wfNum(s.severe)) +
    kpi(wfL("wfFacts"), wfNum(s.facts)) +
    kpi(wfL("wfEstimates"), wfNum(s.estimates)) +
    kpi(wfL("wfSuggestions"), wfNum(s.suggestions)) +
    "</div>";
}

function wfAgentCard(r) {
  const name = wfL("ag." + r.id);
  const done = (UI.wfDone || {});
  let body;
  if (r.status === "nodata") body = '<div class="small muted" style="margin-top:6px">' + esc(wfL("wfNodata")) + "</div>";
  else if (!r.findings.length) body = '<div class="small muted" style="margin-top:6px">' + esc(L("الوكيل قرا السجلات ومفيش حاجة محتاجة تدخل.", "The agent read the records and found nothing that needs attention.")) + "</div>";
  else {
    body = r.findings.map(function (f) {
      const key = r.id + ":" + f.code;
      const act = (f.action && r.mayAct && !done[key])
        ? '<button class="btn btn-ghost btn-sm" data-act="wf-task" data-agent="' + esc(r.id) + '" data-code="' + esc(f.code) + '" data-title="' + esc(f.action.title || "") + '" data-title-en="' + esc(f.action.titleEn || "") + '">' + esc(wfL("wfMakeTask")) + "</button>"
        : (f.action && done[key] ? '<span class="small muted">' + esc(wfL("wfDone")) + "</span>" : (f.action && !r.mayAct ? '<span class="small muted">' + esc(wfL("wfPermRead")) + "</span>" : ""));
      return '<div class="row-between" style="gap:10px;margin-top:10px;align-items:flex-start;flex-wrap:wrap">' +
        '<div style="flex:1;min-width:240px">' + wfKindBadge(f.kind) + " " +
        '<span style="margin-inline-start:6px">' + esc(wfSentence(f)) + "</span></div>" + act + "</div>";
    }).join("");
  }
  const level = r.level === "on" ? wfL("wfPermOn") : r.level === "read" ? wfL("wfPermRead") : wfL("wfPermOff");
  const outside = r.outside ? '<div class="small muted" style="margin-top:10px">' + esc(wfL("out." + r.id)) + "</div>" : "";
  return '<section class="card" style="margin-top:14px"><div class="row-between" style="gap:10px;align-items:center;flex-wrap:wrap">' +
    '<div class="card-title" style="margin:0">' + esc(name) + '</div>' +
    '<div class="small muted">' + esc(wfL("wfLevelCol")) + ": " + esc(level) + " · " + esc(wfL("wfReads")) + ": " + esc(wfL("rd." + r.id)) + "</div></div>" +
    body + outside + "</section>";
}

function wfReportCard(r) {
  const blocked = r.summary.blocked && r.summary.blocked.length
    ? '<div class="small muted" style="margin-top:10px">' + esc(wfL("wfBlocked")) + esc(r.summary.blocked.map(function (id) { return wfL("ag." + id); }).join(" · ")) + "</div>"
    : "";
  const head = '<div class="page-head" style="margin-bottom:0"><div><h2 style="margin:0">' + esc(wfL("wfReport")) + '</h2><p class="sub">' + esc("«" + (r.request || wfL("wfAll")) + "»") + "</p></div></div>";
  if (!r.routed) return '<section class="card" style="margin-top:14px">' + head + '<div class="note warn" style="margin-top:10px">' + icon("info", 16) + "<span>" + esc(wfL("wfNoRoute")) + "</span></div>" + blocked + "</section>";
  return '<section class="card" style="margin-top:14px">' + head + wfSummary(r) +
    r.agents.map(wfAgentCard).join("") + blocked + "</section>";
}

function wfPermCard() {
  const perms = wfPerms();
  const rows = AWX.AGENTS.map(function (a) {
    const lvl = AWX.permits(perms, a.id);
    const sel = '<select class="input" data-act="wf-perm" data-id="' + esc(a.id) + '" aria-label="' + esc(wfL("wfLevelCol") + " — " + wfL("ag." + a.id)) + '" style="max-width:170px">' +
      ["on", "read", "off"].map(function (k) {
        const label = k === "on" ? wfL("wfPermOn") : k === "read" ? wfL("wfPermRead") : wfL("wfPermOff");
        return '<option value="' + k + '"' + (lvl === k ? " selected" : "") + ">" + esc(label) + "</option>";
      }).join("") + "</select>";
    return '<tr><td>' + esc(wfL("ag." + a.id)) + '</td><td class="small muted">' + esc(wfL("rd." + a.id)) + "</td><td>" + sel + "</td></tr>";
  }).join("");
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(wfL("wfPermTitle")) + "</div>" +
    '<div class="small muted" style="margin-top:6px">' + esc(wfL("wfPermHint")) + "</div>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="table"><thead><tr><th>' + esc(wfL("wfAgentCol")) + "</th><th>" + esc(wfL("wfReads")) + "</th><th>" + esc(wfL("wfLevelCol")) + "</th></tr></thead><tbody>" + rows + "</tbody></table></div></section>";
}

function viewWorkforce() {
  const head = '<div class="page-head"><div><h1>' + esc(wfL("wfTitle")) + '</h1><p class="sub">' + esc(wfL("wfSub")) + "</p></div>" +
    '<div class="page-actions">' + badge(wfNum(AWX.AGENTS.length) + " " + L("وكيل", "agents"), "b-cyan") + "</div></div>";
  const box = '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(wfL("wfReq")) + "</div>" +
    '<div class="row-between" style="gap:10px;margin-top:10px;align-items:flex-end;flex-wrap:wrap">' +
    '<div style="flex:1;min-width:240px"><input class="input" id="wfReq" aria-label="' + esc(wfL("wfReq")) + '" placeholder="' + esc(wfL("wfReqPh")) + '" value="' + esc(UI.wfReq || "") + '"></div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" data-act="wf-run">' + esc(wfL("wfRun")) + "</button>" +
    '<button class="btn btn-ghost" data-act="wf-all">' + esc(wfL("wfAll")) + "</button></div></div></section>";
  const last = UI.wfLast
    ? '<div class="small muted" style="margin-top:10px">' + esc(wfL("wfLog")) + ": " + esc(wfL("wfLogLine", { at: String(UI.wfLast.at || "").slice(0, 16).replace("T", " "), q: (UI.wfLast.request || wfL("wfAll")).slice(0, 60), n: UI.wfLast.summary.ran, f: UI.wfLast.summary.findings })) + "</div>"
    : "";
  const report = UI.wfReport ? wfReportCard(UI.wfReport) : '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(wfL("wfReport")) + '</div><div class="small muted" style="margin-top:6px">' + esc(wfL("wfNoReport")) + "</div>" + last + "</section>";
  const ceiling = '<div class="note warn" style="margin-top:14px">' + icon("info", 16) + "<span>" + esc(wfL("wfCeiling")) + "</span></div>";
  return head + box + report + wfPermCard() + ceiling;
}

function wfRun(request) {
  const r = AWX.coordinate(request, wfCtx(), wfPerms());
  UI.wfReport = r;
  UI.wfReq = request;
  UI.wfDone = UI.wfDone || {};
  UI.wfLast = { at: new Date().toISOString(), request: r.request, summary: r.summary };
  if (typeof DB.audit === "function") DB.audit("workforce.run", "agents", r.summary.routed + "", (r.request || "all").slice(0, 60) + " | " + r.summary.ran + " agents, " + r.summary.findings + " findings");
  if (typeof DB.flush === "function") DB.flush();
  renderPage();
}

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  const act = String(el.dataset.act || "");
  if (act === "wf-run") {
    e.preventDefault();
    const input = document.getElementById("wfReq");
    wfRun(input ? input.value : (UI.wfReq || ""));
    return;
  }
  if (act === "wf-all") {
    e.preventDefault();
    wfRun("");
    return;
  }
  if (act !== "wf-task") return;
  e.preventDefault();
  if (typeof DB.allow === "function" && !DB.allow("write")) { toast(wfL("wfRefused"), "err"); return; }
  const title = APP.lang === "ar" ? (el.dataset.title || "") : (el.dataset.titleEn || el.dataset.title || "");
  const rec = Store.add("tasks", {
    id: uid("tsk"), title: title, due: wfToday(), status: "todo",
    priority: "high", desc: wfL("ag." + el.dataset.agent) + " (5.7)"
  });
  if (!rec) { toast(wfL("wfRefused"), "err"); return; }
  if (typeof DB.audit === "function") DB.audit("agent.action", "tasks", rec.id, String(el.dataset.agent || "") + ":" + String(el.dataset.code || ""));
  if (typeof DB.flush === "function") DB.flush();
  UI.wfDone = UI.wfDone || {};
  UI.wfDone[String(el.dataset.agent) + ":" + String(el.dataset.code)] = 1;
  toast(wfL("wfTaskMade"), "ok");
  renderPage();
});

document.addEventListener("change", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act='wf-perm']") : null;
  if (!el) return;
  const id = String(el.dataset.id || "");
  if (!AWX.byId[id]) return;
  const v = String(el.value || "on");
  if (AWX.LEVELS.indexOf(v) === -1) return;
  if (typeof DB.allow === "function" && !DB.allow("write")) { toast(wfL("wfRefused"), "err"); renderPage(); return; }
  if (!DB.data.agentPerms || typeof DB.data.agentPerms !== "object") DB.data.agentPerms = {};
  DB.data.agentPerms[id] = v;
  if (typeof DB.audit === "function") DB.audit("agent.permission", "agents", id, v);
  if (typeof DB.flush === "function") DB.flush();
  renderPage();
});
