/* ==========================================================================
   NEXORA quality rules (module 9.9). Criteria, checklists, nonconformities,
   corrective and preventive actions, defect causes and the quality indicators.

   Pure functions, no DOM: the quality screen passes the records in, node runs
   the same rules in the tests. Everything here is counted from what the user
   recorded; nothing is estimated, and an empty record reports empty rather
   than a flattering score.
   ========================================================================== */
const QLX = (function () {
  "use strict";
  const DAY = 86400000;
  const SEVERITY = { low: 1, medium: 2, high: 3, critical: 4 };

  function num(v, d) { const n = Number(v); return isFinite(n) ? n : d; }
  function txt(v) { return String(v == null ? "" : v).trim(); }
  function dayMs(iso) { const t = Date.parse(txt(iso)); return isFinite(t) ? t : null; }
  function daysTo(iso, now) {
    const t = dayMs(iso);
    if (t === null) return null;
    const t0 = now === undefined ? Date.now() : now;
    return Math.round((t - t0) / DAY);
  }
  function rank(sev) { return SEVERITY[txt(sev).toLowerCase()] || SEVERITY.medium; }

  /* a checklist run: pass and fail count, "not applicable" is left out of the
     rate instead of being counted as a pass */
  function score(items) {
    const list = Array.isArray(items) ? items : [];
    let pass = 0, fail = 0, na = 0, open = 0;
    list.forEach(function (it) {
      const st = txt(it && it.state).toLowerCase();
      if (st === "pass") pass++;
      else if (st === "fail") fail++;
      else if (st === "na") na++;
      else open++;
    });
    const judged = pass + fail;
    return {
      total: list.length, pass: pass, fail: fail, na: na, open: open,
      judged: judged,
      pct: judged ? Math.round((pass / judged) * 100) : null,
      complete: list.length > 0 && open === 0,
      clean: list.length > 0 && open === 0 && fail === 0
    };
  }

  /* first pass yield: the average rate of the runs that were actually finished,
     a run still in progress is not a result yet */
  function firstPass(runs) {
    const done = (Array.isArray(runs) ? runs : []).map(function (r) { return score(r && r.items); }).filter(function (s) { return s.complete && s.judged > 0; });
    if (!done.length) return null;
    const sum = done.reduce(function (a, s) { return a + s.pct; }, 0);
    return Math.round(sum / done.length);
  }

  /* where a nonconformity stands: closed wins, then containment, then open */
  function ncState(nc, now) {
    const n = nc || {};
    const status = txt(n.status).toLowerCase();
    const dueLeft = daysTo(n.due, now);
    let state = "open";
    if (status === "closed" || n.closed) state = "closed";
    else if (status === "contained") state = "contained";
    const late = state === "closed" ? false : (dueLeft !== null && dueLeft < 0);
    return {
      state: state,
      late: late,
      dueLeft: dueLeft,
      severity: txt(n.severity).toLowerCase() || "medium",
      weight: rank(n.severity)
    };
  }

  /* what needs attention first: critical and late before quiet and open */
  function ncList(ncs, now) {
    const out = (Array.isArray(ncs) ? ncs : []).map(function (n) {
      const st = ncState(n, now);
      return Object.assign({ id: n.id, title: n.title, cause: txt(n.cause), owner: txt(n.owner), due: txt(n.due) }, st);
    });
    out.sort(function (a, b) {
      if ((a.state === "closed") !== (b.state === "closed")) return a.state === "closed" ? 1 : -1;
      if (a.late !== b.late) return a.late ? -1 : 1;
      if (b.weight !== a.weight) return b.weight - a.weight;
      return (a.dueLeft === null ? 1e9 : a.dueLeft) - (b.dueLeft === null ? 1e9 : b.dueLeft);
    });
    return out;
  }

  /* a corrective or preventive action has one job: land by its date */
  function actionState(a, now) {
    const act = a || {};
    const done = txt(act.status).toLowerCase() === "done" || !!act.done;
    const left = daysTo(act.due, now);
    return {
      state: done ? "done" : (left !== null && left < 0 ? "overdue" : "open"),
      done: done,
      dueLeft: left,
      kind: txt(act.kind).toLowerCase() === "preventive" ? "preventive" : "corrective",
      open: !done
    };
  }

  function actionList(actions, now) {
    const out = (Array.isArray(actions) ? actions : []).map(function (a) {
      const st = actionState(a, now);
      return Object.assign({ id: a.id, title: a.title, owner: txt(a.owner), ncId: txt(a.ncId), due: txt(a.due) }, st);
    });
    out.sort(function (a, b) {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if ((a.state === "overdue") !== (b.state === "overdue")) return a.state === "overdue" ? -1 : 1;
      return (a.dueLeft === null ? 1e9 : a.dueLeft) - (b.dueLeft === null ? 1e9 : b.dueLeft);
    });
    return out;
  }

  /* defect causes as a real Pareto: biggest first, with the running share so
     the two or three causes that carry most of the problem are visible */
  function pareto(ncs) {
    const open = (Array.isArray(ncs) ? ncs : []).filter(function (n) { return !(n && (n.closed || txt(n.status).toLowerCase() === "closed")); });
    const counts = {};
    open.forEach(function (n) {
      const key = txt(n.cause) || "unrecorded";
      counts[key] = (counts[key] || 0) + 1;
    });
    const total = open.length;
    let run = 0;
    return Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b); }).map(function (k) {
      run += counts[k];
      return { cause: k, count: counts[k], pct: total ? Math.round((counts[k] / total) * 100) : 0, cum: total ? Math.round((run / total) * 100) : 0 };
    });
  }

  /* the quality indicators, each one counted from the records it names */
  function kpis(data, now) {
    const d = data || {};
    const ncs = Array.isArray(d.ncs) ? d.ncs : [];
    const acts = Array.isArray(d.actions) ? d.actions : [];
    const runs = Array.isArray(d.runs) ? d.runs : [];
    const states = ncs.map(function (n) { return ncState(n, now); });
    const acts2 = acts.map(function (a) { return actionState(a, now); });
    const closed = ncs.map(function (n, i) { return { n: n, s: states[i] }; }).filter(function (r) { return r.s.state === "closed"; });
    const closedLate = closed.filter(function (r) { const left = daysTo(r.n.closedAt, now); const due = daysTo(r.n.due, now); return r.n.closedAt && r.n.due && (dayMs(r.n.closedAt) > dayMs(r.n.due)); }).length;
    return {
      fpy: firstPass(runs),
      runs: runs.length,
      open: states.filter(function (s) { return s.state !== "closed"; }).length,
      critical: states.filter(function (s) { return s.state !== "closed" && s.weight >= SEVERITY.high; }).length,
      late: states.filter(function (s) { return s.late; }).length,
      actionsOpen: acts2.filter(function (s) { return s.open; }).length,
      actionsOverdue: acts2.filter(function (s) { return s.state === "overdue"; }).length,
      preventive: acts2.filter(function (s) { return s.kind === "preventive"; }).length,
      closed: closed.length,
      closedLate: closedLate,
      onTimeRate: closed.length ? Math.round(((closed.length - closedLate) / closed.length) * 100) : null
    };
  }

  /* the record's own gaps, named before a date can hurt: a criterion nobody
     owns, a nonconformity with no cause, an action with no date */
  function gaps(data) {
    const d = data || {};
    const out = [];
    (Array.isArray(d.criteria) ? d.criteria : []).forEach(function (c, i) {
      const name = txt(c && c.title) || "#" + (i + 1);
      if (!txt(c && c.owner)) out.push({ kind: "criterion-owner", id: (c && c.id) || name, title: name });
      if (txt(c && c.target) === "") out.push({ kind: "criterion-target", id: (c && c.id) || name, title: name });
    });
    (Array.isArray(d.ncs) ? d.ncs : []).forEach(function (n) {
      if (!txt(n && n.cause)) out.push({ kind: "nc-cause", id: (n && n.id) || txt(n && n.title), title: txt(n && n.title) });
    });
    (Array.isArray(d.actions) ? d.actions : []).forEach(function (a) {
      if (!txt(a && a.due)) out.push({ kind: "action-due", id: (a && a.id) || txt(a && a.title), title: txt(a && a.title) });
      if (!txt(a && a.owner)) out.push({ kind: "action-owner", id: (a && a.id) || txt(a && a.title), title: txt(a && a.title) });
    });
    return out;
  }

  /* one ordered line per thing that needs a decision now, quiet ones left out */
  function attention(data, now) {
    const d = data || {};
    const out = [];
    (Array.isArray(d.ncs) ? d.ncs : []).forEach(function (n) {
      const st = ncState(n, now);
      if (st.state === "closed") return;
      if (st.late) out.push({ id: n.id, kind: "nc-late", weight: st.weight + 1, dueLeft: st.dueLeft, title: txt(n.title) });
      else if (st.weight >= SEVERITY.high) out.push({ id: n.id, kind: "nc-severe", weight: st.weight, dueLeft: st.dueLeft, title: txt(n.title) });
    });
    (Array.isArray(d.actions) ? d.actions : []).forEach(function (a) {
      const st = actionState(a, now);
      if (st.state === "overdue") out.push({ id: a.id, kind: "action-overdue", weight: 3, dueLeft: st.dueLeft, title: txt(a.title) });
    });
    /* a failed run is a decision now only while it is the newest run of its
       checklist and nothing has been recorded from it yet: an old failure that a
       clean run has overtaken, or one already turned into a nonconformity, is
       history and does not belong in the list */
    const finished = (Array.isArray(d.runs) ? d.runs : []).filter(function (r) { return score(r && r.items).complete; });
    const newest = {};
    finished.forEach(function (r) {
      const key = txt(r.checklistId) || txt(r.title) || txt(r.id);
      const at = dayMs(r.at) || 0;
      if (!newest[key] || at >= newest[key].at) newest[key] = { at: at, r: r };
    });
    const recorded = {};
    (Array.isArray(d.ncs) ? d.ncs : []).forEach(function (n) { if (n && n.runId) recorded[n.runId] = true; });
    Object.keys(newest).forEach(function (k) {
      const r = newest[k].r;
      const s = score(r.items);
      if (!s.fail || recorded[r.id]) return;
      out.push({ id: r.id || "", kind: "run-failed", weight: 2, dueLeft: null, title: txt(r.title), fails: s.fail });
    });
    out.sort(function (a, b) {
      if (b.weight !== a.weight) return b.weight - a.weight;
      return (a.dueLeft === null ? 1e9 : a.dueLeft) - (b.dueLeft === null ? 1e9 : b.dueLeft);
    });
    return out;
  }

  /* the trend of finished runs, oldest to newest, so "continuous improvement"
     is a direction and not a slogan */
  function trend(runs) {
    const done = (Array.isArray(runs) ? runs : []).filter(function (r) { const s = score(r && r.items); return s.complete && s.judged > 0; });
    if (done.length < 2) return { direction: "flat", delta: 0, points: done.length };
    const first = score(done[0].items).pct;
    const last = score(done[done.length - 1].items).pct;
    const delta = last - first;
    return { direction: delta > 0 ? "up" : (delta < 0 ? "down" : "flat"), delta: delta, points: done.length };
  }

  return {
    DAY: DAY, SEVERITY: SEVERITY, score: score, firstPass: firstPass, ncState: ncState, ncList: ncList,
    actionState: actionState, actionList: actionList, pareto: pareto, kpis: kpis, gaps: gaps,
    attention: attention, trend: trend
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = QLX;
