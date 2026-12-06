/* ============================================================================
   NEXORA module 5.5 — the operations agent's judgement, as arithmetic.

   The specification asks an operations agent to: follow how work is running,
   find delays, analyse bottlenecks, watch operating indicators, suggest
   redistributing resources, find waste, follow recurring problems, and offer
   improvements.

   Each of those is a computation over records the platform already holds: the
   documented procedures with their standard times, the runs with what actually
   happened, the open tasks with their dates and owners, and the projects with
   their end dates. The agent's output is a finding with the figure behind it
   and a proposed action - never a sentence of advice with no number in it.

   Pure logic. The node tests run this file directly.
   ========================================================================== */
const OAX = (function () {
  /* The operations engine arrives in its own bundle, which may load after this
     file. Resolve it at call time so a late bundle is picked up instead of
     leaving every engine-backed figure silently empty. */
  function eng() {
    if (typeof OPSX !== "undefined" && OPSX) return OPSX;
    if (typeof module !== "undefined" && module.exports && typeof require === "function") {
      try { return require("./opsx.js"); } catch (e) { return null; }
    }
    return null;
  }

  function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
  function daysLate(dueISO, today) {
    if (!dueISO) return null;
    const a = Date.parse(String(dueISO).slice(0, 10) + "T00:00:00Z");
    const b = Date.parse(String(today).slice(0, 10) + "T00:00:00Z");
    if (isNaN(a) || isNaN(b)) return null;
    return Math.round((b - a) / 864e5);
  }
  function round1(n) { return Math.round(n * 10) / 10; }

  /* ------------------------------ indicators ------------------------------ */
  function kpis(input) {
    const ENGINE = eng();
    const i = input || {};
    const procs = i.procs || [], runs = i.runs || [], tasks = i.tasks || [], projects = i.projects || [];
    const today = i.today || new Date().toISOString().slice(0, 10);
    const sum = ENGINE ? ENGINE.summary(procs, runs) : { units: 0, hours: 0, perUnit: 0, defectRate: 0 };
    const open = tasks.filter(function (t) { return t && t.status !== "done"; });
    const late = open.filter(function (t) { const d = daysLate(t.due, today); return d !== null && d > 0; });
    const done = tasks.filter(function (t) { return t && t.status === "done"; });
    const doneLate = done.filter(function (t) { const d = daysLate(t.due, today); return d !== null && d > 0; });
    const projLate = projects.filter(function (p) { const d = daysLate(p.end, today); return p.status !== "done" && p.status !== "closed" && d !== null && d > 0; });
    return {
      units: sum.units, hours: round1(sum.hours), perUnit: round1(sum.perUnit), defectRate: round1(sum.defectRate),
      openTasks: open.length, lateTasks: late.length, doneTasks: done.length, lateDone: doneLate.length,
      onTimeRate: done.length ? Math.round(((done.length - doneLate.length) / done.length) * 100) : null,
      lateProjects: projLate.length, procedures: procs.length, runs: runs.length
    };
  }

  /* ------------------------------ bottlenecks ----------------------------- */
  /* A stage is a bottleneck when it holds the largest share of the minutes on a
     procedure that is actually run; the ranking weighs that share by the number
     of runs, so a heavy stage on a procedure nobody runs does not lead. */
  function bottlenecks(procs, runs) {
    const ENGINE = eng();
    const out = [];
    (procs || []).forEach(function (p) {
      const mine = ENGINE ? ENGINE.usableRuns(ENGINE.runsFor(p.id, runs)) : [];
      if (!mine.length || !ENGINE) return;
      const st = ENGINE.stageStats(p, mine);
      const idx = st.bottleneckIndex;
      if (idx == null || idx < 0) return;
      const row = st.rows[idx];
      const perUnit = row ? num(row.avgMin) : 0;
      const target = row ? num(row.targetMin) : 0;
      out.push({
        procId: p.id, name: p.name || "", stage: row ? row.name : "",
        share: Math.round(num(row && row.share)), minutes: round1(perUnit), target: round1(target),
        over: target > 0 ? round1(perUnit - target) : null, runs: mine.length, weight: Math.round(num(row && row.share) * mine.length)
      });
    });
    return out.sort(function (a, b) { return b.weight - a.weight; });
  }

  /* -------------------------------- delays -------------------------------- */
  function delays(input) {
    const i = input || {};
    const today = i.today || new Date().toISOString().slice(0, 10);
    const lateTasks = (i.tasks || []).filter(function (t) {
      const d = daysLate(t.due, today);
      return t.status !== "done" && d !== null && d > 0;
    }).map(function (t) {
      return { id: t.id, title: t.title || "", assignee: t.assignee || "", daysLate: daysLate(t.due, today), priority: t.priority || "" };
    }).sort(function (a, b) { return b.daysLate - a.daysLate; });
    const lateProjects = (i.projects || []).filter(function (p) {
      const d = daysLate(p.end, today);
      return p.status !== "done" && p.status !== "closed" && d !== null && d > 0;
    }).map(function (p) {
      return { id: p.id, name: p.name || "", daysLate: daysLate(p.end, today), manager: p.manager || "" };
    }).sort(function (a, b) { return b.daysLate - a.daysLate; });
    return { tasks: lateTasks, projects: lateProjects, count: lateTasks.length + lateProjects.length };
  }

  /* ---------------------------- recurring problems ------------------------ */
  /* A procedure's defect rate over its own runs, and whether the later runs are
     worse than the earlier ones: that is what makes a problem recurring rather
     than a bad day. */
  function recurring(procs, runs, minRuns) {
    const ENGINE = eng();
    const floor = minRuns == null ? 3 : minRuns;
    const out = [];
    (procs || []).forEach(function (p) {
      const mine = ENGINE ? ENGINE.usableRuns(ENGINE.runsFor(p.id, runs)) : [];
      if (!ENGINE || mine.length < floor) return;
      const ordered = mine.slice().sort(function (a, b) { return String(a.date || "").localeCompare(String(b.date || "")); });
      const rate = function (list) {
        const q = list.reduce(function (a, r) { return a + ENGINE.quantity(r); }, 0);
        const d = list.reduce(function (a, r) { return a + ENGINE.defects(r); }, 0);
        return q ? (d / q) * 100 : 0;
      };
      const half = Math.floor(ordered.length / 2);
      const first = rate(ordered.slice(0, half)), second = rate(ordered.slice(half));
      const all = rate(ordered);
      if (all <= 0) return;
      out.push({ procId: p.id, name: p.name || "", rate: round1(all), runs: ordered.length, trend: round1(second - first), worsening: second - first > 1 });
    });
    return out.sort(function (a, b) { return b.rate - a.rate; });
  }

  /* --------------------------------- waste -------------------------------- */
  /* Waste is measured in the unit the records hold: the minutes spent reworking
     defective units, and the minutes spent over the documented standard. */
  function waste(procs, runs) {
    const ENGINE = eng();
    let reworkMin = 0, overMin = 0, units = 0, defects = 0;
    (procs || []).forEach(function (p) {
      const mine = ENGINE ? ENGINE.usableRuns(ENGINE.runsFor(p.id, runs)) : [];
      if (!ENGINE || !mine.length) return;
      const standard = ENGINE.standardMinutes(p);
      const q = mine.reduce(function (a, r) { return a + ENGINE.quantity(r); }, 0);
      const d = mine.reduce(function (a, r) { return a + ENGINE.defects(r); }, 0);
      const mins = mine.reduce(function (a, r) { return a + ENGINE.runMinutes(r); }, 0);
      units += q; defects += d;
      if (q > 0) reworkMin += d * (mins / q);
      if (standard > 0 && q > 0) overMin += Math.max(0, mins - standard * q);
    });
    return { reworkMinutes: Math.round(reworkMin), overStandardMinutes: Math.round(overMin), units: units, defects: defects };
  }

  /* ------------------------------ rebalancing ----------------------------- */
  function load(tasks, today) {
    const map = {};
    (tasks || []).forEach(function (t) {
      if (!t || t.status === "done") return;
      const who = String(t.assignee || "").trim() || "—";
      if (!map[who]) map[who] = { who: who, open: 0, overdue: 0, urgent: 0, weight: 0 };
      const d = daysLate(t.due, today);
      map[who].open += 1;
      if (d !== null && d > 0) map[who].overdue += 1;
      if (t.priority === "urgent") map[who].urgent += 1;
      map[who].weight = map[who].open + map[who].overdue * 2 + map[who].urgent;
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.weight - a.weight; });
  }
  /* A suggestion, not a move: the heaviest owner gives up as many tasks as it
     takes to come within one of the lightest, and nothing is written. */
  function rebalance(rows) {
    const list = (rows || []).slice();
    if (list.length < 2) return [];
    const moves = [];
    const sorted = list.slice().sort(function (a, b) { return b.weight - a.weight; });
    const top = sorted[0], bottom = sorted[sorted.length - 1];
    const gap = top.weight - bottom.weight;
    if (gap < 3) return [];
    const move = Math.floor(gap / 2);
    moves.push({ from: top.who, to: bottom.who, count: move, gap: gap });
    return moves;
  }

  /* -------------------------------- findings ------------------------------ */
  /* Every finding carries the figure that produced it and the action it
     implies; the screen turns the action into a real task on request. */
  function findings(input) {
    const i = input || {};
    const today = i.today || new Date().toISOString().slice(0, 10);
    const k = kpis({ procs: i.procs, runs: i.runs, tasks: i.tasks, projects: i.projects, today: today });
    const out = [];
    const dl = delays({ tasks: i.tasks, projects: i.projects, today: today });
    if (dl.tasks.length) {
      const worst = dl.tasks[0];
      out.push({ code: "late_tasks", severity: 3, figure: dl.tasks.length, params: { days: worst.daysLate, who: worst.assignee } });
    }
    if (dl.projects.length) out.push({ code: "late_projects", severity: 3, figure: dl.projects.length, params: { days: dl.projects[0].daysLate } });
    const bn = bottlenecks(i.procs, i.runs);
    if (bn.length && bn[0].share >= 40) out.push({ code: "bottleneck", severity: 2, figure: bn[0].share, params: { stage: bn[0].stage, proc: bn[0].name, over: bn[0].over } });
    const rec = recurring(i.procs, i.runs, 3);
    if (rec.length) out.push({ code: "recurring_defects", severity: 2, figure: rec[0].rate, params: { proc: rec[0].name, trend: rec[0].trend, worsening: rec[0].worsening } });
    const w = waste(i.procs, i.runs);
    if (w.overStandardMinutes > 0) out.push({ code: "over_standard", severity: 1, figure: w.overStandardMinutes, params: { rework: w.reworkMinutes } });
    const rows = load(i.tasks, today);
    const mv = rebalance(rows);
    if (mv.length) out.push({ code: "unbalanced_load", severity: 2, figure: mv[0].gap, params: { from: mv[0].from, to: mv[0].to, count: mv[0].count } });
    if (k.onTimeRate != null && k.onTimeRate < 70) out.push({ code: "on_time_low", severity: 2, figure: k.onTimeRate, params: {} });
    return out.sort(function (a, b) { return b.severity - a.severity || b.figure - a.figure; });
  }

  return {
    kpis: kpis, bottlenecks: bottlenecks, delays: delays, recurring: recurring,
    waste: waste, load: load, rebalance: rebalance, findings: findings, daysLate: daysLate
  };
})();
if (typeof module !== "undefined") module.exports = OAX;
