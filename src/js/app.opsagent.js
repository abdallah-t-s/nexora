/* ==========================================================================
   Module 5.5 on screen — the operations agent.
   The judgement lives in oax.js, which the node tests run too; the numbers it
   needs come from the operations engine (opsx.js), so this screen waits for
   that bundle before drawing.
   ========================================================================== */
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
  /* the same KPI strip the dashboard uses, so the figures sit where the eye expects them */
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
    /* a name dropped into a sentence must not drag the surrounding words with it:
       isolate every interpolated name so the English line keeps its order */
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
  /* the operations engine lives in its own bundle; wait for it rather than
     shipping a second copy of the maths inside this one */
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
