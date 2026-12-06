/* ---- oax.js ---- */
const OAX = (function () {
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

/* ---- app.opsagent.js ---- */
if (typeof I18N !== "undefined") {
  const OA_NOTE = {
    ar: "وكيل عمليات على الجهاز: بيقرا إجراءاتك وأوقاتها المعيارية والتشغيلات اللي حصلت فعلاً، والمهام والمشروعات، ويطلّع مؤشرات (الوحدات، الوقت للوحدة، نسبة العيوب، الالتزام بالمواعيد)، ويكشف التأخير والاختناق (المرحلة اللي شايلة أكبر نسبة من الوقت مقابل وقتها المعياري)، والمشاكل المتكررة (نسبة عيوب بتزيد مع الوقت)، والهدر بالدقايق (إعادة العمل والوقت الزايد عن المعيار)، ويقترح إعادة توزيع الحمل بين الناس. كل نتيجة معاها الرقم اللي طلّعها وتقدر تحوّلها مهمة بضغطة. الحد الحقيقي: مفيش مراقبة في الخلفية — الفحص بيتم وقت ما تفتح الشاشة، والمراقبة المستمرة والتنبيهات لوحدها محتاجين سيرفر.",
    en: "An operations agent on this device: it reads your procedures with their standard times, the runs that actually happened, the tasks and the projects, and produces indicators (units, time per unit, defect rate, on-time rate), then finds delays, the bottleneck (the stage carrying the largest share of the time against its standard), recurring problems (a defect rate rising over time), waste in minutes (rework and time over standard), and suggests rebalancing the load between people. Every finding carries the figure that produced it and can become a task in one click. The real ceiling: there is no background monitoring - the check runs when you open the screen, and continuous monitoring with alerts on its own needs a server."
  };
  Object.keys(OA_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.opsagent"] = OA_NOTE[lang]; });
}

const OA_T = {
  oaTitle: ["وكيل العمليات", "Operations agent"],
  oaSub: ["يقيس التشغيل الفعلي مقابل المعيار، ويكشف التأخير والاختناق والهدر، ويقترح إجراء.", "Measures what actually ran against the standard, finds delay, bottlenecks and waste, and proposes an action."],
  oaUnits: ["وحدات", "Units"],
  oaPerUnit: ["دقيقة/وحدة", "min / unit"],
  oaDefects: ["نسبة العيوب", "Defect rate"],
  oaOnTime: ["الالتزام بالمواعيد", "On time"],
  oaLate: ["متأخر", "Late"],
  oaLateFoot: ["{n} متأخر", "{n} late"],
  oaFindTitle: ["النتائج", "Findings"],
  oaNoFind: ["مفيش حاجة محتاجة تدخل دلوقتي: مفيش تأخير، ولا اختناق فوق ٤٠٪، ولا عيوب متزايدة.", "Nothing needs attention right now: no delay, no bottleneck above 40%, and no rising defect rate."],
  oaF_late_tasks: ["مهمة متأخرة — أقدمها متأخر {days} يوم عند {who}", "late tasks - the oldest is {days} days late with {who}"],
  oaF_late_projects: ["مشروع متأخر — أقدمها متأخر {days} يوم", "late projects - the oldest is {days} days late"],
  oaF_bottleneck: ["اختناق: مرحلة «{stage}» في «{proc}» شايلة {figure}% من الوقت", "Bottleneck: \"{stage}\" in \"{proc}\" carries {figure}% of the time"],
  oaF_recurring_defects: ["عيوب متكررة في «{proc}»: {figure}% من الوحدات", "Recurring defects in \"{proc}\": {figure}% of units"],
  oaF_over_standard: ["وقت زايد عن المعيار: {figure} دقيقة (منها {rework} دقيقة إعادة عمل)", "Time over standard: {figure} minutes ({rework} of them rework)"],
  oaF_unbalanced_load: ["الحمل غير متوازن: {from} أعلى من {to} بـ {figure} — انقل {count} مهمة", "Load is unbalanced: {from} is {figure} above {to} - move {count} tasks"],
  oaF_on_time_low: ["الالتزام بالمواعيد {figure}% فقط", "On-time rate is only {figure}%"],
  oaMakeTask: ["حوّلها مهمة", "Make it a task"],
  oaTaskMade: ["اتعملت مهمة", "Task created"],
  oaBnTitle: ["الاختناق", "Bottlenecks"],
  oaBnProc: ["الإجراء", "Procedure"],
  oaBnStage: ["المرحلة", "Stage"],
  oaBnShare: ["النسبة", "Share"],
  oaBnActual: ["فعلي/وحدة", "Actual / unit"],
  oaBnTarget: ["المعياري", "Standard"],
  oaBnOver: ["الفرق", "Gap"],
  oaBnNone: ["مفيش إجراءات بتتشاف عليها تشغيلات كفاية.", "No procedure has enough runs to judge."],
  oaLoadTitle: ["توزيع الحمل", "Workload"],
  oaLoadWho: ["المسؤول", "Owner"],
  oaLoadOpen: ["مفتوح", "Open"],
  oaLoadLate: ["متأخر", "Late"],
  oaLoadUrgent: ["عاجل", "Urgent"],
  oaLoadWeight: ["الوزن", "Weight"],
  oaRebal: ["اقتراح إعادة توزيع", "Rebalance suggestion"],
  oaRebalNone: ["الحمل متوازن.", "The load is balanced."],
  oaRebalLine: ["انقل {count} مهمة من {from} إلى {to}", "Move {count} tasks from {from} to {to}"],
  oaRefused: ["الدور الحالي مش مسموحله بالكتابة.", "The current role is not allowed to write."],
  oaCeiling: ["الحساب كله على الجهاز من سجلاتك، والفحص بيتم وقت فتح الشاشة. اللي بيحتاج سيرفر: مراقبة مستمرة وتنبيهات بتوصل لوحدها.", "Every figure is computed on this device from your records, and the check runs when you open the screen. What needs a server: continuous monitoring with alerts that arrive on their own."],
  oaLoading: ["بيحمّل محرك التشغيل…", "Loading the operations engine…"]
};
function oaL(k, vars) {
  const v = OA_T[k];
  let s = v ? (APP.lang === "ar" ? v[0] : v[1]) : k;
  if (vars) Object.keys(vars).forEach(function (x) { s = s.split("{" + x + "}").join(String(vars[x])); });
  return s;
}
function oaData() {
  const d = DB.data || {};
  return { procs: Array.isArray(d.procedures) ? d.procedures : [], runs: Array.isArray(d.opsRuns) ? d.opsRuns : [], tasks: Array.isArray(d.tasks) ? d.tasks : [], projects: Array.isArray(d.projects) ? d.projects : [] };
}
function oaToday() { return new Date().toISOString().slice(0, 10); }
function oaNum(n) { return (Math.round(Number(n || 0) * 10) / 10).toLocaleString("en-US"); }

function oaKpis(k) {
  return '<div class="kpis">' +
    kpi(oaL("oaUnits"), oaNum(k.units)) +
    kpi(oaL("oaPerUnit"), oaNum(k.perUnit)) +
    kpi(oaL("oaDefects"), oaNum(k.defectRate) + "%") +
    kpi(oaL("oaOnTime"), k.onTimeRate == null ? "—" : oaNum(k.onTimeRate) + "%", oaL("oaLateFoot", { n: oaNum(k.lateTasks + k.lateProjects) })) +
    "</div>";
}

function oaFindings(list) {
  if (!list.length) return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(oaL("oaFindTitle")) + '</div><div class="small muted" style="margin-top:6px">' + esc(oaL("oaNoFind")) + "</div></section>";
  const rows = list.map(function (f) {
    const params = Object.assign({}, f.params, { figure: oaNum(f.figure) });
    ["who", "proc", "stage", "from", "to"].forEach(function (k) {
      if (typeof params[k] === "string") params[k] = "\u2068" + params[k] + "\u2069";
    });
    const badgeCls = f.severity >= 3 ? "b-red" : f.severity === 2 ? "b-amber" : "b-muted";
    return '<div class="row-between" style="gap:10px;margin-top:10px;align-items:flex-start;flex-wrap:wrap">' +
      '<div style="flex:1;min-width:220px"><span class="badge ' + badgeCls + '">' + esc(String(f.figure)) + "</span> " +
      '<span style="margin-inline-start:6px">' + esc(oaL("oaF_" + f.code, params)) + "</span></div>" +
      '<button class="btn btn-ghost btn-sm" data-act="oa-task" data-code="' + esc(f.code) + '" data-fig="' + esc(String(f.figure)) + '" data-params="' + esc(JSON.stringify(f.params || {})) + '">' + esc(oaL("oaMakeTask")) + "</button></div>";
  }).join("");
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(oaL("oaFindTitle")) + "</div>" + rows + "</section>";
}

function oaBnTable(bn) {
  if (!bn.length) return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(oaL("oaBnTitle")) + '</div><div class="small muted" style="margin-top:6px">' + esc(oaL("oaBnNone")) + "</div></section>";
  const rows = bn.slice(0, 6).map(function (b) {
    return "<tr><td>" + esc(b.name) + "</td><td>" + esc(b.stage) + "</td><td><bdi>" + b.share + "%</bdi></td><td><bdi>" + oaNum(b.minutes) + "</bdi></td><td><bdi>" + oaNum(b.target) + "</bdi></td><td>" + (b.over == null ? "—" : "<bdi>" + oaNum(b.over) + "</bdi>") + "</td></tr>";
  }).join("");
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(oaL("oaBnTitle")) + '</div><div class="table-wrap" style="margin-top:10px"><table class="table"><thead><tr>' +
    [["oaBnProc"], ["oaBnStage"], ["oaBnShare"], ["oaBnActual"], ["oaBnTarget"], ["oaBnOver"]].map(function (k) { return "<th>" + esc(oaL(k[0])) + "</th>"; }).join("") +
    "</tr></thead><tbody>" + rows + "</tbody></table></div></section>";
}

function oaLoadCard(rows, moves) {
  const body = rows.length
    ? '<div class="table-wrap" style="margin-top:10px"><table class="table"><thead><tr>' +
      [["oaLoadWho"], ["oaLoadOpen"], ["oaLoadLate"], ["oaLoadUrgent"], ["oaLoadWeight"]].map(function (k) { return "<th>" + esc(oaL(k[0])) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) { return "<tr><td>" + esc(r.who) + "</td><td><bdi>" + r.open + "</bdi></td><td><bdi>" + r.overdue + "</bdi></td><td><bdi>" + r.urgent + "</bdi></td><td><bdi>" + r.weight + "</bdi></td></tr>"; }).join("") +
      "</tbody></table></div>"
    : '<div class="small muted" style="margin-top:6px">' + esc(oaL("oaRebalNone")) + "</div>";
  const mv = moves.length
    ? '<div class="note" style="margin-top:10px">' + icon("info", 15) + "<span>" + esc(oaL("oaRebalLine", { count: moves[0].count, from: moves[0].from, to: moves[0].to })) + "</span></div>"
    : '<div class="small muted" style="margin-top:10px">' + esc(oaL("oaRebalNone")) + "</div>";
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(oaL("oaLoadTitle")) + "</div>" + body +
    '<div class="card-sub" style="margin-top:12px">' + esc(oaL("oaRebal")) + "</div>" + mv + "</section>";
}

function viewOpsAgent() {
  const head = '<div class="page-head"><div><h1>' + esc(oaL("oaTitle")) + '</h1><p class="sub">' + esc(oaL("oaSub")) + "</p></div>" +
    '<div class="page-actions">' + badge(L("من سجلاتك", "From your records"), "b-cyan") + "</div></div>";
  const ceiling = '<div class="note warn" style="margin-top:14px">' + icon("info", 16) + "<span>" + esc(oaL("oaCeiling")) + "</span></div>";
  if (typeof OPSX === "undefined") {
    if (typeof loadBundle === "function") loadBundle("operations", function () { renderPage(); });
    return head + '<div class="modnote modnote-server">' + icon("info", 14) + "<b>" + esc(oaL("oaLoading")) + "</b></div>";
  }
  const d = oaData();
  const today = oaToday();
  const k = OAX.kpis({ procs: d.procs, runs: d.runs, tasks: d.tasks, projects: d.projects, today: today });
  const findings = OAX.findings({ procs: d.procs, runs: d.runs, tasks: d.tasks, projects: d.projects, today: today });
  const bn = OAX.bottlenecks(d.procs, d.runs);
  const load = OAX.load(d.tasks, today);
  const moves = OAX.rebalance(load);
  return head + oaKpis(k) + oaFindings(findings) + oaBnTable(bn) + oaLoadCard(load, moves) + ceiling;
}

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  if (String(el.dataset.act) !== "oa-task") return;
  e.preventDefault();
  let params = {};
  try { params = JSON.parse(el.dataset.params || "{}"); } catch (err) { params = {}; }
  const text = oaL("oaF_" + el.dataset.code, Object.assign({}, params, { figure: oaNum(el.dataset.fig) }));
  const rec = Store.add("tasks", {
    id: uid("tsk"), title: text, due: oaToday(), status: "todo", priority: Number(el.dataset.fig) > 0 ? "high" : "medium",
    desc: oaL("oaTitle") + " (5.5)"
  });
  if (!rec) { toast(oaL("oaRefused"), "err"); return; }
  toast(oaL("oaTaskMade"), "ok");
  renderPage();
});
