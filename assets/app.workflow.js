/* ---- wfx.js ---- */
const WFX = {
  KINDS: ["task", "assign", "notify", "field", "approval"],
  OPS: ["eq", "neq", "gt", "lt", "has"],
  TARGETS: ["customers", "tasks", "invoices", "projects"],

  emptyStep(kind) { return { kind: kind || "task", title: "", owner: "", text: "", who: "", field: "", value: "", cond: { field: "", op: "eq", value: "" } }; },
  SCHED_KINDS: ["none", "daily", "every"],

  stepProblem(s) {
    if (!s || this.KINDS.indexOf(s.kind) === -1) return "kind";
    if (s.kind === "task" && !String(s.title || "").trim()) return "title";
    if (s.kind === "assign" && !String(s.owner || "").trim()) return "owner";
    if (s.kind === "notify" && !String(s.text || "").trim()) return "text";
    if (s.kind === "field" && !String(s.field || "").trim()) return "field";
    if (s.kind === "approval" && !String(s.text || "").trim()) return "text";
    if (s.cond && s.cond.field && this.OPS.indexOf(s.cond.op) === -1) return "op";
    return null;
  },
  validate(def) {
    const problems = [];
    const steps = (def && def.steps) || [];
    if (!String((def && def.name) || "").trim()) problems.push({ code: "name", i: -1 });
    if (this.TARGETS.indexOf((def && def.target) || "") === -1) problems.push({ code: "target", i: -1 });
    if (!steps.length) problems.push({ code: "noSteps", i: -1 });
    steps.forEach((s, i) => { const p = this.stepProblem(s); if (p) problems.push({ code: p, i: i }); });
    return problems;
  },

  num(v) { const n = Number(String(v === undefined || v === null ? "" : v).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/,/g, "")); return isFinite(n) ? n : 0; },
  condTrue(cond, rec) {
    if (!cond || !cond.field) return true;
    const got = (rec || {})[cond.field];
    const want = cond.value;
    const op = cond.op || "eq";
    if (op === "has") return got !== undefined && got !== null && String(got) !== "";
    if (op === "eq") return String(got === undefined || got === null ? "" : got) === String(want === undefined || want === null ? "" : want);
    if (op === "neq") return String(got === undefined || got === null ? "" : got) !== String(want === undefined || want === null ? "" : want);
    const a = this.num(got), b = this.num(want);
    if (op === "gt") return a > b;
    if (op === "lt") return a < b;
    return false;
  },

  run(def, rec, today) {
    const run = {
      id: "run_" + String(Date.now().toString(36)) + Math.random().toString(36).slice(2, 6),
      defId: (def && def.id) || "", name: (def && def.name) || "", target: (def && def.target) || "",
      recordId: (rec && (rec.id || rec.number)) || "", recordLabel: (rec && (rec.title || rec.name || rec.number)) || "",
      started: today || "", status: "done",
      steps: [], rec: rec ? JSON.parse(JSON.stringify(rec)) : {}
    };
    this.advance(def, run, 0);
    return run;
  },
  advance(def, run, from) {
    const steps = (def && def.steps) || [];
    const carryOn = (def && def.onError) === "continue";
    let stop = null;
    for (let i = from; i < steps.length; i++) {
      const s = steps[i];
      if (!run.steps[i]) run.steps[i] = { i: i, kind: s.kind, status: "pending", reason: "", attempts: 0, at: "", out: null };
      const st = run.steps[i];
      if (st.status !== "pending") continue;
      if (stop) { st.status = "skipped"; st.reason = stop; continue; }
      if (!this.condTrue(s.cond, run.rec)) { st.status = "skipped"; st.reason = "condition"; continue; }
      const problem = this.stepProblem(s);
      if (problem) {
        st.status = "failed"; st.reason = problem; st.attempts = st.attempts || 1; st.at = run.started;
        if (!carryOn) stop = "after-failure";
        continue;
      }
      if (s.kind === "approval") {
        st.status = "waiting"; st.reason = ""; st.at = run.started;
        stop = "waiting-approval";
        continue;
      }
      st.status = "done"; st.reason = ""; st.at = run.started; st.attempts = st.attempts || 1;
      st.out = this.output(s, run.rec);
    }
    run.status = run.steps.some((x) => x.status === "waiting") ? "waiting"
      : run.steps.some((x) => x.status === "failed") ? "failed"
      : run.steps.some((x) => x.status === "pending") ? "pending" : "done";
    return run;
  },
  output(s, rec) {
    if (s.kind === "task") return { coll: "tasks", title: String(s.title || "").replace(/\{(\w+)\}/g, (m, k) => String((rec || {})[k] === undefined ? m : (rec || {})[k])) };
    if (s.kind === "assign") return { owner: s.owner };
    if (s.kind === "notify") return { text: s.text };
    if (s.kind === "field") return { field: s.field, value: s.value };
    return null;
  },
  retry(def, run, i) {
    const st = run && run.steps ? run.steps[i] : null;
    if (!st) return { ok: false, reason: "no-step" };
    if (st.status === "done") return { ok: false, reason: "already-done" };
    if (st.status !== "failed") return { ok: false, reason: "not-failed" };
    st.status = "pending"; st.reason = ""; st.attempts = (st.attempts || 1) + 1;
    for (let j = i + 1; j < run.steps.length; j++) {
      if (run.steps[j].status === "skipped" && run.steps[j].reason === "after-failure") { run.steps[j].status = "pending"; run.steps[j].reason = ""; }
    }
    this.advance(def, run, i);
    return { ok: true, run: run };
  },
  decide(def, run, i, approved, who, today) {
    const st = run && run.steps ? run.steps[i] : null;
    if (!st || st.status !== "waiting") return { ok: false, reason: "not-waiting" };
    st.status = approved ? "done" : "rejected";
    st.reason = approved ? "" : "rejected";
    st.at = today || run.started;
    st.by = who || "";
    if (approved) { this.advance(def, run, i + 1); return { ok: true, run: run }; }
    for (let j = i + 1; j < run.steps.length; j++) { run.steps[j].status = "skipped"; run.steps[j].reason = "rejected"; }
    run.status = "rejected";
    return { ok: true, run: run };
  },
  schedOk(s) {
    if (!s || !s.kind || s.kind === "none") return true;
    if (this.SCHED_KINDS.indexOf(s.kind) === -1) return false;
    if (this.minutes(s.time) < 0) return false;
    if (s.kind === "every" && !(Number(s.days) >= 1)) return false;
    return true;
  },
  minutes(hhmm) { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "")); if (!m) return -1; const h = Number(m[1]), mi = Number(m[2]); return h < 24 && mi < 60 ? h * 60 + mi : -1; },
  dayKey(d) { const x = d instanceof Date ? d : new Date(d); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); },
  schedDue(sched, now) {
    if (!sched || !sched.kind || sched.kind === "none") return false;
    const n = now instanceof Date ? now : new Date(now);
    const mins = this.minutes(sched.time);
    if (mins < 0) return false;
    if (n.getHours() * 60 + n.getMinutes() < mins) return false;
    const today = this.dayKey(n);
    if (!sched.lastRun) return true;
    if (sched.kind === "daily") return sched.lastRun !== today;
    const days = Math.max(1, Number(sched.days) || 1);
    const last = new Date(String(sched.lastRun) + "T00:00:00");
    const diff = Math.round((new Date(today + "T00:00:00") - last) / 86400000);
    return !(diff >= 0 && diff < days);
  },
  dueDefs(defs, now) { return (defs || []).filter((d) => d && d.sched && this.schedDue(d.sched, now) && (d.steps || []).length && this.TARGETS.indexOf(d.target) > -1); },
  schedNext(sched, now) {
    if (!sched || !sched.kind || sched.kind === "none" || this.minutes(sched.time) < 0) return "";
    const n = now instanceof Date ? now : new Date(now);
    const base = new Date(n.getTime());
    if (n.getHours() * 60 + n.getMinutes() >= this.minutes(sched.time) && sched.lastRun === this.dayKey(n)) base.setDate(base.getDate() + 1);
    if (sched.kind === "every" && sched.lastRun) {
      const last = new Date(String(sched.lastRun) + "T00:00:00");
      const earliest = new Date(last.getTime() + (Math.max(1, Number(sched.days) || 1)) * 86400000);
      if (earliest > base) base.setTime(earliest.getTime());
    }
    return this.dayKey(base) + " " + sched.time;
  },
  waiting(runs) {
    const out = [];
    (runs || []).forEach((r) => (r.steps || []).forEach((s, i) => { if (s.status === "waiting") out.push({ run: r, i: i, who: s.who || "", since: s.at || r.started }); }));
    return out;
  },
  summary(run) {
    const out = { done: 0, skipped: 0, failed: 0, waiting: 0, pending: 0, rejected: 0, total: 0 };
    ((run && run.steps) || []).forEach((s) => { out.total++; if (out[s.status] !== undefined) out[s.status]++; });
    return out;
  },
  createdTasks(run) {
    return ((run && run.steps) || []).filter((s) => s.status === "done" && s.out && s.out.coll === "tasks" && s.out.title).map((s) => s.out.title);
  }
};
if (typeof module !== "undefined" && module.exports) module.exports = WFX;

