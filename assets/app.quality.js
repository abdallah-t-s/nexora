/* ---- qlx.js ---- */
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

  function firstPass(runs) {
    const done = (Array.isArray(runs) ? runs : []).map(function (r) { return score(r && r.items); }).filter(function (s) { return s.complete && s.judged > 0; });
    if (!done.length) return null;
    const sum = done.reduce(function (a, s) { return a + s.pct; }, 0);
    return Math.round(sum / done.length);
  }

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

/* ---- app.quality.js ---- */
if (typeof I18N !== "undefined") {
  const QL_NOTE = {
    ar: "جودة حقيقية على الجهاز: معايير بمسؤول وهدف، قوائم فحص بتتسجل تشغيلاتها ونتيجتها، حالات عدم مطابقة بسببها وميعادها، إجراءات تصحيحية ووقائية بمواعيد، ومؤشرات محسوبة من السجلات نفسها (نسبة النجاح من أول مرة، المتأخر، نسبة الإغلاق في الميعاد)، وتحليل أسباب العيوب بترتيب باريتو. اللي ناقص في السجل بيتقال قبل ما يوجع: معيار من غير مسؤول، عيب من غير سبب، إجراء من غير ميعاد. الحد الحقيقي: مراجعات الموردين والمختبرات الخارجية وشهادات ISO وجهات الاعتماد محتاجة حسابات وسيرفر — الأداة دي بتنظّم وبتقيس اللي إنت سجلته، ومش بديل عن جهة اعتماد.",
    en: "Real quality work on this device: criteria with an owner and a target, checklists whose runs and results are recorded, nonconformities with a cause and a date, corrective and preventive actions with due dates, indicators counted from those records (first pass yield, what is late, how many closed on time), and defect causes ranked as a Pareto. What is missing from the record is named before it hurts: a criterion with no owner, a defect with no cause, an action with no date. The real ceiling: supplier audits, external labs, ISO certification and accreditation bodies need accounts and a server - this organises and measures what you recorded, it is not a substitute for a certification body."
  };
  Object.keys(QL_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.quality"] = QL_NOTE[lang]; });
}
function qlData() {
  if (!DB.data) return { criteria: [], checklists: [], runs: [], ncs: [], actions: [] };
  if (!DB.data.quality || typeof DB.data.quality !== "object") DB.data.quality = {};
  const q = DB.data.quality;
  ["criteria", "checklists", "runs", "ncs", "actions"].forEach(function (k) { if (!Array.isArray(q[k])) q[k] = []; });
  return q;
}
function qlTab() { if (!UI.qlTab) UI.qlTab = "checklists"; return UI.qlTab; }
function qlTabBtn(id, label) {
  return '<button class="btn ' + (qlTab() === id ? "btn-primary" : "btn-ghost") + ' btn-sm" data-act="ql-tab" data-tab="' + id + '">' + esc(label) + "</button>";
}
function qlSevBadge(sev) {
  const map = { critical: ["b-warn", L("حرج", "Critical")], high: ["b-warn", L("عالي", "High")], medium: ["b-muted", L("متوسط", "Medium")], low: ["b-muted", L("منخفض", "Low")] };
  const v = map[String(sev || "medium").toLowerCase()] || map.medium;
  return '<span class="badge ' + v[0] + '">' + esc(v[1]) + "</span>";
}
function qlNcBadge(st) {
  if (st.state === "closed") return '<span class="badge b-ok">' + esc(L("مقفول", "Closed")) + "</span>";
  if (st.late) return '<span class="badge b-warn">' + esc(L("متأخر", "Late")) + "</span>";
  if (st.state === "contained") return '<span class="badge b-muted">' + esc(L("محتوى", "Contained")) + "</span>";
  return '<span class="badge b-muted">' + esc(L("مفتوح", "Open")) + "</span>";
}
function qlActBadge(st) {
  if (st.state === "done") return '<span class="badge b-ok">' + esc(L("خلص", "Done")) + "</span>";
  if (st.state === "overdue") return '<span class="badge b-warn">' + esc(L("متأخر", "Overdue")) + "</span>";
  return '<span class="badge b-muted">' + esc(L("مفتوح", "Open")) + "</span>";
}
function qlStats() {
  const q = qlData();
  const k = QLX.kpis(q, Date.now());
  const cell = function (label, value, cls) {
    return '<div class="stat"><div class="stat-label">' + esc(label) + '</div><div class="stat-value ' + (cls || "") + '">' + esc(value === null || value === undefined ? "—" : String(value)) + "</div></div>";
  };
  return '<div class="row" style="gap:10px;flex-wrap:wrap">' +
    cell(L("نجاح من أول مرة", "First pass yield"), k.fpy === null ? null : k.fpy + "%") +
    cell(L("تشغيلات مكتملة", "Finished runs"), k.runs) +
    cell(L("حالات مفتوحة", "Open cases"), k.open, k.open ? "warn" : "") +
    cell(L("منها حرجة", "Of them severe"), k.critical) +
    cell(L("إجراءات متأخرة", "Overdue actions"), k.actionsOverdue, k.actionsOverdue ? "warn" : "") +
    cell(L("إغلاق في الميعاد", "Closed on time"), k.onTimeRate === null ? null : k.onTimeRate + "%") + "</div>";
}
function qlAttentionBox() {
  const q = qlData();
  const rows = QLX.attention(q, Date.now());
  const gaps = QLX.gaps(q);
  if (!rows.length && !gaps.length) return '<div class="small muted" style="margin-top:10px">' + esc(L("مفيش حاجة محتاجة قرار دلوقتي.", "Nothing needs a decision right now.")) + "</div>";
  const kindLabel = function (k) {
    return {
      "nc-late": L("عيب عدّى ميعاده", "A defect past its date"),
      "nc-severe": L("عيب حرج مفتوح", "A severe defect still open"),
      "action-overdue": L("إجراء متأخر", "An action overdue"),
      "run-failed": L("تشغيل فحص فيه فشل", "A checklist run with a failure")
    }[k] || k;
  };
  const list = rows.length ? '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(L("الحاجة", "Item")) + "</th><th>" + esc(L("نوعها", "Kind")) + "</th><th>" + esc(L("باقي", "Left")) + "</th></tr></thead><tbody>" +
    rows.map(function (r) {
      return "<tr><td>" + esc(r.title || r.id) + '</td><td><span class="badge b-warn">' + esc(kindLabel(r.kind)) + '</span></td><td class="small">' + esc(r.dueLeft === null ? "-" : r.dueLeft + L(" يوم", "d")) + "</td></tr>";
    }).join("") + "</tbody></table></div>" : "";
  const gapLabel = {
    "criterion-owner": L("معيار من غير مسؤول", "A criterion with no owner"),
    "criterion-target": L("معيار من غير هدف رقمي", "A criterion with no numeric target"),
    "nc-cause": L("عيب من غير سبب مسجل", "A defect with no recorded cause"),
    "action-due": L("إجراء من غير ميعاد", "An action with no date"),
    "action-owner": L("إجراء من غير مسؤول", "An action with no owner")
  };
  const gapList = gaps.length ? '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px">' + gaps.slice(0, 8).map(function (g) {
    return '<span class="badge b-muted">' + esc(gapLabel[g.kind] || g.kind) + ": " + esc(g.title || g.id) + "</span>";
  }).join("") + "</div>" : "";
  return list + gapList;
}
function qlChecklistsTab() {
  const q = qlData();
  const critTable = q.criteria.length ? '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(L("المعيار", "Criterion")) + "</th><th>" + esc(L("المسؤول", "Owner")) + "</th><th>" + esc(L("الهدف", "Target")) + "</th><th></th></tr></thead><tbody>" +
    q.criteria.map(function (c) {
      return "<tr><td>" + esc(c.title || "") + "</td><td>" + esc(c.owner || "-") + '</td><td class="small">' + esc(c.target === "" || c.target === undefined ? "-" : String(c.target)) + '</td><td><button class="btn btn-sm btn-ghost" data-act="ql-crit-del" data-id="' + esc(c.id) + '">' + esc(L("امسح", "Delete")) + "</button></td></tr>";
    }).join("") + "</tbody></table></div>" : '<div class="small muted" style="margin-top:10px">' + esc(L("مفيش معايير مسجلة. ابدأ بمعيار ومسؤوله وهدفه.", "No criteria yet. Start with a criterion, its owner and its target.")) + "</div>";
  const critAdd = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">' +
    '<div class="field" style="min-width:200px"><label for="qlCritTitle">' + esc(L("المعيار", "Criterion")) + '</label><input class="input" id="qlCritTitle"></div>' +
    '<div class="field" style="width:160px"><label for="qlCritOwner">' + esc(L("المسؤول", "Owner")) + '</label><input class="input" id="qlCritOwner"></div>' +
    '<div class="field" style="width:120px"><label for="qlCritTarget">' + esc(L("الهدف %", "Target %")) + '</label><input class="input" id="qlCritTarget" type="number" min="0" max="100"></div>' +
    '<button class="btn btn-primary" data-act="ql-crit-add">' + esc(L("ضيف معيار", "Add criterion")) + "</button></div>";
  const clList = q.checklists.length ? q.checklists.map(function (c) {
    const items = Array.isArray(c.items) ? c.items : [];
    const runs = q.runs.filter(function (r) { return r.checklistId === c.id; });
    const last = runs.length ? QLX.score(runs[runs.length - 1].items) : null;
    return '<div class="card" style="margin-top:10px"><div class="row-between" style="gap:10px;align-items:flex-start"><div><div class="card-title">' + esc(c.title || "") + '</div><div class="card-sub">' + esc(items.length + " " + L("بند", "items") + " · " + runs.length + " " + L("تشغيل", "runs")) + "</div></div>" +
      '<div class="row" style="gap:6px"><button class="btn btn-sm btn-primary" data-act="ql-run-start" data-id="' + esc(c.id) + '">' + esc(L("ابدأ تشغيل", "Start a run")) + '</button><button class="btn btn-sm btn-ghost" data-act="ql-cl-del" data-id="' + esc(c.id) + '">' + esc(L("امسح", "Delete")) + "</button></div></div>" +
      (items.length ? '<div class="small muted" style="margin-top:8px">' + items.slice(0, 6).map(function (i) { return esc(i.text); }).join(" · ") + (items.length > 6 ? " …" : "") + "</div>" : '<div class="small muted" style="margin-top:8px">' + esc(L("قائمة من غير بنود.", "A checklist with no items.")) + "</div>") +
      (last ? '<div class="small" style="margin-top:6px">' + esc(L("آخر نتيجة: ", "Last result: ") + (last.pct === null ? "-" : last.pct + "%")) + "</div>" : "") + "</div>";
  }).join("") : '<div class="small muted" style="margin-top:10px">' + esc(L("مفيش قوائم فحص. اعمل قائمة وحط بنودها سطر لكل بند.", "No checklists yet. Create one with one item per line.")) + "</div>";
  const clAdd = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">' +
    '<div class="field" style="min-width:200px"><label for="qlClTitle">' + esc(L("قائمة الفحص", "Checklist")) + '</label><input class="input" id="qlClTitle"></div>' +
    '<div class="field" style="min-width:260px;flex:1"><label for="qlClItems">' + esc(L("البنود (سطر لكل بند)", "Items (one per line)")) + '</label><textarea class="input" id="qlClItems" rows="2"></textarea></div>' +
    '<button class="btn btn-ghost" data-act="ql-cl-add">' + esc(L("ضيف القائمة", "Add the checklist")) + "</button></div>";
  const run = qlCurrentRun();
  const runBox = run ? qlRunBox(run) : "";
  const doneRuns = q.runs.filter(function (r) { return QLX.score(r.items).complete; });
  const tr = QLX.trend(doneRuns);
  const hist = q.runs.length ? '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(L("التشغيل", "Run")) + "</th><th>" + esc(L("النتيجة", "Score")) + "</th><th>" + esc(L("نجح/فشل", "Pass/fail")) + "</th><th>" + esc(L("التاريخ", "Date")) + "</th><th></th></tr></thead><tbody>" +
    q.runs.slice().reverse().map(function (r) {
      const s = QLX.score(r.items);
      return "<tr><td>" + esc(r.title || "") + '</td><td class="small">' + esc(s.pct === null ? "-" : s.pct + "%") + '</td><td class="small">' + esc(s.pass + " / " + s.fail) + '</td><td class="small">' + esc(String(r.at || "").slice(0, 10)) + '</td><td class="row" style="gap:6px"><button class="btn btn-sm btn-ghost" data-act="ql-run-open" data-id="' + esc(r.id) + '">' + esc(L("افتح", "Open")) + '</button><button class="btn btn-sm btn-ghost" data-act="ql-run-del" data-id="' + esc(r.id) + '">' + esc(L("امسح", "Delete")) + "</button></td></tr>";
    }).join("") + "</tbody></table></div>" : "";
  const trendLine = tr.points >= 2 ? '<div class="small" style="margin-top:8px">' + esc(L("الاتجاه من أول تشغيل لآخره: ", "Trend from the first finished run to the last: ") + (tr.delta > 0 ? "+" + tr.delta : String(tr.delta)) + "%") + "</div>" : "";
  return '<div class="card-title">' + esc(L("المعايير", "Criteria")) + "</div>" + critTable + critAdd +
    '<div class="card-title" style="margin-top:16px">' + esc(L("قوائم الفحص", "Checklists")) + "</div>" + clList + clAdd + runBox +
    '<div class="card-title" style="margin-top:16px">' + esc(L("التشغيلات", "Runs")) + "</div>" + trendLine + hist;
}
function qlCurrentRun() {
  const q = qlData();
  if (!UI.qlRun) return null;
  return q.runs.filter(function (r) { return r.id === UI.qlRun; })[0] || null;
}
function qlRunBox(run) {
  const s = QLX.score(run.items);
  const stLabel = { pass: L("نجح", "Pass"), fail: L("فشل", "Fail"), na: L("مش منطبق", "N/A"), "": L("لسه", "Not yet") };
  const rows = (run.items || []).map(function (it) {
    const cur = String(it.state || "");
    const btn = function (v, label) {
      return '<button class="btn btn-sm ' + (cur === v ? "btn-primary" : "btn-ghost") + '" data-act="ql-item-set" data-run="' + esc(run.id) + '" data-item="' + esc(it.id) + '" data-state="' + v + '">' + esc(label) + "</button>";
    };
    return "<tr><td>" + esc(it.text || "") + '</td><td><span class="badge ' + (cur === "pass" ? "b-ok" : cur === "fail" ? "b-warn" : "b-muted") + '">' + esc(stLabel[cur] || cur) + '</span></td><td class="row" style="gap:4px">' + btn("pass", L("نجح", "Pass")) + btn("fail", L("فشل", "Fail")) + btn("na", L("مش منطبق", "N/A")) + "</td></tr>";
  }).join("");
  return '<div class="card" style="margin-top:12px"><div class="row-between" style="gap:10px;align-items:flex-start"><div class="card-title">' + esc(run.title || L("تشغيل", "Run")) + '</div><div class="small">' + esc((s.pct === null ? "-" : s.pct + "%") + " · " + s.pass + " / " + s.fail + (s.open ? " · " + s.open + " " + L("باقي", "left") : "")) + "</div></div>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(L("البند", "Item")) + "</th><th>" + esc(L("الحالة", "State")) + "</th><th></th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
    '<div class="row" style="gap:8px;margin-top:10px"><button class="btn btn-ghost" data-act="ql-run-close">' + esc(L("خلصت التشغيل", "Close the run")) + "</button>" +
    (s.fail ? '<button class="btn btn-ghost" data-act="ql-nc-from-run" data-id="' + esc(run.id) + '">' + esc(L("سجّل عدم مطابقة من الفشل", "Record a nonconformity from the failures")) + "</button>" : "") + "</div></div>";
}
function qlIssuesTab() {
  const q = qlData();
  const now = Date.now();
  const ncs = QLX.ncList(q.ncs, now);
  const ncTable = ncs.length ? '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(L("الحالة", "Case")) + "</th><th>" + esc(L("الخطورة", "Severity")) + "</th><th>" + esc(L("السبب", "Cause")) + "</th><th>" + esc(L("الميعاد", "Date")) + "</th><th>" + esc(L("الوضع", "State")) + "</th><th></th></tr></thead><tbody>" +
    ncs.map(function (n) {
      return "<tr><td>" + esc(n.title || "") + "</td><td>" + qlSevBadge(n.severity) + '</td><td class="small">' + esc(n.cause || L("مش مسجل", "not recorded")) + '</td><td class="small">' + esc(n.due || "-") + "</td><td>" + qlNcBadge(n) + '</td><td class="row" style="gap:6px"><button class="btn btn-sm btn-ghost" data-act="ql-nc-close" data-id="' + esc(n.id) + '">' + esc(n.state === "closed" ? L("رجّعه", "Reopen") : L("اقفله", "Close")) + '</button><button class="btn btn-sm btn-ghost" data-act="ql-nc-del" data-id="' + esc(n.id) + '">' + esc(L("امسح", "Delete")) + "</button></td></tr>";
    }).join("") + "</tbody></table></div>" : '<div class="small muted" style="margin-top:10px">' + esc(L("مفيش حالات عدم مطابقة مسجلة.", "No nonconformities recorded.")) + "</div>";
  const ncAdd = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">' +
    '<div class="field" style="min-width:190px"><label for="qlNcTitle">' + esc(L("الحالة", "Case")) + '</label><input class="input" id="qlNcTitle"></div>' +
    '<div class="field" style="width:130px"><label for="qlNcSev">' + esc(L("الخطورة", "Severity")) + '</label><select class="input" id="qlNcSev"><option value="critical">' + esc(L("حرج", "Critical")) + '</option><option value="high">' + esc(L("عالي", "High")) + '</option><option value="medium" selected>' + esc(L("متوسط", "Medium")) + '</option><option value="low">' + esc(L("منخفض", "Low")) + "</option></select></div>" +
    '<div class="field" style="min-width:160px"><label for="qlNcCause">' + esc(L("السبب", "Cause")) + '</label><input class="input" id="qlNcCause"></div>' +
    '<div class="field" style="width:150px"><label for="qlNcDue">' + esc(L("ميعاد الإغلاق", "Close by")) + '</label><input class="input" id="qlNcDue" type="date"></div>' +
    '<button class="btn btn-primary" data-act="ql-nc-add">' + esc(L("سجّل الحالة", "Record the case")) + "</button></div>";
  const par = QLX.pareto(q.ncs);
  const parBox = par.length ? '<div style="margin-top:12px">' + par.map(function (p) {
    return '<div class="row" style="gap:8px;align-items:center;margin-top:6px"><div class="small" style="min-width:150px">' + esc(p.cause) + '</div><div style="flex:1;background:rgba(248,250,255,.07);border-radius:6px;height:10px"><div style="width:' + Math.max(2, p.pct) + '%;height:10px;border-radius:6px;background:rgba(117,69,232,.75)"></div></div><div class="small muted" style="min-width:86px">' + esc(p.count + " · " + p.pct + "% · " + p.cum + "%") + "</div></div>";
  }).join("") + '<div class="small muted" style="margin-top:6px">' + esc(L("النسبة التراكمية بتوضح شوية أسباب شايلة معظم المشكلة.", "The running share shows the few causes carrying most of the problem.")) + "</div></div>" : '<div class="small muted" style="margin-top:10px">' + esc(L("مفيش أسباب مسجلة تعمل منها ترتيب.", "No causes recorded to rank yet.")) + "</div>";
  const acts = QLX.actionList(q.actions, now);
  const actTable = acts.length ? '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(L("الإجراء", "Action")) + "</th><th>" + esc(L("النوع", "Kind")) + "</th><th>" + esc(L("المسؤول", "Owner")) + "</th><th>" + esc(L("الميعاد", "Date")) + "</th><th>" + esc(L("الوضع", "State")) + "</th><th></th></tr></thead><tbody>" +
    acts.map(function (a) {
      return "<tr><td>" + esc(a.title || "") + '</td><td class="small">' + esc(a.kind === "preventive" ? L("وقائي", "Preventive") : L("تصحيحي", "Corrective")) + '</td><td class="small">' + esc(a.owner || "-") + '</td><td class="small">' + esc(a.due || "-") + "</td><td>" + qlActBadge(a) + '</td><td class="row" style="gap:6px"><button class="btn btn-sm btn-ghost" data-act="ql-act-done" data-id="' + esc(a.id) + '">' + esc(a.done ? L("رجّعه", "Reopen") : L("خلّص", "Mark done")) + '</button><button class="btn btn-sm btn-ghost" data-act="ql-act-del" data-id="' + esc(a.id) + '">' + esc(L("امسح", "Delete")) + "</button></td></tr>";
    }).join("") + "</tbody></table></div>" : '<div class="small muted" style="margin-top:10px">' + esc(L("مفيش إجراءات مسجلة.", "No actions recorded.")) + "</div>";
  const actAdd = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">' +
    '<div class="field" style="min-width:190px"><label for="qlActTitle">' + esc(L("الإجراء", "Action")) + '</label><input class="input" id="qlActTitle"></div>' +
    '<div class="field" style="width:130px"><label for="qlActKind">' + esc(L("النوع", "Kind")) + '</label><select class="input" id="qlActKind"><option value="corrective">' + esc(L("تصحيحي", "Corrective")) + '</option><option value="preventive">' + esc(L("وقائي", "Preventive")) + "</option></select></div>" +
    '<div class="field" style="width:150px"><label for="qlActDue">' + esc(L("الميعاد", "Date")) + '</label><input class="input" id="qlActDue" type="date"></div>' +
    '<div class="field" style="width:150px"><label for="qlActOwner">' + esc(L("المسؤول", "Owner")) + '</label><input class="input" id="qlActOwner"></div>' +
    '<button class="btn btn-ghost" data-act="ql-act-add">' + esc(L("ضيف إجراء", "Add an action")) + "</button></div>";
  return '<div class="card-title">' + esc(L("عدم المطابقة", "Nonconformities")) + "</div>" + ncTable + ncAdd +
    '<div class="card-title" style="margin-top:16px">' + esc(L("أسباب العيوب (باريتو)", "Defect causes (Pareto)")) + "</div>" + parBox +
    '<div class="card-title" style="margin-top:16px">' + esc(L("الإجراءات التصحيحية والوقائية", "Corrective and preventive actions")) + "</div>" + actTable + actAdd;
}
function viewQuality() {
  const head = '<div class="page-head"><div><h1>' + esc(L("إدارة الجودة", "Quality management")) + '</h1><p class="sub">' + esc(L("معايير وقوائم فحص وحالات عدم مطابقة وإجراءات ومؤشرات — كل رقم محسوب من اللي سجلته.", "Criteria, checklists, nonconformities, actions and indicators - every number counted from what you recorded.")) + "</p></div></div>";
  const tabs = '<div class="row" style="gap:6px;flex-wrap:wrap">' + qlTabBtn("checklists", L("المعايير والفحص", "Criteria and checks")) + qlTabBtn("issues", L("المشاكل والإجراءات", "Issues and actions")) + "</div>";
  return head + qlStats() + '<div style="margin-top:12px">' + qlAttentionBox() + "</div>" + tabs +
    '<div class="card" style="margin-top:12px">' + (qlTab() === "issues" ? qlIssuesTab() : qlChecklistsTab()) + "</div>";
}

window.nxAct = (function (prev) {
  return function (act, el) {
    const A = String(act || "");
    if (A.indexOf("ql-") !== 0) return prev ? prev(act, el) : false;
    const q = qlData();
    const val = function (id) { return ((document.getElementById(id) || {}).value || "").trim(); };
    const idOf = function () { return el.dataset.id; };
    const find = function (arr, id) { return arr.filter(function (x) { return x.id === id; })[0]; };
    if (A === "ql-tab") { UI.qlTab = el.dataset.tab || "checklists"; renderPage(); return true; }
    if (A === "ql-crit-add") {
      if (!DB.allow("write")) return true;
      const title = val("qlCritTitle");
      if (!title) { toast(L("اكتب اسم المعيار", "Type the criterion"), "err"); return true; }
      const target = val("qlCritTarget");
      q.criteria = q.criteria.concat([{ id: uid("qc"), title: title, owner: val("qlCritOwner"), target: target === "" ? "" : Number(target) }]);
      DB.audit("quality.criterion", "quality", "", title);
      DB.flush(); renderPage(); toast(L("المعيار اتسجل", "The criterion is recorded"), "ok"); return true;
    }
    if (A === "ql-crit-del") { if (!DB.allow("delete")) return true; q.criteria = q.criteria.filter(function (c) { return c.id !== idOf(); }); DB.flush(); renderPage(); return true; }
    if (A === "ql-cl-add") {
      if (!DB.allow("write")) return true;
      const title = val("qlClTitle");
      const lines = val("qlClItems").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l.length > 0; });
      if (!title || !lines.length) { toast(L("اكتب اسم القائمة وبند واحد على الأقل", "Type the checklist name and at least one item"), "err"); return true; }
      const id = uid("qcl");
      q.checklists = q.checklists.concat([{ id: id, title: title, items: lines.map(function (t, i) { return { id: id + "_i" + i, text: t }; }) }]);
      DB.audit("quality.checklist", "quality", id, title);
      DB.flush(); renderPage(); toast(L("القائمة اتسجلت", "The checklist is recorded"), "ok"); return true;
    }
    if (A === "ql-cl-del") { if (!DB.allow("delete")) return true; q.checklists = q.checklists.filter(function (c) { return c.id !== idOf(); }); DB.flush(); renderPage(); return true; }
    if (A === "ql-run-start") {
      if (!DB.allow("write")) return true;
      const cl = find(q.checklists, idOf());
      if (!cl) return true;
      const rid = uid("qrun");
      const run = { id: rid, checklistId: cl.id, title: cl.title, at: new Date().toISOString(), items: (cl.items || []).map(function (i) { return { id: i.id, text: i.text, state: "" }; }) };
      q.runs = q.runs.concat([run]);
      UI.qlRun = rid;
      DB.flush(); renderPage(); return true;
    }
    if (A === "ql-item-set") {
      if (!DB.allow("write")) return true;
      const run = find(q.runs, el.dataset.run);
      if (!run) return true;
      const itemId = el.dataset.item, next = String(el.dataset.state || "");
      run.items = (run.items || []).map(function (i) { return i.id === itemId ? { id: i.id, text: i.text, state: i.state === next ? "" : next } : i; });
      UI.qlRun = run.id;
      DB.flush(); renderPage(); return true;
    }
    if (A === "ql-run-open") { UI.qlRun = idOf(); renderPage(); return true; }
    if (A === "ql-run-close") {
      const run = qlCurrentRun();
      if (run) { DB.audit("quality.run", "quality", run.id, run.title || ""); UI.qlRun = null; DB.flush(); renderPage(); toast(L("التشغيل اتقفل ونتيجته اتحفظت", "The run is closed and its result saved"), "ok"); }
      return true;
    }
    if (A === "ql-run-del") { if (!DB.allow("delete")) return true; q.runs = q.runs.filter(function (r) { return r.id !== idOf(); }); if (UI.qlRun === idOf()) UI.qlRun = null; DB.flush(); renderPage(); return true; }
    if (A === "ql-nc-add") {
      if (!DB.allow("write")) return true;
      const title = val("qlNcTitle");
      if (!title) { toast(L("اكتب وصف الحالة", "Describe the case"), "err"); return true; }
      const rec = { id: uid("qnc"), title: title, severity: val("qlNcSev") || "medium", cause: val("qlNcCause"), due: val("qlNcDue"), status: "open", createdAt: new Date().toISOString() };
      q.ncs = q.ncs.concat([rec]);
      DB.audit("quality.nc", "quality", rec.id, title);
      DB.flush(); renderPage(); toast(L("الحالة اتسجلت", "The case is recorded"), "ok"); return true;
    }
    if (A === "ql-nc-from-run") {
      if (!DB.allow("write")) return true;
      const run = find(q.runs, idOf());
      if (!run) return true;
      const failed = (run.items || []).filter(function (i) { return i.state === "fail"; });
      if (!failed.length) { toast(L("مفيش بنود فاشلة في التشغيل ده", "No failed items in this run"), "err"); return true; }
      
      q.ncs = q.ncs.concat(failed.map(function (i, k) {
        return { id: uid("qnc") + "_" + k, title: (run.title || "") + " — " + (i.text || ""), severity: "medium", cause: "", due: "", status: "open", runId: run.id, createdAt: new Date().toISOString() };
      }));
      DB.audit("quality.nc.fromrun", "quality", run.id, String(failed.length));
      DB.flush(); renderPage(); toast(L("اتسجلت ", "Recorded ") + failed.length + L(" حالة من الفشل", " cases from the failures"), "ok"); return true;
    }
    if (A === "ql-nc-close") {
      if (!DB.allow("write")) return true;
      q.ncs = q.ncs.map(function (n) {
        if (n.id !== idOf()) return n;
        const closed = n.status === "closed";
        return Object.assign({}, n, { status: closed ? "open" : "closed", closedAt: closed ? "" : new Date().toISOString() });
      });
      DB.flush(); renderPage(); return true;
    }
    if (A === "ql-nc-del") { if (!DB.allow("delete")) return true; q.ncs = q.ncs.filter(function (n) { return n.id !== idOf(); }); DB.flush(); renderPage(); return true; }
    if (A === "ql-act-add") {
      if (!DB.allow("write")) return true;
      const title = val("qlActTitle");
      if (!title) { toast(L("اكتب الإجراء", "Type the action"), "err"); return true; }
      const rec = { id: uid("qac"), title: title, kind: val("qlActKind") || "corrective", due: val("qlActDue"), owner: val("qlActOwner"), status: "open", createdAt: new Date().toISOString() };
      q.actions = q.actions.concat([rec]);
      DB.audit("quality.action", "quality", rec.id, title);
      DB.flush(); renderPage(); return true;
    }
    if (A === "ql-act-done") {
      if (!DB.allow("write")) return true;
      q.actions = q.actions.map(function (a) { return a.id === idOf() ? Object.assign({}, a, { status: a.status === "done" ? "open" : "done", doneAt: a.status === "done" ? "" : new Date().toISOString() }) : a; });
      DB.flush(); renderPage(); return true;
    }
    if (A === "ql-act-del") { if (!DB.allow("delete")) return true; q.actions = q.actions.filter(function (a) { return a.id !== idOf(); }); DB.flush(); renderPage(); return true; }
    return prev ? prev(act, el) : false;
  };
})(window.nxAct);
