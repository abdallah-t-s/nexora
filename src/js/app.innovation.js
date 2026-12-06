/* The module note travels with this bundle instead of the core dictionary. */
if (typeof I18N !== "undefined") {
  const IN_NOTE = {
    ar: "ابتكار حقيقي على الجهاز: أفكار بتتسجل، وتقييم بالوزن اللي إنت تحدده (الأثر والجهد والملاءمة والسرعة)، ومبادرات بتتحول لتجارب بفترة ومقياس، ونتيجة التجربة بتتقري في اتجاه المقياس بتاعها (رقم أقل أحسن ولا أعلى أحسن)، والفكرة المعتمدة بتتحول مشروع حقيقي في شاشة المشاريع بنفس السجل. اللي ناقص بيتقال قبل القرار: فكرة من غير مسؤول أو أثر متوقع، فكرة معتمدة من غير تقييم، تجربة من غير مقياس. الحد الحقيقي: بيانات السوق وبراءات الاختراع وأبحاث العملاء من برّه محتاجة سيرفر وحسابات — الأداة دي بتنظّم وتقيس أفكارك وتجاربك، ومش بتحل محل بحث السوق.",
    en: "Real innovation work on this device: ideas are recorded, scored on the weights you set (impact, effort, fit, speed), turned into initiatives with experiments that have a window and a metric, and each result is read in the metric's own direction (lower is better or higher is better). An approved idea becomes a real project in the projects screen, on the same record. What is missing is named before the decision: an idea with no owner or no expected impact, an approved idea with no score, an experiment with no metric. The real ceiling: market data, patents and customer research from outside need a server and accounts - this organises and measures your ideas and experiments, it does not replace market research."
  };
  Object.keys(IN_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.innovation"] = IN_NOTE[lang]; });
}
/* ==========================================================================
   NEXORA module 9.12 on screen. Every rule lives in ilx.js, which the node tests
   run too; this file only draws and dispatches.
   ========================================================================== */
function inData() {
  if (!DB.data) return { ideas: [], experiments: [] };
  if (!DB.data.innovation || typeof DB.data.innovation !== "object") DB.data.innovation = {};
  const d = DB.data.innovation;
  if (!Array.isArray(d.ideas)) d.ideas = [];
  if (!Array.isArray(d.experiments)) d.experiments = [];
  return d;
}
function inTab() { if (!UI.inTab) UI.inTab = "ideas"; return UI.inTab; }
function inTabBtn(id, label) {
  return '<button class="btn ' + (inTab() === id ? "btn-primary" : "btn-ghost") + ' btn-sm" data-act="in-tab" data-tab="' + id + '">' + esc(label) + "</button>";
}
function inStageLabel(st) {
  return {
    captured: L("مسجلة", "Captured"), approved: L("معتمدة", "Approved"), experiment: L("في تجربة", "In an experiment"),
    converted: L("بقت مشروع", "Became a project"), rejected: L("مرفوضة", "Rejected")
  }[st] || st;
}
function inStageBadge(st) {
  const cls = st === "converted" ? "b-ok" : st === "rejected" ? "b-muted" : st === "approved" ? "b-ok" : "b-muted";
  return '<span class="badge ' + cls + '">' + esc(inStageLabel(st)) + "</span>";
}
function inStats() {
  const d = inData();
  const p = ILX.pipeline(d.ideas, d.experiments, ILX.CRITERIA);
  const cell = function (label, value, cls) {
    return '<div class="stat"><div class="stat-label">' + esc(label) + '</div><div class="stat-value ' + (cls || "") + '">' + esc(value === null || value === undefined ? "—" : String(value)) + "</div></div>";
  };
  return '<div class="row" style="gap:10px;flex-wrap:wrap">' +
    cell(L("أفكار", "Ideas"), p.total) + cell(L("معتمدة", "Approved"), p.counts.approved) +
    cell(L("في تجربة", "In an experiment"), p.counts.experiment) + cell(L("بقت مشاريع", "Became projects"), p.counts.converted) +
    cell(L("متوسط التقييم", "Average score"), p.avgScore === null ? null : p.avgScore) +
    cell(L("تجارب نجحت", "Experiments that worked"), p.successRate === null ? null : p.successRate + "%") + "</div>";
}
function inAttention() {
  const d = inData();
  const rows = ILX.attention(d.ideas, d.experiments, Date.now());
  const gaps = ILX.gaps(d.ideas, d.experiments);
  const label = function (k) {
    return {
      "experiment-overdue": L("تجربة عدّى ميعادها من غير نتيجة", "An experiment past its end with no result"),
      "idea-waiting": L("فكرة مستنية قرار من أكتر من شهر", "An idea waiting for a decision for over a month"),
      "idea-no-experiment": L("مبادرة في تجربة من غير تجربة مسجلة", "An initiative in an experiment with no experiment recorded")
    }[k] || k;
  };
  const gapLabel = {
    "idea-owner": L("فكرة من غير مسؤول", "An idea with no owner"),
    "idea-impact": L("فكرة من غير أثر متوقع", "An idea with no expected impact"),
    "approved-unscored": L("فكرة معتمدة من غير تقييم", "An approved idea with no score"),
    "experiment-metric": L("تجربة من غير مقياس", "An experiment with no metric"),
    "experiment-numbers": L("تجربة مقفولة من غير أرقام", "A decided experiment with no numbers")
  };
  if (!rows.length && !gaps.length) return '<div class="small muted" style="margin-top:10px">' + esc(L("مفيش حاجة محتاجة قرار دلوقتي.", "Nothing needs a decision right now.")) + "</div>";
  const list = rows.length ? '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(L("الحاجة", "Item")) + "</th><th>" + esc(L("نوعها", "Kind")) + "</th><th>" + esc(L("باقي", "Left")) + "</th></tr></thead><tbody>" +
    rows.map(function (r) {
      return "<tr><td>" + esc(r.title || r.id) + '</td><td><span class="badge b-warn">' + esc(label(r.kind)) + '</span></td><td class="small">' + esc(r.daysLeft === null ? "-" : r.daysLeft + L(" يوم", "d")) + "</td></tr>";
    }).join("") + "</tbody></table></div>" : "";
  const gapList = gaps.length ? '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px">' + gaps.slice(0, 8).map(function (g) {
    return '<span class="badge b-muted">' + esc(gapLabel[g.kind] || g.kind) + ": " + esc(g.title || g.id) + "</span>";
  }).join("") + "</div>" : "";
  return list + gapList;
}
function inIdeasTab() {
  const d = inData();
  const ranked = ILX.rank(d.ideas, ILX.CRITERIA);
  const table = ranked.length ? '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(L("الفكرة", "Idea")) + "</th><th>" + esc(L("المسؤول", "Owner")) + "</th><th>" + esc(L("التقييم", "Score")) + "</th><th>" + esc(L("المرحلة", "Stage")) + "</th><th></th></tr></thead><tbody>" +
    ranked.map(function (r) {
      const raw = d.ideas.filter(function (i) { return i.id === r.id; })[0] || {};
      const critLabel = function (k) {
        return { impact: L("الأثر", "impact"), effort: L("الجهد", "effort"), fit: L("الملاءمة", "fit"), speed: L("السرعة", "speed") }[k] || k;
      };
      const scoreCell = r.score === null ? '<span class="badge b-warn">' + esc(L("غير مقيّم", "Unscored")) + " · " + esc(r.missing.map(critLabel).join(" · ")) + "</span>" : '<b>' + esc(String(r.score)) + "</b>";
      const acts = '<div class="row" style="gap:6px;flex-wrap:wrap">' +
        (r.stage === "captured" ? '<button class="btn btn-sm btn-ghost" data-act="in-stage" data-stage="approved" data-id="' + esc(r.id) + '">' + esc(L("اعتمد", "Approve")) + "</button>" : "") +
        (r.stage === "approved" ? '<button class="btn btn-sm btn-ghost" data-act="in-stage" data-stage="experiment" data-id="' + esc(r.id) + '">' + esc(L("حوّلها لتجربة", "Start an experiment")) + "</button>" : "") +
        (r.stage === "approved" && r.score !== null ? '<button class="btn btn-sm btn-primary" data-act="in-convert" data-id="' + esc(r.id) + '">' + esc(L("حوّلها لمشروع", "Make a project")) + "</button>" : "") +
        (r.stage !== "rejected" && r.stage !== "converted" ? '<button class="btn btn-sm btn-ghost" data-act="in-stage" data-stage="rejected" data-id="' + esc(r.id) + '">' + esc(L("ارفض", "Reject")) + "</button>" : "") +
        '<button class="btn btn-sm btn-ghost" data-act="in-del" data-id="' + esc(r.id) + '">' + esc(L("امسح", "Delete")) + "</button></div>";
      return "<tr><td>" + esc(r.title) + '<div class="small muted">' + esc(raw.expected || "") + '</div></td><td class="small">' + esc(r.owner || "-") + "</td><td>" + scoreCell + "</td><td>" + inStageBadge(r.stage) + "</td><td>" + acts + "</td></tr>";
    }).join("") + "</tbody></table></div>" : '<div class="small muted" style="margin-top:10px">' + esc(L("مفيش أفكار مسجلة. سجّل فكرة وقيّمها بأثرها وجهدها.", "No ideas yet. Record one and score it on impact and effort.")) + "</div>";
  const rate = function (id, label) {
    const opts = [1, 2, 3, 4, 5].map(function (n) { return '<option value="' + n + '"' + (n === 3 ? " selected" : "") + ">" + n + "</option>"; }).join("");
    return '<div class="field" style="width:110px"><label for="' + id + '">' + esc(label) + '</label><select class="input" id="' + id + '">' + opts + "</select></div>";
  };
  const add = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:12px">' +
    '<div class="field" style="min-width:190px"><label for="inTitle">' + esc(L("الفكرة", "Idea")) + '</label><input class="input" id="inTitle"></div>' +
    '<div class="field" style="min-width:180px"><label for="inExpected">' + esc(L("الأثر المتوقع", "Expected impact")) + '</label><input class="input" id="inExpected"></div>' +
    '<div class="field" style="width:140px"><label for="inOwner">' + esc(L("المسؤول", "Owner")) + '</label><input class="input" id="inOwner"></div>' +
    rate("inImpact", L("الأثر 1-5", "Impact 1-5")) + rate("inEffort", L("الجهد 1-5", "Effort 1-5")) +
    rate("inFit", L("الملاءمة 1-5", "Fit 1-5")) + rate("inSpeed", L("السرعة 1-5", "Speed 1-5")) +
    '<button class="btn btn-primary" data-act="in-add">' + esc(L("سجّل الفكرة", "Record the idea")) + "</button></div>" +
    '<div class="small muted" style="margin-top:6px">' + esc(L("الجهد الأعلى بيقلل التقييم — الفكرة اللي محتاجة مجهود كبير أقل جاذبية من اللي بتوصل بنفس الأثر بمجهود أقل.", "A higher effort lowers the score - an idea that needs a big effort is less attractive than one that reaches the same impact with less.")) + "</div>";
  return table + add;
}
function inExperimentsTab() {
  const d = inData();
  const now = Date.now();
  /* a converted idea already became a project: it is not something to run an
     experiment on again, and the picker must not offer it */
  const ideas = d.ideas.filter(function (i) { const st = ILX.stage(i); return st !== "rejected" && st !== "converted"; });
  const rows = d.experiments.length ? d.experiments.map(function (e) {
    const st = ILX.experimentState(e, now);
    const v = ILX.verdict(e);
    const vBadge = v.verdict === "worked" ? '<span class="badge b-ok">' + esc(L("نجحت", "Worked")) + "</span>" : v.verdict === "failed" ? '<span class="badge b-warn">' + esc(L("فشلت", "Did not work")) + "</span>" : v.verdict === "flat" ? '<span class="badge b-muted">' + esc(L("مفيش فرق", "No change")) + "</span>" : '<span class="badge b-muted">' + esc(L("من غير نتيجة", "No result")) + "</span>";
    const stateBadge = st.state === "overdue" ? '<span class="badge b-warn">' + esc(L("عدّى ميعادها", "Past its end")) + "</span>" : st.state === "running" ? '<span class="badge b-muted">' + esc(L("شغالة", "Running")) + "</span>" : '<span class="badge b-ok">' + esc(L("مقفولة", "Decided")) + "</span>";
    return '<tr><td>' + esc(e.title || "") + '<div class="small muted">' + esc(e.metric || L("من غير مقياس", "no metric")) + '</div></td><td class="small">' + esc(e.end || "-") + "</td><td>" + stateBadge + "</td>" +
      '<td class="row" style="gap:4px"><input class="input" style="width:74px" type="number" id="inBef_' + esc(e.id) + '" value="' + esc(e.before === undefined ? "" : String(e.before)) + '" placeholder="' + esc(L("قبل", "before")) + '"><input class="input" style="width:74px" type="number" id="inAft_' + esc(e.id) + '" value="' + esc(e.after === undefined ? "" : String(e.after)) + '" placeholder="' + esc(L("بعد", "after")) + '"></td>' +
      '<td>' + vBadge + '<div class="small muted">' + esc(v.pct === null ? "" : (v.pct > 0 ? "+" : "") + v.pct + "%") + "</div></td>" +
      '<td class="row" style="gap:6px"><button class="btn btn-sm btn-ghost" data-act="in-ex-save" data-id="' + esc(e.id) + '">' + esc(L("سجّل النتيجة", "Save the numbers")) + '</button><button class="btn btn-sm btn-ghost" data-act="in-ex-del" data-id="' + esc(e.id) + '">' + esc(L("امسح", "Delete")) + "</button></td></tr>";
  }).join("") : "";
  const table = d.experiments.length ? '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(L("التجربة", "Experiment")) + "</th><th>" + esc(L("لحد", "Until")) + "</th><th>" + esc(L("الوضع", "State")) + "</th><th>" + esc(L("قبل / بعد", "Before / after")) + "</th><th>" + esc(L("النتيجة", "Result")) + "</th><th></th></tr></thead><tbody>" + rows + "</tbody></table></div>" : '<div class="small muted" style="margin-top:10px">' + esc(L("مفيش تجارب مسجلة.", "No experiments recorded.")) + "</div>";
  const opts = ideas.length ? ideas.map(function (i) { return '<option value="' + esc(i.id) + '">' + esc(i.title || i.id) + "</option>"; }).join("") : "";
  const add = ideas.length ? '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:12px">' +
    '<div class="field" style="min-width:160px"><label for="inExIdea">' + esc(L("المبادرة", "Initiative")) + '</label><select class="input" id="inExIdea">' + opts + "</select></div>" +
    '<div class="field" style="min-width:170px"><label for="inExTitle">' + esc(L("التجربة", "Experiment")) + '</label><input class="input" id="inExTitle"></div>' +
    '<div class="field" style="min-width:150px"><label for="inExMetric">' + esc(L("المقياس", "Metric")) + '</label><input class="input" id="inExMetric"></div>' +
    '<div class="field" style="width:150px"><label for="inExEnd">' + esc(L("لحد تاريخ", "Until")) + '</label><input class="input" id="inExEnd" type="date"></div>' +
    '<label class="small" style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" id="inExLower"> ' + esc(L("الرقم الأقل أحسن", "Lower is better")) + "</label>" +
    '<button class="btn btn-primary" data-act="in-ex-add">' + esc(L("ضيف تجربة", "Add the experiment")) + "</button></div>" +
    '<div class="small muted" style="margin-top:6px">' + esc(L("النتيجة بتتقري في اتجاه المقياس: لو الرقم الأقل أحسن، النزول نجاح.", "The result is read in the metric's own direction: when lower is better, going down is a success.")) + "</div>"
    : '<div class="small muted" style="margin-top:10px">' + esc(L("اعتمد فكرة الأول علشان تبدأ تجربة عليها.", "Approve an idea first so there is something to test.")) + "</div>";
  return table + add;
}
function viewInnovation() {
  const head = '<div class="page-head"><div><h1>' + esc(L("إدارة الابتكار", "Innovation management")) + '</h1><p class="sub">' + esc(L("أفكار بتتقييم بوزنك، ومبادرات بتتحول لتجارب بمقياس، والنتيجة بتتقري في اتجاهها.", "Ideas scored on your weights, initiatives that become experiments with a metric, and each result read in its own direction.")) + "</p></div></div>";
  const tabs = '<div class="row" style="gap:6px;flex-wrap:wrap">' + inTabBtn("ideas", L("الأفكار والتقييم", "Ideas and scoring")) + inTabBtn("experiments", L("التجارب والنتائج", "Experiments and results")) + "</div>";
  return head + inStats() + '<div style="margin-top:12px">' + inAttention() + "</div>" + tabs +
    '<div class="card" style="margin-top:12px">' + (inTab() === "experiments" ? inExperimentsTab() : inIdeasTab()) + "</div>";
}

/* ------------------------------- the actions ------------------------------ */
window.nxAct = (function (prev) {
  return function (act, el) {
    const A = String(act || "");
    if (A.indexOf("in-") !== 0) return prev ? prev(act, el) : false;
    const d = inData();
    const val = function (id) { return ((document.getElementById(id) || {}).value || "").trim(); };
    const numOf = function (id) { const n = Number(val(id)); return isFinite(n) ? n : null; };
    const idOf = function () { return el.dataset.id; };
    if (A === "in-tab") { UI.inTab = el.dataset.tab || "ideas"; renderPage(); return true; }
    if (A === "in-add") {
      if (!DB.allow("write")) return true;
      const title = val("inTitle");
      if (!title) { toast(L("اكتب الفكرة", "Type the idea"), "err"); return true; }
      const rec = {
        id: uid("idea"), title: title, expected: val("inExpected"), owner: val("inOwner"),
        impact: numOf("inImpact"), effort: numOf("inEffort"), fit: numOf("inFit"), speed: numOf("inSpeed"),
        stage: "captured", createdAt: new Date().toISOString()
      };
      d.ideas = d.ideas.concat([rec]);
      DB.audit("innovation.idea", "innovation", rec.id, title);
      DB.flush(); renderPage(); toast(L("الفكرة اتسجلت", "The idea is recorded"), "ok"); return true;
    }
    if (A === "in-stage") {
      if (!DB.allow("write")) return true;
      const stage = el.dataset.stage || "captured";
      d.ideas = d.ideas.map(function (i) { return i.id === idOf() ? Object.assign({}, i, { stage: stage }) : i; });
      DB.audit("innovation.stage", "innovation", idOf(), stage);
      DB.flush(); renderPage(); return true;
    }
    if (A === "in-del") {
      if (!DB.allow("delete")) return true;
      d.ideas = d.ideas.filter(function (i) { return i.id !== idOf(); });
      d.experiments = d.experiments.filter(function (e) { return String(e.ideaId) !== idOf(); });
      DB.flush(); renderPage(); return true;
    }
    if (A === "in-convert") {
      if (!DB.allow("write")) return true;
      const idea = d.ideas.filter(function (i) { return i.id === idOf(); })[0];
      if (!idea) return true;
      const p = ILX.toProject(idea, ILX.CRITERIA);
      if (!Array.isArray(DB.data.projects)) DB.data.projects = [];
      const rec = {
        id: uid("prj"), name: p.title, manager: p.owner,
        start: new Date().toISOString().slice(0, 10), status: "planning",
        ideaId: p.sourceIdeaId, ideaScore: p.score
      };
      DB.data.projects = DB.data.projects.concat([rec]);
      d.ideas = d.ideas.map(function (i) { return i.id === idOf() ? Object.assign({}, i, { stage: "converted", projectId: rec.id }) : i; });
      DB.audit("innovation.toProject", "innovation", idOf(), p.title);
      DB.flush(); renderPage(); toast(L("الفكرة بقت مشروع في شاشة المشاريع", "The idea is now a project in the projects screen"), "ok"); return true;
    }
    if (A === "in-ex-add") {
      if (!DB.allow("write")) return true;
      const title = val("inExTitle");
      const ideaId = val("inExIdea");
      if (!title || !ideaId) { toast(L("اكتب اسم التجربة واختار المبادرة", "Type the experiment and pick the initiative"), "err"); return true; }
      const rec = {
        id: uid("ix"), ideaId: ideaId, title: title, metric: val("inExMetric"),
        end: val("inExEnd"), lowerIsBetter: !!(document.getElementById("inExLower") || {}).checked,
        startedAt: new Date().toISOString()
      };
      d.experiments = d.experiments.concat([rec]);
      /* starting an experiment moves an idea forward, never back: an approved or
         captured idea becomes one in an experiment, a converted one stays a project */
      d.ideas = d.ideas.map(function (i) {
        if (i.id !== ideaId) return i;
        const st = ILX.stage(i);
        return (st === "converted" || st === "rejected") ? i : Object.assign({}, i, { stage: "experiment" });
      });
      DB.audit("innovation.experiment", "innovation", rec.id, title);
      DB.flush(); renderPage(); toast(L("التجربة اتسجلت", "The experiment is recorded"), "ok"); return true;
    }
    if (A === "in-ex-save") {
      if (!DB.allow("write")) return true;
      const before = numOf("inBef_" + idOf()), after = numOf("inAft_" + idOf());
      d.experiments = d.experiments.map(function (e) {
        if (e.id !== idOf()) return e;
        const next = Object.assign({}, e);
        if (before !== null) next.before = before;
        if (after !== null) next.after = after;
        return next;
      });
      const v = ILX.verdict(d.experiments.filter(function (e) { return e.id === idOf(); })[0]);
      d.experiments = d.experiments.map(function (e) { return e.id === idOf() ? Object.assign({}, e, { verdict: v.verdict }) : e; });
      DB.audit("innovation.result", "innovation", idOf(), v.verdict);
      DB.flush(); renderPage(); return true;
    }
    if (A === "in-ex-del") {
      if (!DB.allow("delete")) return true;
      d.experiments = d.experiments.filter(function (e) { return e.id !== idOf(); });
      DB.flush(); renderPage(); return true;
    }
    return prev ? prev(act, el) : false;
  };
})(window.nxAct);