/* ---- app23.js ---- */
const WF_T = {
  title: ["محرك سير العمل", "Workflow engine"],
  sub: ["مسار من خطوات مرتبة على سجل واحد: أنشئ مهمة، عيّن مسؤول، ابعت إشعار، غيّر حقل، أو وقّف لحد موافقة. كل تشغيل بيتسجل خطوة بخطوة، والفاشل بيتعاد، والموافقة بتوقف المسار لحد ما تتقرر.", "An ordered path of steps over one record: create a task, assign an owner, notify, change a field, or stop for an approval. Every run is recorded step by step, a failed step can be retried, and an approval holds the path until someone decides."],
  newWf: ["سير عمل جديد", "New workflow"],
  nameL: ["الاسم", "Name"],
  targetL: ["على أي سجلات", "Runs on"],
  onErrorL: ["لو خطوة فشلت", "If a step fails"],
  stopL: ["وقّف الباقي", "Stop the rest"],
  contL: ["كمّل الباقي", "Carry on"],
  stepsL: ["الخطوات", "Steps"],
  addStep: ["أضف خطوة", "Add step"],
  kindL: ["نوع الخطوة", "Step kind"],
  taskL: ["مهمة", "Task"],
  assignL: ["تعيين مسؤول", "Assign owner"],
  notifyL: ["إشعار", "Notify"],
  fieldL: ["تغيير حقل", "Set a field"],
  approvalL: ["موافقة", "Approval"],
  stepTitle: ["عنوان المهمة", "Task title"],
  ownerL: ["المسؤول", "Owner"],
  textL: ["نص الإشعار أو الموافقة", "Notification or approval text"],
  fieldNameL: ["اسم الحقل", "Field name"],
  valueL: ["القيمة", "Value"],
  condL: ["شرط التنفيذ", "Condition"],
  noCond: ["من غير شرط", "No condition"],
  op_eq: ["يساوي", "equals"], op_neq: ["مش يساوي", "not equal"], op_gt: ["أكبر من", "greater than"], op_lt: ["أصغر من", "less than"], op_has: ["فيه قيمة", "has a value"],
  save: ["احفظ", "Save"], cancel: ["إلغاء", "Cancel"], edit: ["تعديل", "Edit"],
  runL: ["شغّل", "Run"], runsL: ["سجل التشغيل", "Run log"],
  dateL: ["التاريخ", "Date"],
  pickRecord: ["اختار سجل", "Pick a record"],
  noDefs: ["مفيش سير عمل متعرّف لسه.", "No workflows defined yet."],
  noRuns: ["مفيش تشغيل لسه.", "No runs yet."],
  noSteps: ["مفيش خطوات في المسار ده.", "This workflow has no steps."],
  stepN: ["خطوة", "Step"],
  approveL: ["موافقة", "Approve"], rejectL: ["رفض", "Reject"], retryL: ["إعادة", "Retry"],
  delL: ["حذف", "Delete"],
  st_done: ["تم", "Done"], st_skipped: ["اتخطت", "Skipped"], st_failed: ["فشلت", "Failed"], st_waiting: ["مستنية موافقة", "Waiting"], st_pending: ["لسه", "Pending"], st_rejected: ["مرفوضة", "Rejected"],
  r_condition: ["الشرط مش متحقق", "Condition not met"], r_afterFailure: ["بعد خطوة فاشلة", "After a failed step"],
  r_waiting: ["مستنية موافقة", "Waiting for an approval"], r_rejected: ["مرفوض", "Rejected"],
  r_kind: ["نوع الخطوة مش معروف", "Unknown step kind"], r_title: ["عنوان المهمة ناقص", "Task title missing"],
  r_owner: ["المسؤول ناقص", "Owner missing"], r_text: ["النص ناقص", "Text missing"], r_field: ["اسم الحقل ناقص", "Field name missing"],
  saved: ["اتحفظ سير العمل", "Workflow saved"], ran: ["اتشغّل سير العمل", "Workflow ran"],
  dec: ["اتسجل القرار", "Decision recorded"], retried: ["اتعادت الخطوة", "Step retried"], removed: ["اتحذف", "Deleted"],
  ceiling: ["الحد الحقيقي: المعاد بيتفحص لما التطبيق يفتح، فسير العمل بيتشغّل أول ما تفتح بعد معاده، ومش بيشتغل والتطبيق مقفول. الموافقة بتتقرر على الجهاز ده، ومحدش بره الجهاز بيتبلّغ. التشغيل والتطبيق مقفول، والموافقات بين ناس داخلين بحسابات حقيقية، والويب هوكس محتاجين سيرفر.", "The real ceiling: the schedule is checked when the app opens, so a workflow runs the first time the app is open after its time and never while the app is closed. An approval is decided on this device and nobody outside it is notified. Running while the app is closed, approvals between real signed-in people, and webhooks need a server."],
  emptyRun: ["مفيش تشغيل لسه", "No runs yet"],
  schedL: ["التشغيل التلقائي", "Automatic run"],
  schedNone: ["من غير", "Off"], schedDaily: ["كل يوم", "Every day"], schedEvery: ["كل كام يوم", "Every N days"],
  timeL: ["الساعة", "Time"], daysL: ["كل كام يوم", "Days between"],
  nextRun: ["الجاي", "Next"], neverL: ["مش متظبط", "Not set"],
  approvalsL: ["الموافقات المستنية", "Approvals waiting"],
  noApprovals: ["مفيش موافقات مستنية.", "No approvals waiting."],
  whoL: ["مين يوافق", "Who approves"], whoAny: ["أي حد", "Anyone"],
  runBySched: ["اتشغّل بمعاده", "Ran on its schedule"],
  dueRan: ["اتشغّل سير عمل معاده", "A scheduled workflow ran"],
  schedBad: ["معاد التشغيل مش مظبوط", "The schedule time is not valid"],
  noRec: ["مفيش سجل يشغّل عليه", "No record to run on"],
  noRetryDone: ["الخطوة دي خلصت خلاص، مش بتتعاد", "That step already succeeded, it does not run twice"],
  noRetry: ["مفيش خطوة فاشلة تتعاد", "No failed step to retry"]
};
if (typeof I18N !== "undefined") {
  const WF_NOTE = {
    ar: "مسار من خطوات مرتبة على سجل واحد بشرط لكل خطوة: مهمة، تعيين مسؤول، إشعار، تغيير حقل، أو موافقة بتوقف المسار ومكتوب فيها مين يوافق. كل تشغيل متسجل خطوة بخطوة، والفاشل بيتعاد، والمهمة بتتضاف للسجلات الحقيقية باسم المسؤول اللي اتحدد. سير العمل ممكن يبقى ليه معاد (كل يوم أو كل كام يوم) وبيتفحص لما التطبيق يفتح، فبيتشغّل أول ما تفتح بعد معاده — والتشغيل والتطبيق مقفول، والموافقات بين ناس داخلين بحسابات حقيقية، والويب هوكس محتاجين سيرفر.",
    en: "An ordered path of steps over one record, each with its own condition: a task, an owner, a notification, a field change, or an approval that holds the path and names who decides it. Every run is recorded step by step, a failed step can be retried, and a task is added to the real records with the owner the run set. A workflow can carry a schedule (every day, or every N days), checked when the app opens, so it runs the first time the app is open after its time - running while the app is closed, approvals between real signed-in people, and webhooks need a server."
  };
  Object.keys(WF_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.workflow"] = WF_NOTE[lang]; });
}
function wf(k) { const v = WF_T[k]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : k; }
function wfEsc(v) { return esc(String(v === undefined || v === null ? "" : v)); }
function wfChip(st) { return '<span class="badge ' + (st === "done" ? "b-ok" : st === "failed" || st === "rejected" ? "b-danger" : st === "waiting" ? "b-warn" : "b-muted") + '">' + wfEsc(wf("st_" + st)) + "</span>"; }
function wfDefs() { if (!Array.isArray(DB.data.workflows)) DB.data.workflows = []; return DB.data.workflows; }
function wfRuns() { if (!Array.isArray(DB.data.wfRuns)) DB.data.wfRuns = []; return DB.data.wfRuns; }

function wfApply(run) {
  const made = [];
  let owner = "";
  (run.steps || []).forEach((s) => {
    if (s.status !== "done" || !s.out) return;
    if (s.out.owner) owner = s.out.owner;
    if (s.applied) return;
    if (s.out.coll === "tasks" && s.out.title) {
      DB.add("tasks", { title: s.out.title, status: "open", due: "", owner: owner, note: wf("title") + " · " + (run.name || "") });
      made.push(s.out.title);
    }
    s.applied = true;
  });
  return made;
}

function wfStepRow(s, i) {
  const bits = [];
  if (s.kind === "task") bits.push(wfEsc(s.title));
  if (s.kind === "assign") bits.push(wfEsc(s.owner));
  if (s.kind === "notify" || s.kind === "approval") bits.push(wfEsc(s.text));
  if (s.kind === "field") bits.push(wfEsc(s.field + " = " + s.value));
  if (s.cond && s.cond.field) bits.push("· " + wfEsc(s.cond.field + " " + wf("op_" + (s.cond.op || "eq")) + " " + s.cond.value));
  return '<div class="row" style="gap:8px;align-items:center;padding:4px 0"><span class="badge b-muted">' + (i + 1) + "</span>" +
    '<span class="small">' + wfEsc(wf(s.kind + "L")) + "</span><span class=\"small muted\">" + bits.join(" ") + "</span></div>";
}

function wfBuilder() {
  const d = UI.wfDraft;
  const kind = UI.wfKind || "task";
  const fields = [];
  if (kind === "task") fields.push('<input class="input" id="wfTitle" aria-label="' + wfEsc(wf("stepTitle")) + '" placeholder="' + wfEsc(wf("stepTitle")) + '">');
  if (kind === "assign") fields.push('<input class="input" id="wfOwner" aria-label="' + wfEsc(wf("ownerL")) + '" placeholder="' + wfEsc(wf("ownerL")) + '">');
  if (kind === "approval") fields.push('<input class="input" id="wfWho" aria-label="' + wfEsc(wf("whoL")) + '" placeholder="' + wfEsc(wf("whoL")) + '" style="max-width:150px">');
  if (kind === "notify" || kind === "approval") fields.push('<input class="input" id="wfText" aria-label="' + wfEsc(wf("textL")) + '" placeholder="' + wfEsc(wf("textL")) + '">');
  if (kind === "field") fields.push('<input class="input" id="wfField" aria-label="' + wfEsc(wf("fieldNameL")) + '" placeholder="' + wfEsc(wf("fieldNameL")) + '"><input class="input" id="wfValue" aria-label="' + wfEsc(wf("valueL")) + '" placeholder="' + wfEsc(wf("valueL")) + '">');
  const cond = '<input class="input" id="wfCondField" aria-label="' + wfEsc(wf("condL")) + '" placeholder="' + wfEsc(wf("condL")) + '" style="max-width:170px">' +
    '<select class="input" id="wfCondOp" aria-label="op" style="max-width:130px">' + WFX.OPS.map((o) => '<option value="' + o + '">' + wfEsc(wf("op_" + o)) + "</option>").join("") + "</select>" +
    '<input class="input" id="wfCondValue" aria-label="' + wfEsc(wf("valueL")) + '" placeholder="' + wfEsc(wf("valueL")) + '" style="max-width:130px">';
  return '<section class="card" style="padding:14px;margin-top:14px"><div class="grid g3" style="gap:10px">' +
    '<label class="small">' + wfEsc(wf("nameL")) + '<input class="input" id="wfName" value="' + wfEsc(d.name || "") + '"></label>' +
    '<label class="small">' + wfEsc(wf("targetL")) + '<select class="input" id="wfTarget">' + WFX.TARGETS.map((t2) => '<option value="' + t2 + '"' + (d.target === t2 ? " selected" : "") + ">" + wfEsc(t2) + "</option>").join("") + "</select></label>" +
    '<label class="small">' + wfEsc(wf("onErrorL")) + '<select class="input" id="wfOnError"><option value="stop"' + (d.onError !== "continue" ? " selected" : "") + ">" + wfEsc(wf("stopL")) + '</option><option value="continue"' + (d.onError === "continue" ? " selected" : "") + ">" + wfEsc(wf("contL")) + "</option></select></label></div>" +
    '<div class="row" style="gap:10px;flex-wrap:wrap;align-items:end;margin-top:10px">' +
    '<label class="small">' + wfEsc(wf("schedL")) + '<select class="input" id="wfSched" style="max-width:150px">' + WFX.SCHED_KINDS.map((k) => '<option value="' + k + '"' + ((d.sched && d.sched.kind === k) || (!d.sched && k === "none") ? " selected" : "") + ">" + wfEsc(wf(k === "none" ? "schedNone" : k === "daily" ? "schedDaily" : "schedEvery")) + "</option>").join("") + "</select></label>" +
    '<label class="small">' + wfEsc(wf("timeL")) + '<input class="input" id="wfSchedTime" type="time" value="' + wfEsc((d.sched && d.sched.time) || "09:00") + '" style="max-width:120px"></label>' +
    '<label class="small">' + wfEsc(wf("daysL")) + '<input class="input" id="wfSchedDays" type="number" min="1" max="365" value="' + wfEsc(String((d.sched && d.sched.days) || 2)) + '" style="max-width:90px"></label></div>' +
    '<div style="margin-top:12px"><b style="font-size:13px">' + wfEsc(wf("stepsL")) + "</b>" +
    ((d.steps || []).length ? (d.steps || []).map((s, i) => '<div class="row-between"><div style="flex:1">' + wfStepRow(s, i) + '</div><button class="btn-quiet" data-act="wf-rm-step" data-i="' + i + '" aria-label="' + wfEsc(wf("delL")) + '">' + icon("trash", 14) + "</button></div>").join("") : '<div class="small muted">' + wfEsc(wf("noSteps")) + "</div>") +
    "</div>" +
    '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:end;margin-top:12px">' +
    '<select class="input" id="wfKind" aria-label="' + wfEsc(wf("kindL")) + '" style="max-width:170px">' + WFX.KINDS.map((k) => '<option value="' + k + '"' + (kind === k ? " selected" : "") + ">" + wfEsc(wf(k + "L")) + "</option>").join("") + "</select>" +
    fields.join("") + cond + '<button class="btn btn-ghost" data-act="wf-add-step">' + icon("plus", 14) + wfEsc(wf("addStep")) + "</button></div>" +
    '<div class="row" style="gap:8px;margin-top:12px"><button class="btn btn-primary" data-act="wf-save">' + wfEsc(wf("save")) + '</button><button class="btn btn-ghost" data-act="wf-cancel">' + wfEsc(wf("cancel")) + "</button></div></section>";
}

function wfDefCard(d) {
  const opts = (DB.data[d.target] || []).slice(0, 200);
  const last = wfRuns().filter((r) => r.defId === d.id).slice(-1)[0];
  return '<section class="card" style="padding:14px"><div class="row-between" style="gap:8px;align-items:flex-start"><div>' +
    '<div class="card-title">' + wfEsc(d.name) + '</div><div class="card-sub">' + wfEsc(d.target) + " · " + (d.steps || []).length + " " + wfEsc(wf("stepsL")) + (last ? " · " + wfChip(last.status) : "") +
    (d.sched && d.sched.kind !== "none" ? " · " + wfEsc(wf(d.sched.kind === "daily" ? "schedDaily" : "schedEvery")) + " " + wfEsc(d.sched.time) + (d.sched.kind === "every" ? " (" + wfEsc(String(d.sched.days)) + ")" : "") + " · " + wfEsc(wf("nextRun")) + " " + wfEsc(WFX.schedNext(d.sched, new Date()) || wf("neverL")) : "") + "</div></div>" +
    '<div class="t-actions"><button class="btn-quiet" data-act="wf-edit" data-id="' + wfEsc(d.id) + '" aria-label="' + wfEsc(wf("edit")) + '">' + icon("edit", 14) + "</button>" +
    '<button class="btn-quiet" data-act="wf-del" data-id="' + wfEsc(d.id) + '" aria-label="' + wfEsc(wf("delL")) + '">' + icon("trash", 14) + "</button></div></div>" +
    ((d.steps || []).length ? (d.steps || []).map((s, i) => wfStepRow(s, i)).join("") : '<div class="small muted">' + wfEsc(wf("noSteps")) + "</div>") +
    '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><select class="input" id="wfRec_' + wfEsc(d.id) + '" aria-label="' + wfEsc(wf("pickRecord")) + '" style="max-width:230px">' +
    (opts.length ? opts.map((r) => '<option value="' + wfEsc(r.id) + '">' + wfEsc(r.title || r.name || r.number || r.id) + "</option>").join("") : '<option value="">' + wfEsc(wf("pickRecord")) + "</option>") + "</select>" +
    '<button class="btn btn-primary btn-sm" data-act="wf-run" data-id="' + wfEsc(d.id) + '"' + (opts.length ? "" : " disabled") + ">" + wfEsc(wf("runL")) + "</button></div></section>";
}

function wfRunRow(r) {
  const def = wfDefs().find((d) => d.id === r.defId);
  const chips = (r.steps || []).map((s) => wfChip(s.status)).join(" ");
  const waiting = (r.steps || []).map((s, i) => ({ s: s, i: i })).filter((x) => x.s.status === "waiting")[0];
  const failed = (r.steps || []).map((s, i) => ({ s: s, i: i })).filter((x) => x.s.status === "failed")[0];
  const who = waiting && waiting.s.who ? ' <span class="small muted">' + wfEsc(waiting.s.who) + "</span>" : "";
  return "<tr><td>" + wfEsc(r.name || (def ? def.name : "")) + (r.trigger === "sched" ? ' <span class="badge b-muted">' + wfEsc(wf("runBySched")) + "</span>" : "") + "</td><td>" + wfEsc(r.recordLabel || r.recordId) + "</td><td>" + wfEsc(r.started) +
    "</td><td>" + wfChip(r.status) + "</td><td>" + chips + "</td><td>" +
    (waiting ? who + '<button class="btn-quiet" data-act="wf-approve" data-run="' + wfEsc(r.id) + '" data-i="' + waiting.i + '" title="' + wfEsc(wf("approveL")) + '">' + icon("check", 14) + "</button>" +
      '<button class="btn-quiet" data-act="wf-reject" data-run="' + wfEsc(r.id) + '" data-i="' + waiting.i + '" title="' + wfEsc(wf("rejectL")) + '">' + icon("x", 14) + "</button>" : "") +
    (failed ? '<button class="btn-quiet" data-act="wf-retry" data-run="' + wfEsc(r.id) + '" data-i="' + failed.i + '" title="' + wfEsc(wf("retryL")) + '">' + icon("activity", 14) + "</button>" : "") + "</td></tr>";
}

function wfRunDue() {
  const now = new Date();
  const due = WFX.dueDefs(wfDefs(), now);
  let made = 0;
  due.forEach((d) => {
    const rec = (DB.data[d.target] || [])[0];
    if (!rec) return;
    d.sched.lastRun = WFX.dayKey(now);
    const run = WFX.run(d, rec, todayISO());
    run.trigger = "sched";
    const all = wfRuns(); all.push(run); DB.data.wfRuns = all.slice(-100);
    wfApply(run);
    made++;
  });
  if (made) DB.flush();
  return made;
}

function viewWorkflow() {
  wfRunDue();
  const defs = wfDefs(), runs = wfRuns().slice(-40).reverse();
  const waiting = WFX.waiting(runs);
  const head = '<div class="page-head"><div><h1>' + wfEsc(wf("title")) + '</h1><p class="sub">' + wfEsc(wf("sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="wf-new">' + icon("plus", 15) + wfEsc(wf("newWf")) + "</button></div></div>";
  const builder = UI.wfDraft ? wfBuilder() : "";
  const list = defs.length ? '<div class="grid g2" style="gap:12px;margin-top:14px">' + defs.map(wfDefCard).join("") + "</div>"
    : '<div class="note" style="margin-top:14px">' + icon("info", 15) + "<span>" + wfEsc(wf("noDefs")) + "</span></div>";
  const inbox = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + wfEsc(wf("approvalsL")) + "</b>" +
    (waiting.length ? '<div class="table-wrap" style="margin-top:8px"><table class="tbl"><thead><tr><th>' + wfEsc(wf("nameL")) + "</th><th>" + wfEsc(wf("pickRecord")) + "</th><th>" + wfEsc(wf("whoL")) + "</th><th>" + wfEsc(wf("dateL")) + "</th><th></th></tr></thead><tbody>" +
      waiting.map((w) => '<tr><td>' + wfEsc(w.run.name) + "</td><td>" + wfEsc(w.run.recordLabel || w.run.recordId) + "</td><td>" + wfEsc(w.who || wf("whoAny")) + "</td><td>" + wfEsc(w.since) + "</td><td>" +
        '<button class="btn-quiet" data-act="wf-approve" data-run="' + wfEsc(w.run.id) + '" data-i="' + w.i + '" title="' + wfEsc(wf("approveL")) + '">' + icon("check", 14) + "</button>" +
        '<button class="btn-quiet" data-act="wf-reject" data-run="' + wfEsc(w.run.id) + '" data-i="' + w.i + '" title="' + wfEsc(wf("rejectL")) + '">' + icon("x", 14) + "</button></td></tr>").join("") +
      "</tbody></table></div>" : '<div class="small muted" style="margin-top:6px">' + wfEsc(wf("noApprovals")) + "</div>") + "</section>";
  const runsTable = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + wfEsc(wf("runsL")) + "</b>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + wfEsc(wf("nameL")) + "</th><th>" + wfEsc(wf("pickRecord")) + "</th><th>" + wfEsc(wf("dateL")) +
    "</th><th>" + wfEsc(wf("st_done")) + "</th><th>" + wfEsc(wf("stepsL")) + "</th><th></th></tr></thead><tbody>" +
    (runs.length ? runs.map(wfRunRow).join("") : '<tr><td colspan="6" class="muted small">' + wfEsc(wf("noRuns")) + "</td></tr>") + "</tbody></table></div></section>";
  return head + builder + list + inbox + runsTable + '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + wfEsc(wf("ceiling")) + "</span></div>";
}

function wfVal(sel) { const el = document.querySelector(sel); return el ? el.value : ""; }
function wfCapture() {
  if (!UI.wfDraft) return;
  const n = wfVal("#wfName"); if (n || wfVal("#wfName") === "") UI.wfDraft.name = n;
  const t2 = wfVal("#wfTarget"); if (t2) UI.wfDraft.target = t2;
  const oe = wfVal("#wfOnError"); if (oe) UI.wfDraft.onError = oe;
  const sk = wfVal("#wfSched");
  if (sk) UI.wfDraft.sched = { kind: sk, time: wfVal("#wfSchedTime") || "09:00", days: Number(wfVal("#wfSchedDays")) || 2, lastRun: (UI.wfDraft.sched && UI.wfDraft.sched.lastRun) || "" };
}
document.addEventListener("change", function (e) {
  if (e.target && e.target.id === "wfKind") { wfCapture(); UI.wfKind = e.target.value; renderPage(); }
});
document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el || String(el.dataset.act).indexOf("wf-") !== 0) return;
  const act = el.dataset.act;
  e.preventDefault();
  if (act === "wf-new") { UI.wfDraft = { id: "", name: "", target: "customers", onError: "stop", sched: { kind: "none", time: "09:00", days: 2, lastRun: "" }, steps: [] }; UI.wfKind = "task"; renderPage(); return; }
  if (act === "wf-cancel") { UI.wfDraft = null; renderPage(); return; }
  if (act === "wf-add-step") {
    wfCapture();
    const s = WFX.emptyStep(UI.wfKind || "task");
    s.title = wfVal("#wfTitle"); s.owner = wfVal("#wfOwner"); s.text = wfVal("#wfText"); s.field = wfVal("#wfField"); s.value = wfVal("#wfValue");
    s.who = wfVal("#wfWho");
    s.cond = { field: wfVal("#wfCondField"), op: wfVal("#wfCondOp") || "eq", value: wfVal("#wfCondValue") };
    if (!UI.wfDraft) UI.wfDraft = { id: "", name: "", target: "customers", onError: "stop", sched: { kind: "none", time: "09:00", days: 2, lastRun: "" }, steps: [] };
    UI.wfDraft.steps.push(s);
    renderPage(); return;
  }
  if (act === "wf-rm-step") { wfCapture(); if (UI.wfDraft) UI.wfDraft.steps.splice(Number(el.dataset.i), 1); renderPage(); return; }
  if (act === "wf-save") {
    const d = UI.wfDraft;
    if (!d) return;
    d.name = wfVal("#wfName"); d.target = wfVal("#wfTarget"); d.onError = wfVal("#wfOnError");
    const problems = WFX.validate(d);
    if (problems.length) { toast(wf("r_" + (problems[0].code || "kind")), "err"); return; }
    const sched = d.sched && d.sched.kind !== "none" ? { kind: d.sched.kind, time: d.sched.time, days: Number(d.sched.days) || 2, lastRun: d.sched.lastRun || "" } : null;
    if (!WFX.schedOk(sched)) { toast(wf("schedBad"), "err"); return; }
    if (d.id) { const old = wfDefs().find((x) => x.id === d.id); if (old) Object.assign(old, { name: d.name, target: d.target, onError: d.onError, steps: d.steps, sched: sched }); }
    else { d.id = "wf_" + Date.now().toString(36); wfDefs().push({ id: d.id, name: d.name, target: d.target, onError: d.onError, steps: d.steps, sched: sched }); }
    DB.flush(); UI.wfDraft = null; toast(wf("saved"), "ok"); renderPage(); return;
  }
  if (act === "wf-edit") {
    const d = wfDefs().find((x) => x.id === el.dataset.id);
    if (d) { UI.wfDraft = { id: d.id, name: d.name, target: d.target, onError: d.onError, sched: d.sched ? JSON.parse(JSON.stringify(d.sched)) : { kind: "none", time: "09:00", days: 2, lastRun: "" }, steps: JSON.parse(JSON.stringify(d.steps || [])) }; UI.wfKind = "task"; }
    renderPage(); return;
  }
  if (act === "wf-del") {
    const id = el.dataset.id;
    DB.data.workflows = wfDefs().filter((x) => x.id !== id);
    DB.data.wfRuns = wfRuns().filter((r) => r.defId !== id);
    DB.flush(); toast(wf("removed"), "ok"); renderPage(); return;
  }
  if (act === "wf-run") {
    const d = wfDefs().find((x) => x.id === el.dataset.id);
    if (!d) return;
    const recId = wfVal("#wfRec_" + d.id);
    const rec = (DB.data[d.target] || []).find((r) => r.id === recId);
    if (!rec) { toast(wf("pickRecord"), "err"); return; }
    const run = WFX.run(d, rec, todayISO());
    wfApply(run);
    const all = wfRuns(); all.push(run); DB.data.wfRuns = all.slice(-100);
    DB.flush(); toast(wf("ran"), "ok"); renderPage(); return;
  }
  if (act === "wf-approve" || act === "wf-reject") {
    const run = wfRuns().find((r) => r.id === el.dataset.run);
    const d = wfDefs().find((x) => x.id === (run && run.defId));
    if (!run || !d) return;
    WFX.decide(d, run, Number(el.dataset.i), act === "wf-approve", "me", todayISO());
    wfApply(run);
    DB.flush(); toast(wf("dec"), "ok"); renderPage(); return;
  }
  if (act === "wf-retry") {
    const run = wfRuns().find((r) => r.id === el.dataset.run);
    const d = wfDefs().find((x) => x.id === (run && run.defId));
    if (!run || !d) return;
    const res = WFX.retry(d, run, Number(el.dataset.i));
    if (res.ok) wfApply(run);
    DB.flush(); toast(res.ok ? wf("retried") : wf(res.reason === "already-done" ? "noRetryDone" : "noRetry"), res.ok ? "ok" : "err"); renderPage(); return;
  }
});
