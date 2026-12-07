/* ==========================================================================
   NEXORA process mining screen (module 9.2, own bundle assets/app.mine.js).
   Reads the event log the store keeps for every record write and shows the paths
   that really happened: variants, cycle times, the slowest transitions, rework
   and records that never moved again. The rules live in minex.js. Logs from
   outside systems and a live feed need a server, and the screen says so.
   ========================================================================== */
const MN_T = {
  title: ["التنقيب في العمليات", "Process mining"],
  sub: ["العمليات الحقيقية من سجل الأحداث: المسارات اللي حصلت فعلًا، ونسب كل مسار، وزمن الدورة، وأبطأ انتقال، والخطوات المتكررة، والسجلات اللي ما اتحركتش تاني.", "The real processes from the event log: the paths that actually happened, each one's share, cycle time, the slowest transition, repeated steps, and records that never moved again."],
  eventsL: ["أحداث", "Events"], casesL: ["حالات", "Cases"], variantsL: ["مسارات", "Paths"],
  medianL: ["زمن الدورة الوسيط", "Median cycle time"], reworkL: ["حالات فيها تكرار", "Cases with rework"], stalledL: ["سجلات واقفة", "Stalled records"],
  pathsL: ["المسارات الحقيقية", "Real paths"], pathL: ["المسار", "Path"], shareL: ["النسبة", "Share"], avgL: ["المتوسط", "Average"], countL: ["عدد", "Count"],
  bottleneckL: ["أبطأ الانتقالات", "Slowest transitions"], fromL: ["من", "From"], toL: ["إلى", "To"], waitL: ["متوسط الانتظار", "Average wait"],
  reworkCard: ["التكرار", "Rework"], stalledCard: ["سجلات ما اتحركتش", "Records that never moved"],
  opsL: ["فرص التحسين", "Improvement opportunities"],
  op_bottleneck: ["أبطأ انتقال بين خطوتين هو الأهم للتحسين:", "The slowest transition between two steps is the first thing to fix:"],
  op_rework: ["حالات بترجع تعيد خطوة اتعملت قبل كده.", "Cases that repeat a step they already did."],
  op_stalled: ["سجلات اتكتبت ووقفت، مفيش عليها أي حركة بعد كده.", "Records written and then never touched again."],
  op_variants: ["المسار الأكثر تكرارًا بيغطي من الحالات. الباقي مسارات مختلفة، وده يعني إن الإجراء مش واحد.", "The most common path covers of the cases. The rest are different paths, which means the procedure is not one."],
  noEvents: ["مفيش أحداث متسجلة لسه. السجل بيبدأ يمتلي أول ما تكتب أو تعدّل أي سجل في أي وحدة.", "No events recorded yet. The log fills up as soon as you write or change any record in any module."],
  noRework: ["مفيش تكرار في الحالات المسجلة.", "No repeated steps in the recorded cases."],
  noStalled: ["مفيش سجلات واقفة أكتر من ٧ أيام.", "No records sitting untouched for more than 7 days."],
  noSlow: ["مش كفاية أحداث لقياس الانتظار بين الخطوات.", "Not enough events to measure the wait between steps."],
  hoursL: ["ساعة", "h"], daysL: ["يوم", "day"], minL: ["دقيقة", "min"],
  caseL: ["الحالة", "Case"], stepL: ["خطوة زيادة", "Extra steps"],
  confL: ["مطابقة المسار للإجراء", "Path against the procedure"],
  confSub: ["كل تشغيل لسير عمل مقارن بالخطوات المعرّفة بالترتيب. التشغيل النظيف خلّص كل خطوة زي ما هي معرّفة؛ أي خطوة اتخطت أو فشلت أو مستنية موافقة أو مرفوضة هي انحراف.", "Every workflow run against the steps defined, in order. A clean run finished every step as defined; a step skipped, failed, waiting for approval or rejected is a deviation."],
  confRateL: ["نسبة المطابقة", "Conformance"], cleanL: ["تشغيل نظيف", "Clean runs"], runsL: ["تشغيل", "Runs"],
  devL: ["انحرافات", "Deviations"], confEmpty: ["مفيش تشغيل لسير عمل لسه، فمفيش مطابقة تتحسب.", "No workflow runs yet, so no conformance to compute."],
  noRunsAtAll: ["—", "—"],
  ceiling: ["الحد الحقيقي: ده سجل الجهاز ده (كل إنشاء وتعديل وحذف) زائد أي سجل بتستورده من نظام برّه بملف CSV. اللي محتاج سيرفر: تغذية حية من النظام المصدر بدل ملف، ومقارنة بأكثر من مستخدم في نفس الوقت.", "The real ceiling: this device's own log (every create, update and delete) plus any log you import from another system as a CSV. Needs a server: a live feed from the source system instead of a file, and several people reading the same analysis at once."],
};
function mn(k) { const v = MN_T[k]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : k; }
if (typeof I18N !== "undefined") {
  const MN_NOTE = {
    ar: "العمليات محسوبة من سجل أحداث حقيقي: كل كتابة أو تعديل على أي سجل بيتسجل، وأي سجل CSV من نظام برّه بيتحوّل أحداث في نفس السجل — المسارات ونسبها وزمن الدورة وأبطأ انتقال والتكرار والسجلات الواقفة ومطابقة سير العمل كلهم منه. التغذية الحية من النظام المصدر محتاجة سيرفر.",
    en: "The processes are computed from a real event log: every write or change to any record is recorded, and a CSV log from another system becomes events in the same log - paths and shares, cycle time, the slowest transition, rework, stalled records and workflow conformance all come from it. A live feed from the source system needs a server."
  };
  Object.keys(MN_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.mining"] = MN_NOTE[lang]; });
}
function mnNum(n, d) {
  if (n === null || n === undefined || !isFinite(n)) return "—";
  const s = (Number(n) || 0).toFixed(d || 0).split(".");
  s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return s.join(".");
}
function mnPct(v) { return v === null || v === undefined ? "—" : mnNum(v * 100, 0) + "%"; }
/* A duration in the unit a person reads it in, never a raw millisecond count. */
function mnDur(ms) {
  if (ms === null || ms === undefined || !isFinite(ms)) return "—";
  const m = Math.round(ms / 60000);
  if (m < 60) return mnNum(m, 0) + " " + mn("minL");
  const h = ms / 3600000;
  if (h < 48) return mnNum(h, 1) + " " + mn("hoursL");
  return mnNum(ms / 86400000, 1) + " " + mn("daysL");
}
/* ---- import labels and handlers ---- */
const MN_IMP = {
  impL: ["استيراد سجل من نظام برّه", "Import a log from another system"],
  impSub: ["صدّر من نظامك ملف CSV فيه رقم الحالة والنشاط والوقت (وبالاختياري المسؤول)، وارفعه هنا. الصفوف بتتحوّل أحداث حقيقية في نفس السجل، والمسارات والأوقات بتتحسب منها.", "Export a CSV from your system with the case, the activity and the time (and optionally who did it), and upload it here. The rows become real events in the same log, and the paths and times are computed from them."],
  impRead: ["صفوف مقروءة:", "Rows read:"],
  impSkipped: ["متخطاة:", "Skipped:"],
  impMissing: ["مفيش عمود:", "Missing column:"],
  impAdd: ["ضيف السجل للتحليل", "Add the log to the analysis"],
  impNote: ["الأعمدة المطلوبة: الحالة والنشاط والوقت. أي صف مالوش وقت مقروء بيتعدّى ومتقولش عليه. السجل بيتخزن مع بياناتك وبيتشال تلقائيًا لو زاد عن 2000 حدث.", "Required columns: case, activity and time. A row with no readable time is skipped and counted. The log is stored with your data and trimmed automatically past 2,000 events."],
  impDone: ["السجل اتضاف للتحليل", "Log added to the analysis"]
};
function mni(k) { const v = MN_IMP[k]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : k; }

function mnBar(v, color) {
  return '<span style="display:block;height:6px;border-radius:3px;background:' + (color || "var(--cyan)") + ";width:" + Math.max(2, Math.min(100, Math.round((v || 0) * 100))) + '%"></span>';
}

/* The import card: a CSV export from another system becomes events in the same
   log, so the paths and the times are computed from it like any other record. */
function mnImportCard() {
  const st = UI.mnImport || null;
  const mn = mni;
  const preview = st ? (st.missing && st.missing.length
    ? '<div class="note warn" style="margin-top:10px">' + icon("alert", 14) + "<span>" + esc(mn("impMissing") + " " + st.missing.join(", ")) + "</span></div>"
    : '<div class="small" style="margin-top:10px">' + esc(mn("impRead") + " " + mnNum(st.rows.length, 0) + " · " + mn("impSkipped") + " " + mnNum(st.skipped, 0)) +
      (st.rows.length ? '<div class="table-wrap" style="margin-top:8px"><table class="tbl"><thead><tr><th>' + esc(mn("caseL")) + "</th><th>" + esc(mn("activityL")) +
        "</th><th>" + esc(mn("atL")) + "</th></tr></thead><tbody>" + st.rows.slice(0, 4).map((r) => "<tr><td>" + esc(r.case) + "</td><td>" + esc(r.activity) + "</td><td>" + esc(String(r.at).slice(0, 19).replace("T", " ")) + "</td></tr>").join("") +
        "</tbody></table></div>" : "") + "</div>") : "";
  const canAdd = !!(st && st.rows && st.rows.length && !(st.missing && st.missing.length));
  return card(mn("impL"), mn("impSub"),
    '<input id="mn_file" type="file" accept=".csv,.txt,text/csv,text/plain" class="input" aria-label="' + esc(mn("impL")) + '">' + '<div id="mnPreview">' + preview + "</div>" +
    '<div style="margin-top:10px"><button class="btn btn-primary btn-sm" data-act="mn-import-add"' + (canAdd ? "" : " disabled") + ">" + esc(mn("impAdd")) + "</button></div>" +
    '<div class="small muted" style="margin-top:8px">' + esc(mn("impNote")) + "</div>");
}

function viewMining() {
  const ev = Array.isArray(DB.data.evlog) ? DB.data.evlog : [];
  const s = MINEX.summary(ev, new Date().toISOString());
  const head = '<div class="page-head"><div><h1>' + esc(mn("title")) + '</h1><p class="sub">' + esc(mn("sub")) + "</p></div></div>";
  const imp = mnImportCard();

  if (!s.events) return head + '<div class="note" style="margin-top:14px">' + icon("info", 15) + "<span>" + esc(mn("noEvents")) + "</span></div>" +
    '<div style="margin-top:14px">' + imp + "</div>" +
    '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(mn("ceiling")) + "</span></div>";

  const tiles = '<div class="grid g3" style="gap:12px">' +
    '<div class="kpi"><div class="kpi-label">' + esc(mn("eventsL")) + '</div><div class="kpi-val num">' + esc(mnNum(s.events, 0)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(mn("casesL")) + '</div><div class="kpi-val num">' + esc(mnNum(s.cases, 0)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(mn("variantsL")) + '</div><div class="kpi-val num">' + esc(mnNum(s.variants, 0)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(mn("medianL")) + '</div><div class="kpi-val num">' + esc(mnDur(s.median)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(mn("reworkL")) + '</div><div class="kpi-val num">' + esc(mnNum(s.rework, 0)) + '<span class="small muted"> ' + esc(mnPct(s.reworkShare)) + "</span></div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(mn("stalledL")) + '</div><div class="kpi-val num">' + esc(mnNum(s.stalled, 0)) + "</div></div></div>";

  const varRows = s.topVariants.length ? s.topVariants.map((v) =>
    "<tr><td><bdi>" + esc(v.path) + '</bdi></td><td style="text-align:end">' + esc(mnNum(v.count, 0)) + '</td><td style="width:130px"><span class="small">' + esc(mnPct(v.share)) + "</span>" + mnBar(v.share) +
    '</td><td style="text-align:end">' + esc(mnDur(v.avg)) + '</td><td style="text-align:end">' + esc(mnDur(v.median)) + "</td></tr>").join("")
    : '<tr><td colspan="5" class="muted small">' + esc(mn("noEvents")) + "</td></tr>";
  const varCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(mn("pathsL")) + "</b>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(mn("pathL")) + '</th><th style="text-align:end">' + esc(mn("countL")) +
    "</th><th>" + esc(mn("shareL")) + '</th><th style="text-align:end">' + esc(mn("avgL")) + '</th><th style="text-align:end">' + esc(mn("medianL")) + "</th></tr></thead><tbody>" + varRows + "</tbody></table></div></section>";

  const slowRows = s.slowest.length ? s.slowest.map((t2) =>
    "<tr><td><bdi>" + esc(t2.from) + '</bdi></td><td><bdi>' + esc(t2.to) + '</bdi></td><td style="text-align:end">' + esc(mnNum(t2.count, 0)) + '</td><td style="text-align:end">' + esc(mnDur(t2.avg)) + "</td></tr>").join("")
    : '<tr><td colspan="4" class="muted small">' + esc(mn("noSlow")) + "</td></tr>";
  const slowCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(mn("bottleneckL")) + "</b>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(mn("fromL")) + "</th><th>" + esc(mn("toL")) +
    '</th><th style="text-align:end">' + esc(mn("countL")) + '</th><th style="text-align:end">' + esc(mn("waitL")) + "</th></tr></thead><tbody>" + slowRows + "</tbody></table></div></section>";

  const rw = s.reworkList.slice(0, 10);
  const rwRows = rw.length ? rw.map((r) => "<tr><td><bdi>" + esc(r.coll + " · " + r.id) + '</bdi></td><td style="text-align:end">' + esc(mnNum(r.extra, 0)) + '</td><td><bdi class="small muted">' + esc(r.path) + "</bdi></td></tr>").join("")
    : '<tr><td colspan="3" class="muted small">' + esc(mn("noRework")) + "</td></tr>";
  const st = s.stalledList.slice(0, 10);
  const stRows = st.length ? st.map((r) => "<tr><td><bdi>" + esc(r.coll + " · " + r.id) + '</bdi></td><td style="text-align:end">' + esc(mnNum(r.days, 0)) + "</td></tr>").join("")
    : '<tr><td colspan="2" class="muted small">' + esc(mn("noStalled")) + "</td></tr>";
  const sideCard = '<div class="grid g2" style="gap:12px;margin-top:14px">' +
    '<section class="card" style="padding:14px"><b style="font-size:13px">' + esc(mn("reworkCard")) + '</b><div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(mn("caseL")) + '</th><th style="text-align:end">' + esc(mn("stepL")) + "</th><th></th></tr></thead><tbody>" + rwRows + "</tbody></table></div></section>" +
    '<section class="card" style="padding:14px"><b style="font-size:13px">' + esc(mn("stalledCard")) + '</b><div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(mn("caseL")) + '</th><th style="text-align:end">' + esc(mn("daysL")) + "</th></tr></thead><tbody>" + stRows + "</tbody></table></div></section></div>";

  const conf = MINEX.conformance(DB.data.wfRuns || [], DB.data.workflows || []);
  const confRows = conf.list.length ? conf.list.map((c) =>
    "<tr><td><bdi>" + esc(c.name || c.id) + '</bdi></td><td style="text-align:end">' + esc(mnNum(c.runs, 0)) + '</td><td style="text-align:end">' + esc(mnNum(c.clean, 0)) +
    '</td><td style="width:130px"><span class="small">' + esc(mnPct(c.rate)) + "</span>" + mnBar(c.rate, c.rate === 1 ? "var(--ok)" : "var(--warn)") +
    '</td><td style="text-align:end">' + esc(mnNum(c.skipped, 0)) + '</td><td style="text-align:end">' + esc(mnNum(c.failed, 0)) +
    '</td><td style="text-align:end">' + esc(mnNum(c.waiting, 0)) + '</td><td style="text-align:end">' + esc(mnNum(c.rejected, 0)) + "</td></tr>").join("")
    : '<tr><td colspan="8" class="muted small">' + esc(mn("confEmpty")) + "</td></tr>";
  const confCard = '<section class="card" style="padding:14px;margin-top:14px"><div class="row-between" style="gap:10px;flex-wrap:wrap;align-items:baseline"><b style="font-size:13px">' + esc(mn("confL")) + "</b>" +
    '<span class="small muted">' + esc(conf.total ? mn("confRateL") + ": " + mnPct(conf.rate) + " · " + conf.clean + "/" + conf.total : "") + "</span></div>" +
    '<p class="small" style="margin:8px 0 0;color:var(--text-soft)">' + esc(mn("confSub")) + "</p>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(mn("nameL")) + '</th><th style="text-align:end">' + esc(mn("runsL")) +
    '</th><th style="text-align:end">' + esc(mn("cleanL")) + "</th><th>" + esc(mn("confRateL")) + '</th><th style="text-align:end">' + esc(mn("st_skipped")) +
    '</th><th style="text-align:end">' + esc(mn("st_failed")) + '</th><th style="text-align:end">' + esc(mn("st_waiting")) + '</th><th style="text-align:end">' + esc(mn("st_rejected")) + "</th></tr></thead><tbody>" + confRows + "</tbody></table></div></section>";

  const ops = s.ops.length ? s.ops.map((o) => {
    let txt = mn("op_" + o.code);
    if (o.code === "bottleneck") txt += " " + esc(o.from) + " › " + esc(o.to) + " — " + mnDur(o.ms);
    if (o.code === "rework") txt += " " + mnNum(o.n, 0) + " (" + mnPct(o.share) + ")";
    if (o.code === "stalled") txt += " " + mnNum(o.n, 0);
    if (o.code === "variants") txt = txt.replace("من الحالات", mnPct(o.top) + " " + (APP.lang === "ar" ? "من الحالات" : "of the cases"));
    return '<div class="row" style="gap:8px;align-items:flex-start;padding:6px 0"><span style="color:var(--warn);margin-top:2px">' + icon("zap", 14) + '</span><span class="small">' + txt + "</span></div>";
  }).join("") : '<div class="small muted">' + esc(mn("noSlow")) + "</div>";
  const opsCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(mn("opsL")) + "</b>" + ops + "</section>";

  return head + tiles + imp + varCard + confCard + slowCard + sideCard + opsCard + '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(mn("ceiling")) + "</span></div>";
}

/* --------------------------- external log import --------------------------- */
document.addEventListener("change", function (e) {
  if (!e.target || e.target.id !== "mn_file") return;
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  trackRead(readFileText(f).then(function (txt) {
    UI.mnImport = MINEX.parseCSV(txt);
    renderPage();
  }).catch(function () { UI.mnImport = { rows: [], skipped: 0, missing: ["case", "activity", "at"] }; renderPage(); }));
});
document.addEventListener("click", function (e) {
  const add = e.target && e.target.closest ? e.target.closest("[data-act='mn-import-add']") : null;
  if (!add) return;
  if (!DB.allow("write")) return;
  const st = UI.mnImport;
  if (!st || !st.rows || !st.rows.length) return;
  const ev = Array.isArray(DB.data.evlog) ? DB.data.evlog : [];
  DB.data.evlog = ev.concat(MINEX.importEvents(st.rows)).slice(-2000);
  DB.save();
  UI.mnImport = null;
  toast(mni("impDone"), "ok");
  renderPage();
});
