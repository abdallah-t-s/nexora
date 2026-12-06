/* ---- plx.js ---- */
const PLX = (function () {
  "use strict";
  const DAY = 86400000;
  const DEFAULT_CAP = 6;      /* hours a person really has in one day */
  const DEFAULT_DAYS = 5;     /* a working week */

  function num(v, d) { const n = Number(v); return isFinite(n) && n >= 0 ? n : d; }
  function txt(v) { return String(v == null ? "" : v).trim(); }
  function dayKey(d) { return new Date(d).toISOString().slice(0, 10); }
  function addDays(iso, n) { return new Date(Date.parse(iso) + n * DAY).toISOString(); }

  function milestoneWeights(ms) {
    const list = Array.isArray(ms) ? ms : [];
    const sum = list.reduce(function (a, m) { return a + num(m.weight, 0); }, 0);
    return { ok: list.length > 0 && Math.round(sum) === 100, sum: Math.round(sum), count: list.length, problem: list.length === 0 ? "empty" : (Math.round(sum) === 100 ? "" : "sum") };
  }
  function goalProgress(ms) {
    const list = Array.isArray(ms) ? ms : [];
    if (!list.length) return 0;
    const total = list.reduce(function (a, m) { return a + num(m.weight, 0); }, 0);
    if (!total) return 0;
    const done = list.reduce(function (a, m) { return a + (m.done ? num(m.weight, 0) : 0); }, 0);
    return Math.round((done / total) * 100);
  }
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

  function week(opts) {
    const o = opts || {};
    const start = o.start ? new Date(o.start).toISOString() : new Date().toISOString();
    const days = Math.max(1, Math.min(14, Math.round(num(o.days, DEFAULT_DAYS))));
    const cap = num(o.capacityPerDay, DEFAULT_CAP) || DEFAULT_CAP;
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
      if (!known[owner]) {
        unscheduled.push({ id: t.id, title: t.title, reason: "no-owner", hours: t.estimate, owner: owner });
        return;
      }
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

/* ---- app.plan5.js ---- */
if (typeof I18N !== "undefined") {
  const PN_NOTE = {
    ar: "مخطط حقيقي على الجهاز: أهداف بمراحل موزونة (لازم مجموعها 100%)، ونسبة إنجاز محسوبة من وزن اللي خلص مش من عدد السطور، وترتيب أولويات من قرب الموعد والأولوية والجهد، وأسبوع بيتوزّع على قدرة كل شخص الحقيقية في اليوم. اللي مش داخل الأسبوع بيتقال سببه صريح: مالوش مسؤول، أو فات موعده، أو أكبر من يوم شغل (يتقسّم)، أو مفيش سعة. والمرحلة اللي مش هتلحق موعدها بتتعلم عليها. الحد الحقيقي: كتابة الخطة بالكلام أو التعلم من ملاحظاتك محتاج موديل، وده محتاج سيرفر.",
    en: "A real planner on this device: goals with weighted milestones (they have to add up to 100%), progress computed from the weight of what is done rather than a count of rows, a priority order built from the deadline, the stated priority and the effort, and a week distributed over what each person really has in a day. What does not fit is named with its reason: no owner, past due, bigger than a working day (so it gets split), or no capacity. A milestone that cannot make its date is flagged. The real ceiling: writing a plan in prose or learning from your feedback needs a model, and that needs a server."
  };
  Object.keys(PN_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.planner"] = PN_NOTE[lang]; });
}
function planGoals() { return (DB.data && Array.isArray(DB.data.goals)) ? DB.data.goals : []; }
function planCfg() {
  const c = (DB.data && DB.data.planCfg) || {};
  return { cap: Number(c.cap) > 0 ? Number(c.cap) : PLX.DEFAULT_CAP, days: Number(c.days) > 0 ? Number(c.days) : PLX.DEFAULT_DAYS };
}
function planMs(g) { return (g && Array.isArray(g.milestones)) ? g.milestones : []; }
function planOwners() {
  const seen = {};
  (DB.data.tasks || []).forEach(function (t) { const o = String(t.owner || "").trim(); if (o) seen[o] = true; });
  const members = (DB.data && Array.isArray(DB.data.members)) ? DB.data.members : [];
  return Object.keys(seen).map(function (o) { return { id: o, name: PLX.ownerName(o, members) }; });
}
function planName(o) {
  const members = (DB.data && Array.isArray(DB.data.members)) ? DB.data.members : [];
  return PLX.ownerName(o, members);
}
function planBar(pct) {
  return '<div style="height:6px;border-radius:99px;background:var(--line);overflow:hidden;margin-top:6px"><div style="height:100%;width:' + Math.max(0, Math.min(100, pct)) + '%;background:var(--accent)"></div></div>';
}
function planGoalsCard() {
  const goals = planGoals();
  const add = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">' +
    '<div class="field" style="min-width:200px"><label for="plGoalTitle">' + esc(L("الهدف", "The goal")) + '</label><input class="input" id="plGoalTitle" placeholder="' + esc(L("مثال: نوصل 50 عميل جديد", "For example: reach 50 new customers")) + '"></div>' +
    '<div class="field" style="min-width:150px"><label for="plGoalDue">' + esc(L("الموعد", "Target date")) + '</label><input class="input" id="plGoalDue" type="date"></div>' +
    '<button class="btn btn-primary" data-act="pl-goal-add">' + esc(L("ضيف هدف", "Add a goal")) + "</button></div>";
  if (!goals.length) return '<div class="small muted">' + esc(L("مفيش أهداف بعد. ضيف هدف ومراحله، والمخطط هيبني الأسبوع من مهامك الحقيقية.", "No goals yet. Add a goal with its milestones and the planner builds the week from your real tasks.")) + "</div>" + add;
  return goals.map(function (g) {
    const ms = planMs(g);
    const w = PLX.milestoneWeights(ms);
    const pct = PLX.goalProgress(ms);
    const rows = ms.length ? '<div class="table-wrap" style="margin-top:8px"><table class="tbl"><thead><tr><th>' + esc(L("المرحلة", "Milestone")) + "</th><th>" + esc(L("الوزن", "Weight")) + "</th><th>" + esc(L("الموعد", "Date")) + "</th><th>" + esc(L("خلصت", "Done")) + "</th><th></th></tr></thead><tbody>" +
      ms.map(function (m) {
        return "<tr><td>" + esc(m.title || "") + "</td><td>" + esc(String(m.weight || 0) + "%") + '</td><td class="small">' + esc(m.due || "-") + '</td><td><button class="btn btn-sm ' + (m.done ? "btn-primary" : "btn-ghost") + '" data-act="pl-ms-done" data-goal="' + esc(g.id) + '" data-id="' + esc(m.id) + '">' + esc(m.done ? L("خلصت", "Done") : L("لسه", "Open")) + '</button></td><td><button class="btn btn-sm btn-ghost" data-act="pl-ms-del" data-goal="' + esc(g.id) + '" data-id="' + esc(m.id) + '">' + esc(L("امسح", "Delete")) + "</button></td></tr>";
      }).join("") + "</tbody></table></div>" : '<div class="small muted" style="margin-top:8px">' + esc(L("مفيش مراحل. الهدف مش قابل للقياس غير بمراحل مجموع أوزانها 100%.", "No milestones. A goal is only measurable once its milestones add up to 100%.")) + "</div>";
    const msAdd = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">' +
      '<div class="field" style="min-width:160px"><label for="plMsTitle_' + esc(g.id) + '">' + esc(L("مرحلة", "Milestone")) + '</label><input class="input" id="plMsTitle_' + esc(g.id) + '"></div>' +
      '<div class="field" style="width:110px"><label for="plMsWeight_' + esc(g.id) + '">' + esc(L("الوزن %", "Weight %")) + '</label><input class="input" id="plMsWeight_' + esc(g.id) + '" type="number" min="1" max="100"></div>' +
      '<div class="field" style="width:160px"><label for="plMsDue_' + esc(g.id) + '">' + esc(L("الموعد", "Date")) + '</label><input class="input" id="plMsDue_' + esc(g.id) + '" type="date"></div>' +
      '<button class="btn btn-ghost" data-act="pl-ms-add" data-goal="' + esc(g.id) + '">' + esc(L("ضيف مرحلة", "Add milestone")) + "</button></div>";
    return '<div style="padding:12px 0;border-bottom:1px solid var(--line)"><div class="row-between" style="gap:10px;align-items:flex-start"><div style="flex:1"><div class="card-title">' + esc(g.title || "") + '</div><div class="card-sub">' + esc((g.due ? L("الموعد: ", "Target: ") + g.due : "") + " · " + pct + "%") + "</div>" + planBar(pct) + "</div>" +
      '<button class="btn btn-sm btn-ghost" data-act="pl-goal-del" data-id="' + esc(g.id) + '">' + esc(L("امسح الهدف", "Delete")) + "</button></div>" +
      (w.ok ? "" : '<div class="small" style="margin-top:8px;color:var(--warn)">' + esc(w.problem === "empty" ? L("الهدف من غير مراحل", "The goal has no milestones") : L("مجموع الأوزان " + w.sum + "% — لازم 100%", "The weights add up to " + w.sum + "% - they have to be 100%")) + "</div>") +
      rows + msAdd + "</div>";
  }).join("") + add;
}
function planWeekCard() {
  const cfg = planCfg();
  const owners = planOwners();
  const res = UI.planWeek;
  const controls = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end">' +
    '<div class="field" style="width:150px"><label for="plCap">' + esc(L("ساعات اليوم", "Hours a day")) + '</label><input class="input" id="plCap" type="number" min="1" max="12" value="' + esc(String(cfg.cap)) + '"></div>' +
    '<div class="field" style="width:130px"><label for="plDays">' + esc(L("أيام", "Days")) + '</label><input class="input" id="plDays" type="number" min="1" max="14" value="' + esc(String(cfg.days)) + '"></div>' +
    '<button class="btn btn-primary" data-act="pl-build">' + esc(L("ابني الأسبوع", "Build the week")) + "</button>" +
    '<span class="small muted">' + esc(L("المسؤولين من مهامك: ", "Owners from your tasks: ") + (owners.length ? owners.map(function (o) { return o.name; }).join(", ") : L("مفيش", "none"))) + "</span></div>";
  const noOwnerNote = owners.length ? "" : '<div class="note warn" style="margin-top:10px">' + icon("alert", 15) + "<span>" + esc(L("مهامك مالهاش مسؤول، فمفيش حد يتوزّع عليه الشغل. حدّد مسؤول لكل مهمة من شاشة المهام وبعدها ابني الأسبوع.", "Your tasks have no owner, so there is nobody to distribute the work to. Set an owner on each task in the tasks screen, then build the week.")) + "</span></div>";
  if (!res) return controls + noOwnerNote + '<div class="small muted" style="margin-top:10px">' + esc(L("اضغط «ابني الأسبوع» وكل مهمة هتتحط في أول يوم فيه سعة لصاحبها، ومش بعد موعدها.", "Press \"Build the week\" and every task lands on the first day its owner has room, never after its own due date.")) + "</div>";
  const days = res.days.map(function (d) {
    const items = res.placed.filter(function (p) { return p.date === d; });
    return '<div style="min-width:150px;flex:1"><div class="small muted">' + esc(d) + "</div>" +
      (items.length ? items.map(function (p) { return '<div style="margin-top:6px;padding:6px 8px;border:1px solid var(--line);border-radius:8px"><div class="small">' + esc(p.title || p.id) + '</div><div class="small muted">' + esc(planName(p.owner) + " · " + p.hours + L("س", "h")) + "</div></div>"; }).join("") : '<div class="small muted" style="margin-top:6px">—</div>') + "</div>";
  }).join("");
  const load = '<div class="table-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>' + esc(L("الشخص", "Person")) + "</th><th>" + esc(L("الساعات", "Hours")) + "</th><th>" + esc(L("السعة", "Capacity")) + "</th><th>" + esc(L("الاستخدام", "Used")) + "</th></tr></thead><tbody>" +
    res.load.map(function (l) { return "<tr><td>" + esc(l.name || l.owner) + "</td><td>" + esc(String(l.hours)) + "</td><td>" + esc(String(l.capacity)) + "</td><td>" + esc(l.used + "%") + "</td></tr>"; }).join("") + "</tbody></table></div>";
  const un = res.unscheduled.length ? '<div class="table-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>' + esc(L("المهمة", "Task")) + "</th><th>" + esc(L("السبب", "Reason")) + "</th><th>" + esc(L("الساعات", "Hours")) + "</th></tr></thead><tbody>" +
    res.unscheduled.map(function (u) { const why = { "no-owner": L("مالهاش مسؤول", "No owner"), "past-due": L("فات موعدها", "Past due"), "too-big": L("أكبر من يوم شغل — تتقسّم", "Bigger than a working day - split it"), "no-capacity": L("مفيش سعة قبل موعدها", "No capacity before its date") }[u.reason] || u.reason; return "<tr><td>" + esc(u.title || u.id) + '</td><td><span class="badge b-warn">' + esc(why) + "</span></td><td>" + esc(String(u.hours)) + "</td></tr>"; }).join("") + "</tbody></table></div>" : "";
  const warn = res.warnings.length ? '<div class="note warn" style="margin-top:12px">' + icon("alert", 15) + "<span>" + esc(res.warnings.map(function (w) { return (w.name || w.owner) + ": " + w.demand + L("س مطلوبة مقابل ", "h wanted against ") + w.capacity + L("س سعة", "h of capacity"); }).join(" · ")) + "</span></div>" : "";
  const sum = '<div class="small" style="margin-top:10px">' + esc(L("اتحط " + res.summary.placedCount + " مهمة من " + res.summary.tasks + " · " + res.summary.plannedHours + " ساعة من " + res.summary.capacityHours + " سعة (" + res.summary.fill + "%)", res.summary.placedCount + " of " + res.summary.tasks + " tasks placed · " + res.summary.plannedHours + "h of " + res.summary.capacityHours + "h capacity (" + res.summary.fill + "%)")) + "</div>";
  return controls + noOwnerNote + sum + '<div class="row" style="gap:10px;align-items:flex-start;margin-top:12px;flex-wrap:wrap">' + days + "</div>" + load + warn + un;
}
function planRiskCard() {
  const goals = planGoals();
  const ms = [];
  goals.forEach(function (g) { planMs(g).forEach(function (m) { ms.push(m); }); });
  if (!ms.length) return "";
  const cfg = planCfg();
  const rows = PLX.atRisk(ms, DB.data.tasks || [], { members: planOwners(), capacityPerDay: cfg.cap });
  if (!rows.length) return "";
  return '<div class="table-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>' + esc(L("المرحلة", "Milestone")) + "</th><th>" + esc(L("باقي", "Left")) + "</th><th>" + esc(L("الساعات المتبقية", "Hours left")) + "</th><th>" + esc(L("السعة قبل الموعد", "Room before the date")) + "</th><th></th></tr></thead><tbody>" +
    rows.map(function (r) { return "<tr><td>" + esc(r.title || r.id) + "</td><td>" + esc(r.daysLeft + L(" يوم", "d")) + "</td><td>" + esc(String(r.hours)) + "</td><td>" + esc(String(r.room)) + '</td><td><span class="badge ' + (r.risk ? "b-warn" : "b-ok") + '">' + esc(r.risk ? L("في خطر", "At risk") : L("في السكة", "On track")) + "</span></td></tr>"; }).join("") + "</tbody></table></div>";
}
function viewPlanner() {
  const head = '<div class="page-head"><div><h1>' + esc(L("المخطط", "The planner")) + '</h1><p class="sub">' + esc(L("أهداف ومراحل وأولوية وأسبوع على قدرة حقيقية — كله محسوب على الجهاز.", "Goals, milestones, priority and a week that fits real capacity - all computed on this device.")) + "</p></div></div>";
  return head +
    '<div class="card"><div class="card-title">' + esc(L("الأهداف والمراحل", "Goals and milestones")) + "</div>" + planGoalsCard() + "</div>" +
    '<div class="card" style="margin-top:12px"><div class="card-title">' + esc(L("الأسبوع", "The week")) + "</div>" + planWeekCard() + "</div>" +
    '<div class="card" style="margin-top:12px"><div class="card-title">' + esc(L("المراحل المعرّضة للتأخير", "Milestones at risk")) + "</div>" + (planRiskCard() || '<div class="small muted">' + esc(L("مفيش مراحل بمواعيد لسه محتاجة قياس.", "No dated milestones left to measure.")) + "</div>") + "</div>";
}

window.nxAct = (function (prev) {
  return function (act, el) {
    const A = String(act || "");
    if (A.indexOf("pl-") !== 0) return prev ? prev(act, el) : false;
    const val = (id) => ((document.getElementById(id) || {}).value || "").trim();
    if (A === "pl-goal-add") {
      if (!DB.allow("write")) return true;
      const title = val("plGoalTitle"), due = val("plGoalDue");
      if (!title) { toast(L("اكتب اسم الهدف", "Type the goal"), "err"); return true; }
      DB.data.goals = planGoals().concat([{ id: "goal_" + Date.now().toString(36), title: title, due: due, milestones: [], createdAt: new Date().toISOString() }]);
      DB.audit("goal.add", "goals", title, due);
      DB.flush(); renderPage(); toast(L("الهدف اتضاف", "The goal is added"), "ok"); return true;
    }
    if (A === "pl-goal-del") {
      if (!DB.allow("delete")) return true;
      const id = el.dataset.id;
      DB.data.goals = planGoals().filter(function (g) { return g.id !== id; });
      DB.audit("goal.remove", "goals", id, "");
      DB.flush(); renderPage(); return true;
    }
    if (A === "pl-ms-add") {
      if (!DB.allow("write")) return true;
      const gid = el.dataset.goal;
      const title = val("plMsTitle_" + gid), weight = Number(val("plMsWeight_" + gid)) || 0, due = val("plMsDue_" + gid);
      if (!title || weight <= 0) { toast(L("اكتب اسم المرحلة ووزن أكبر من صفر", "Type the milestone and a weight above zero"), "err"); return true; }
      DB.data.goals = planGoals().map(function (g) {
        if (g.id !== gid) return g;
        return Object.assign({}, g, { milestones: planMs(g).concat([{ id: "ms_" + Date.now().toString(36), title: title, weight: weight, due: due, done: false }]) });
      });
      DB.audit("goal.milestone.add", "goals", gid, title);
      DB.flush(); renderPage(); return true;
    }
    if (A === "pl-ms-done") {
      if (!DB.allow("write")) return true;
      const gid = el.dataset.goal, id = el.dataset.id;
      DB.data.goals = planGoals().map(function (g) { return g.id !== gid ? g : Object.assign({}, g, { milestones: planMs(g).map(function (m) { return m.id === id ? Object.assign({}, m, { done: !m.done }) : m; }) }); });
      DB.flush(); renderPage(); return true;
    }
    if (A === "pl-ms-del") {
      if (!DB.allow("delete")) return true;
      const gid = el.dataset.goal, id = el.dataset.id;
      DB.data.goals = planGoals().map(function (g) { return g.id !== gid ? g : Object.assign({}, g, { milestones: planMs(g).filter(function (m) { return m.id !== id; }) }); });
      DB.flush(); renderPage(); return true;
    }
    if (A === "pl-build") {
      const cap = Number(val("plCap")) || PLX.DEFAULT_CAP, days = Number(val("plDays")) || PLX.DEFAULT_DAYS;
      DB.data.planCfg = { cap: cap, days: days };
      UI.planWeek = PLX.week({ tasks: DB.data.tasks || [], members: planOwners(), capacityPerDay: cap, days: days, start: new Date().toISOString(), now: Date.now() });
      DB.flush(); renderPage(); return true;
    }
    return prev ? prev(act, el) : false;
  };
})(window.nxAct);
