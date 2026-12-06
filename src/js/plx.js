/* ==========================================================================
   NEXORA planning engine (module 5.3). Goals, their milestones, the priority
   order and a week that fits real capacity.

   Pure functions, no DOM: the planner screen passes the records in, node runs
   the same engine in the tests. The engine is deterministic on purpose - the
   same inputs always give the same plan, so a person can check it. Writing a
   plan in prose, or learning from feedback, needs a model, and the screen says
   exactly that instead of pretending.
   ========================================================================== */
const PLX = (function () {
  "use strict";
  const DAY = 86400000;
  const DEFAULT_CAP = 6;      /* hours a person really has in one day */
  const DEFAULT_DAYS = 5;     /* a working week */

  function num(v, d) { const n = Number(v); return isFinite(n) && n >= 0 ? n : d; }
  function txt(v) { return String(v == null ? "" : v).trim(); }
  function dayKey(d) { return new Date(d).toISOString().slice(0, 10); }
  function addDays(iso, n) { return new Date(Date.parse(iso) + n * DAY).toISOString(); }

  /* milestones carry weights; a goal is only measurable when they add up to 100 */
  function milestoneWeights(ms) {
    const list = Array.isArray(ms) ? ms : [];
    const sum = list.reduce(function (a, m) { return a + num(m.weight, 0); }, 0);
    return { ok: list.length > 0 && Math.round(sum) === 100, sum: Math.round(sum), count: list.length, problem: list.length === 0 ? "empty" : (Math.round(sum) === 100 ? "" : "sum") };
  }
  /* a goal's progress is the weight of what is done, never a count of records */
  function goalProgress(ms) {
    const list = Array.isArray(ms) ? ms : [];
    if (!list.length) return 0;
    const total = list.reduce(function (a, m) { return a + num(m.weight, 0); }, 0);
    if (!total) return 0;
    const done = list.reduce(function (a, m) { return a + (m.done ? num(m.weight, 0) : 0); }, 0);
    return Math.round((done / total) * 100);
  }
  /* priority: higher is more urgent. Deadline pressure, then the stated priority,
     then the effort (a small task that unblocks more is worth doing first). */
  function score(t, now) {
    const prio = Math.min(3, Math.max(1, Math.round(num(t.priority, 2))));
    const hours = Math.max(0.25, num(t.estimate, 1));
    let urgency = 0;
    if (t.due) {
      const left = (Date.parse(t.due) - now) / DAY;
      urgency = left <= 0 ? 40 : left <= 1 ? 30 : left <= 3 ? 22 : left <= 7 ? 14 : 6;
    }
    return Math.round((urgency + prio * 8 + (1 / hours) * 4) * 100) / 100;
  }
  function rank(tasks, now) {
    const t0 = now === undefined ? Date.now() : now;
    return (Array.isArray(tasks) ? tasks : [])
      .filter(function (t) { return t && String(t.status || "") !== "done"; })
      .map(function (t) { return { id: t.id, title: txt(t.title), owner: txt(t.owner), due: txt(t.due), estimate: Math.max(0.25, num(t.estimate, 1)), priority: Math.min(3, Math.max(1, Math.round(num(t.priority, 2)))), milestone: txt(t.milestone), score: score(t, t0) }; })
      .sort(function (a, b) { return b.score - a.score || String(a.due || "9").localeCompare(String(b.due || "9")) || String(a.id).localeCompare(String(b.id)); });
  }

  /* the week: walk the ranked tasks and put each one on the first day its owner has
     room for it, never after its own due date; anything that does not fit is named
     with the reason instead of being squeezed in */
  function week(opts) {
    const o = opts || {};
    const start = o.start ? new Date(o.start).toISOString() : new Date().toISOString();
    const days = Math.max(1, Math.min(14, Math.round(num(o.days, DEFAULT_DAYS))));
    const cap = num(o.capacityPerDay, DEFAULT_CAP) || DEFAULT_CAP;
    /* no members means nobody to put the work on: every task is then named as having
       no owner instead of being quietly piled on an unnamed bucket */
    const members = (Array.isArray(o.members) ? o.members : []).map(function (m) {
      return { id: txt(m.id || m.name), name: txt(m.name || m.id) };
    });
    const grid = {};
    const dayList = [];
    for (let d = 0; d < days; d++) {
      const date = addDays(start, d);
      dayList.push(date);
      grid[dayKey(date)] = {};
      members.forEach(function (m) { grid[dayKey(date)][m.id || "-"] = 0; });
    }
    const ranked = rank(o.tasks, o.now);
    const placed = [];
    const unscheduled = [];
    const known = {};
    members.forEach(function (m) { known[m.id || "-"] = true; });
    ranked.forEach(function (t) {
      const owner = t.owner || "-";
      /* a task whose owner is not one of the people this plan was made for cannot be
         placed on a calendar: it is named, not silently dropped on someone else */
      if (!known[owner]) {
        unscheduled.push({ id: t.id, title: t.title, reason: "no-owner", hours: t.estimate, owner: owner });
        return;
      }
      /* one task that needs more hours than a person has in a day cannot be placed
         honestly on a day: it is named so it gets split, not stretched */
      if (t.estimate > cap) {
        unscheduled.push({ id: t.id, title: t.title, reason: "too-big", hours: t.estimate, owner: owner });
        return;
      }
      const dueDay = t.due ? dayKey(t.due) : "";
      let put = false;
      for (let d = 0; d < dayList.length && !put; d++) {
        const k = dayKey(dayList[d]);
        if (dueDay && k > dueDay) break;
        if (grid[k][owner] + t.estimate <= cap) {
          grid[k][owner] += t.estimate;
          placed.push({ id: t.id, title: t.title, owner: owner, date: k, hours: t.estimate, score: t.score, milestone: t.milestone });
          put = true;
        }
      }
      if (!put) unscheduled.push({ id: t.id, title: t.title, reason: dueDay && dueDay < dayKey(start) ? "past-due" : "no-capacity", hours: t.estimate, due: t.due, owner: owner });
    });
    const load = members.map(function (m) {
      const key = m.id || "-";
      const hours = dayList.reduce(function (a, date) { return a + grid[dayKey(date)][key]; }, 0);
      return { owner: key, name: m.name, hours: Math.round(hours * 100) / 100, capacity: Math.round(cap * days * 100) / 100, used: Math.round((hours / (cap * days)) * 100) };
    });
    /* a person is over-committed when everything they own - placed and not placed -
       is more than the week holds; the warning names the gap, it does not hide it */
    const demand = {};
    placed.concat(unscheduled).forEach(function (x) { if (x.owner && x.owner !== "-") demand[x.owner] = (demand[x.owner] || 0) + x.hours; });
    const warnings = [];
    load.forEach(function (l) {
      const want = Math.round((demand[l.owner] || 0) * 100) / 100;
      if (want > l.capacity) warnings.push({ kind: "over-demand", owner: l.owner, name: l.name, demand: want, capacity: l.capacity, gap: Math.round((want - l.capacity) * 100) / 100 });
    });
    const planned = placed.reduce(function (a, p) { return a + p.hours; }, 0);
    return {
      start: dayKey(start), days: dayList.map(function (d) { return dayKey(d); }),
      placed: placed, unscheduled: unscheduled, load: load, warnings: warnings,
      summary: {
        tasks: ranked.length, placedCount: placed.length, unscheduledCount: unscheduled.length,
        plannedHours: Math.round(planned * 100) / 100,
        capacityHours: Math.round(cap * days * members.length * 100) / 100,
        fill: members.length ? Math.round((planned / (cap * days * members.length)) * 100) : 0
      }
    };
  }

  /* a milestone is at risk when what is left of it does not fit the capacity before its date */
  function atRisk(milestones, tasks, opts) {
    const o = opts || {};
    const now = o.now === undefined ? Date.now() : o.now;
    const cap = num(o.capacityPerDay, DEFAULT_CAP) || DEFAULT_CAP;
    const people = Math.max(1, Array.isArray(o.members) && o.members.length ? o.members.length : 1);
    return (Array.isArray(milestones) ? milestones : []).filter(function (m) { return m && !m.done && m.due; }).map(function (m) {
      const left = (Date.parse(m.due) - now) / DAY;
      const hours = (Array.isArray(tasks) ? tasks : []).filter(function (t) { return t && t.milestone === m.id && String(t.status || "") !== "done"; })
        .reduce(function (a, t) { return a + Math.max(0.25, num(t.estimate, 1)); }, 0);
      const room = Math.max(0, Math.floor(left) + 1) * cap * people;
      return { id: m.id, title: txt(m.title), due: txt(m.due), hours: Math.round(hours * 100) / 100, room: Math.round(room * 100) / 100, risk: hours > room, daysLeft: Math.round(left) };
    });
  }

  /* An owner is stored as whatever the task carries: a handle, an email or a
     member id. Show the person's name when the member list knows them, and the
     stored value when it does not, rather than printing a raw handle. */
  function ownerName(o, members) {
    const k = String(o === undefined || o === null ? "" : o).trim();
    if (!k) return "";
    const list = Array.isArray(members) ? members : [];
    const low = k.toLowerCase();
    const m = list.filter(function (x) {
      return x && (String(x.email || "").toLowerCase() === low || String(x.id || "") === k || String(x.name || "") === k);
    })[0];
    return (m && m.name) ? String(m.name) : k;
  }

  return { DAY: DAY, DEFAULT_CAP: DEFAULT_CAP, ownerName: ownerName, DEFAULT_DAYS: DEFAULT_DAYS, milestoneWeights: milestoneWeights, goalProgress: goalProgress, score: score, rank: rank, week: week, atRisk: atRisk };
})();

if (typeof module !== "undefined" && module.exports) module.exports = PLX;
