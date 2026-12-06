/* The module note travels with this bundle instead of the core dictionary. */
if (typeof I18N !== "undefined") {
  const NX_NOTE = { ar: "إجراءات تشغيلية بخطواتها وزمن معياري لكل خطوة، وتشغيلات مسجلة بعدد الوحدات والعيوب والدقائق الفعلية، وكل رقم محسوب من السجلين: الاختناق ونصيبه، الزمن للوحدة، نسبة العيوب، الفعلي مقابل المعياري، والساعات المستهلكة، مع اقتراحات تحسين كل واحدة معاها الرقم اللي شغّلها. قراءة مباشرة من الماكينات أو الحساسات وكشف اختناق من أنظمة خارجية وبيانات جودة من الموردين محتاجين سيرفر، والشاشة بتقول كده.", en: "Documented procedures with a standard time per step, recorded runs with units, defects and actual minutes, and every figure computed from those two records: the bottleneck and its share, time per unit, defect rate, actual against standard and hours used, with improvement suggestions that each carry the number that fired them. Live machine or sensor feeds, bottleneck mining from outside systems and supplier quality data need a server, and the screen says so." };
  Object.keys(NX_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.operations"] = NX_NOTE[lang]; });
}
/* ==========================================================================
   NEXORA operations screen (module 4.9, own bundle assets/app.operations.js).
   The rules live in opsx.js. This file documents procedures, records what each
   run actually took, and shows the bottleneck, the time per unit, the defect
   rate, actual against standard, and the improvements the numbers support.
   Live machine telemetry and outside process-mining feeds need a server and are
   named as missing here, not faked.
   ========================================================================== */
const OPS_T = {
  title: ["إدارة العمليات", "Operations"],
  sub: ["سجّل إجراءاتك التشغيلية بخطواتها والزمن المعياري لكل خطوة، وبعدها سجّل كل تشغيل: عدد الوحدات والعيوب والوقت الفعلي لكل خطوة. كل رقم على الشاشة محسوب من السجلين دول.", "Document your procedures with their steps and the standard time for each one, then record every run: units, defects and the actual minutes per step. Every figure here is computed from those two records."],
  procsL: ["الإجراءات", "Procedures"],
  runsL: ["التشغيلات", "Runs"],
  unitsL: ["الوحدات", "Units"],
  perUnitL: ["دقيقة/وحدة", "min per unit"],
  defectsL: ["نسبة العيوب", "Defect rate"],
  hoursL: ["ساعات مستهلكة", "Hours used"],
  bottleneckL: ["نقاط الاختناق", "Bottlenecks"],
  newProc: ["إجراء جديد", "New procedure"],
  pickProc: ["اختار إجراءً من القائمة عشان تشوف خطواته واختناقه.", "Pick a procedure from the list to see its steps and its bottleneck."],
  stepsL: ["الخطوات", "Steps"],
  stepL: ["الخطوة", "Step"],
  targetL: ["المعياري", "Standard"],
  actualL: ["الفعلي", "Actual"],
  shareL: ["النصيب", "Share"],
  standardL: ["الزمن المعياري للوحدة", "Standard per unit"],
  actualPerL: ["الفعلي للوحدة", "Actual per unit"],
  varianceL: ["الفرق عن المعياري", "Against standard"],
  faster: ["أسرع من المعياري", "faster than standard"],
  slower: ["أبطأ من المعياري", "slower than standard"],
  suggL: ["تحسينات مقترحة", "Suggested improvements"],
  noSugg: ["مفيش حاجة اتخطت الحدود المحسوبة. الأرقام كلها جوّا الحد.", "Nothing crosses a computed threshold. Every figure is inside its limit."],
  addRun: ["سجّل تشغيل", "Record a run"],
  dateL: ["التاريخ", "Date"],
  qtyL: ["عدد الوحدات", "Units"],
  defectL: ["العيوب", "Defects"],
  defPerStep: ["معيب في الخطوة", "Defective in step"],
  stageMinL: ["دقائق كل خطوة", "Minutes per step"],
  runOk: ["تم تسجيل التشغيل", "Run recorded"],
  runDel: ["اتمسح التشغيل", "Run deleted"],
  needProc: ["سجّل إجراءً الأول، وبعدها سجّل تشغيله.", "Record a procedure first, then record its runs."],
  needSteps: ["الإجراء ده مفيهوش خطوات، فضيف خطواته عشان الوقت الفعلي يتسجل.", "This procedure has no steps, so add them to record actual time per step."],
  emptyP: ["مفيش إجراءات متسجلة.", "No procedures recorded yet."],
  emptyR: ["مفيش تشغيلات متسجلة.", "No runs recorded yet."],
  perUnitNote: ["الزمن المعياري والفعلي لكل وحدة (مش لإجمالي التشغيل).", "Standard and actual time are per unit, not per run."],
  stdShort: ["دقيقة معيارية", "min standard"],
  longestL: ["أطول خطوة", "Longest step"],
  areaNone: ["من غير مجال", "No area"],
  ceiling: ["اللي محتاج سيرفر: قراءة مباشرة من الماكينات أو الحساسات، وبيانات جودة من الموردين (محتاجة سجلات موردين). اللي هنا حقيقي: الإجراءات الموثقة، والتشغيلات، وفحص الجودة خطوة بخطوة، وكل حساب فوقهم على الجهاز.", "Needs a server: a live feed from machines or sensors, and supplier quality data (that needs supplier records). What is here is real: the documented procedures, the runs, the step-by-step quality check, and every figure computed from them on the device."],
  s_noSteps: ["الإجراء مفيهوش خطوات متسجلة.", "The procedure has no recorded steps."],
  s_untested: ["الإجراء ده متسجل من غير أي تشغيل، فمفيش قياس فعلي عليه.", "This procedure has no runs, so there is nothing measured about it yet."],
  s_noUnits: ["كل التشغيلات المسجلة من غير وحدات، فمفيش زمن للوحدة.", "Every recorded run has zero units, so there is no time per unit."],
  s_noTargets: ["الخطوات من غير زمن معياري، فمفيش مقارنة معيارية.", "The steps carry no standard time, so there is nothing to compare against."],
  s_bottleneck: ["خطوة واحدة بتاخد نصيب كبير من الوقت: ركّز عليها الأول.", "One step takes a large share of the time: work on it first."],
  s_slow: ["الزمن الفعلي أعلى من المعياري. راجع المعيار أو الخطوة الأبطأ.", "Actual time is above standard. Review the standard or the slowest step."],
  s_fast: ["الفعلي أسرع من المعياري بفارق كبير، فالمعياري نفسه محتاج مراجعة.", "Actual time is far below the standard, so the standard itself needs a review."],
  s_quality: ["نسبة العيوب فوق ٥٪. افحص سبب العيب قبل زيادة السرعة.", "The defect rate is above 5%. Find the cause before pushing speed."],
  s_qualityWatch: ["نسبة العيوب بين ٢٪ و٥٪، فمحتاجة متابعة.", "The defect rate is between 2% and 5%, so it needs watching."],
  s_capacity: ["الإنتاجية الفعلية أقل من المعيارية بنسبة محسوبة.", "Actual throughput is below the standard rate by the share shown."]
};
function ops(k) { const v = OPS_T[k]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : k; }
/* Fixed decimals with thousands separators, in Latin digits: a figure that reads the
   same in both languages and can be copied into a spreadsheet. */
function opsNum(n, d) {
  const s = (Number(n) || 0).toFixed(d || 0).split(".");
  s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return s.join(".");
}
function opsBand(rate) { const b = OPSX.qualityBand(rate); return b === "bad" ? "var(--danger)" : b === "watch" ? "var(--warn)" : "var(--ok)"; }

/* The procedure form is the platform's own form, registered from this bundle so
   the core bundle does not carry the operations module's fields. */
if (typeof SCHEMAS !== "undefined" && !SCHEMAS.procedures) {
  SCHEMAS.procedures = { coll: "procedures", prefix: "prc", titleKey: "ops.newProc", fields: [
    { k: "name", labelAr: "اسم الإجراء", label: "Procedure name", type: "text", req: true },
    { k: "area", labelAr: "المجال", label: "Area", type: "text" },
    { k: "stepsText", labelAr: "الخطوات (سطر لكل خطوة: الاسم: الدقائق)", label: "Steps (one per line: name: minutes)", type: "textarea" }
  ] };
}

function opsProcOptions(sel) {
  const procs = DB.data.procedures || [];
  return procs.map((p) => '<option value="' + esc(p.id) + '"' + (p.id === sel ? " selected" : "") + ">" + esc(p.name || "") + "</option>").join("");
}

function opsRunForm() {
  const procs = DB.data.procedures || [];
  if (!procs.length) return '<div class="note">' + icon("info", 15) + "<span>" + esc(ops("needProc")) + "</span></div>";
  const sel = procs.some((p) => p.id === UI.opsSel) ? UI.opsSel : procs[0].id;
  const proc = procs.find((p) => p.id === sel);
  const steps = OPSX.steps(proc);
  const perStep = steps.length ? steps.map((s, i) =>
    '<div class="field" style="min-width:150px"><label>' + esc(s.name) + " (" + esc(ops("targetL")) + " " + esc(opsNum(s.targetMin, 0)) + ")</label>" +
    '<div class="row" style="gap:6px"><input class="input" id="opsS' + i + '" type="number" step="any" min="0" aria-label="' + esc(s.name + " · " + ops("stageMinL")) + '" value="' + esc(String(s.targetMin || 0)) + '" title="' + esc(ops("stageMinL")) + '" style="max-width:90px">' +
    '<input class="input" id="opsQ' + i + '" type="number" step="1" min="0" value="0" title="' + esc(ops("defPerStep")) + '" aria-label="' + esc(ops("defPerStep")) + '" style="max-width:80px"></div></div>').join("") : "";
  return '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(ops("addRun")) + "</b>" +
    '<div class="grid g2" style="gap:12px;margin-top:10px">' +
    '<div class="field"><label>' + esc(ops("procsL")) + '</label><select class="select" id="opsProc" data-act="ops-pick" aria-label="' + esc(ops("procsL")) + '">' + opsProcOptions(sel) + "</select></div>" +
    '<div class="field"><label>' + esc(ops("dateL")) + '</label><input class="input" id="opsDate" type="date" aria-label="' + esc(ops("dateL")) + '" value="' + esc(todayISO()) + '"></div>' +
    '<div class="field"><label>' + esc(ops("qtyL")) + '</label><input class="input" id="opsQty" type="number" step="1" min="0" value="1" aria-label="' + esc(ops("qtyL")) + '"></div>' +
    (steps.length ? "" : '<div class="field"><label>' + esc(ops("defectL")) + '</label><input class="input" id="opsDef" type="number" step="1" min="0" value="0" aria-label="' + esc(ops("defectL")) + '"></div>') +
    "</div>" +
    (steps.length ? '<div style="margin-top:10px"><div class="small muted" style="margin-bottom:6px">' + esc(ops("stageMinL")) + "</div>" +
      '<div class="row" style="gap:10px;flex-wrap:wrap">' + perStep + "</div></div>"
      : '<div class="small muted" style="margin-top:10px">' + esc(ops("needSteps")) + "</div>") +
    '<div style="margin-top:12px"><button class="btn btn-primary btn-sm" data-act="ops-run" data-v="' + esc(sel) + '">' + esc(ops("addRun")) + "</button></div></section>";
}

function opsProcPanel(procs, runs) {
  const sel = procs.some((p) => p.id === UI.opsSel) ? UI.opsSel : (procs[0] ? procs[0].id : "");
  const proc = procs.find((p) => p.id === sel);
  if (!proc) return '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(ops("pickProc")) + "</span></div>";
  const mine = OPSX.runsFor(proc.id, runs);
  const use = OPSX.usableRuns(mine);
  const st = OPSX.stageStats(proc, use);
  const eff = OPSX.efficiency(proc, use);
  const q = OPSX.quality(use);

  const rows = st.rows.length ? st.rows.map((r) =>
    "<tr><td>" + esc(r.name) + (r.bottleneck ? ' <span class="badge" style="color:var(--warn)">' + esc(APP.lang === "ar" ? "اختناق" : "bottleneck") + "</span>" : "") + "</td>" +
    '<td style="text-align:end">' + esc(opsNum(r.targetMin, 0)) + "</td>" +
    '<td style="text-align:end">' + esc(opsNum(r.avgMin, 1)) + "</td>" +
    '<td style="text-align:end">' + esc(opsNum(r.share, 0)) + "%</td>" +
    '<td style="width:140px"><span style="display:block;height:6px;border-radius:3px;background:' + (r.bottleneck ? "var(--warn)" : "var(--cyan)") + ";width:" + Math.max(2, Math.min(100, Math.round(r.share))) + '%"></span></td></tr>').join("")
    : '<tr><td colspan="5" class="muted small">' + esc(ops("s_noSteps")) + "</td></tr>";

  const varLine = eff.measurable
    ? '<div class="row" style="gap:16px;flex-wrap:wrap;margin-top:10px">' +
      '<div class="small"><span class="muted">' + esc(ops("standardL")) + ':</span> <b class="num">' + esc(opsNum(eff.standardPerUnit, 1)) + "</b></div>" +
      '<div class="small"><span class="muted">' + esc(ops("actualPerL")) + ':</span> <b class="num">' + esc(opsNum(eff.actualPerUnit, 1)) + "</b></div>" +
      '<div class="small"><span class="muted">' + esc(ops("varianceL")) + ':</span> <b class="num" style="color:' + (eff.variancePct > 0 ? "var(--warn)" : "var(--ok)") + '">' +
      (eff.variancePct > 0 ? "+" : "") + esc(opsNum(eff.variancePct, 0)) + "% " + esc(eff.variancePct > 0 ? ops("slower") : ops("faster")) + "</b></div>" +
      '<div class="small"><span class="muted">' + esc(ops("defectsL")) + ':</span> <b class="num" style="color:' + opsBand(q.rate) + '">' + esc(opsNum(q.rate, 1)) + "%</b></div></div>"
    : '<div class="small muted" style="margin-top:10px">' + esc(ops(use.length ? "s_noTargets" : "s_untested")) + "</div>";

  const sugg = OPSX.suggestions(proc, use);
  const suggHTML = sugg.length ? sugg.map((s) => {
    /* every inserted value is isolated, so an Arabic step name cannot drag the
       number and its percent to the wrong side of the line in the English screen */
    const detail = s.code === "bottleneck" ? " <bdi>" + esc(s.stage || "") + "</bdi> — <bdi>" + esc(opsNum(s.value, 0)) + "%</bdi>"
      : s.value ? " — <bdi>" + esc(opsNum(s.value, 0)) + "%</bdi>" : "";
    return '<div class="row" style="gap:8px;align-items:flex-start;padding:6px 0"><span style="color:var(--warn);margin-top:2px">' + icon("zap", 14) + "</span><span class=\"small\">" + esc(ops("s_" + s.code)) + "<b>" + detail + "</b></span></div>";
  }).join("") : '<div class="small muted">' + esc(ops("noSugg")) + "</div>";

  return '<section class="card" style="padding:14px;margin-top:14px">' +
    '<div class="row-between" style="gap:10px;align-items:center;flex-wrap:wrap"><b style="font-size:13px">' + esc(proc.name || "") + "</b>" +
    '<span class="small muted">' + esc((proc.area || "") + " · " + use.length + " " + ops("runsL")) + "</span></div>" +
    '<div class="small muted" style="margin-top:10px">' + esc(ops("perUnitNote")) + "</div>" +
    '<div class="table-wrap" style="margin-top:6px"><table class="tbl"><thead><tr><th>' + esc(ops("stepL")) + "</th><th style=\"text-align:end\">" + esc(ops("targetL")) +
    '</th><th style="text-align:end">' + esc(ops("actualL")) + '</th><th style="text-align:end">' + esc(ops("shareL")) + "</th><th></th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
    varLine +
    '<div style="margin-top:14px"><b class="small">' + esc(ops("suggL")) + "</b>" + suggHTML + "</div></section>";
}

function viewOperations() {
  const procs = DB.data.procedures || [];
  const runs = DB.data.opsRuns || [];
  const sum = OPSX.summary(procs, runs);
  const head = '<div class="page-head"><div><h1>' + esc(ops("title")) + '</h1><p class="sub">' + esc(ops("sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="procedures">' + icon("plus", 16) + esc(ops("newProc")) + "</button></div></div>";

  const kpis = '<div class="grid g3" style="gap:12px">' +
    '<div class="kpi"><div class="kpi-label">' + esc(ops("procsL")) + '</div><div class="kpi-val num">' + esc(opsNum(sum.procedures, 0)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(ops("runsL")) + '</div><div class="kpi-val num">' + esc(opsNum(sum.runs, 0)) + '</div><div class="kpi-foot"><span>' + esc(opsNum(sum.units, 0)) + " " + esc(ops("unitsL")) + "</span></div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(ops("perUnitL")) + '</div><div class="kpi-val num">' + esc(opsNum(sum.perUnit, 1)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(ops("defectsL")) + '</div><div class="kpi-val num" style="color:' + opsBand(sum.defectRate) + '">' + esc(opsNum(sum.defectRate, 1)) + "%</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(ops("hoursL")) + '</div><div class="kpi-val num">' + esc(opsNum(sum.hours, 1)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(ops("bottleneckL")) + '</div><div class="kpi-val num">' + esc(opsNum(sum.bottlenecks, 0)) + "</div></div></div>";

  const procCards = procs.length ? '<div class="grid g2" style="gap:12px;margin-top:14px">' + procs.map((p) => {
    const mine = OPSX.usableRuns(OPSX.runsFor(p.id, runs));
    const st = OPSX.stageStats(p, mine);
    const bn = st.bottleneckIndex > -1 ? st.rows[st.bottleneckIndex] : null;
    const on = p.id === (UI.opsSel || (procs[0] || {}).id);
    return '<section class="card" style="padding:14px' + (on ? ";border-color:var(--cyan)" : "") + '">' +
      '<div class="row-between" style="gap:8px;align-items:flex-start"><div><div class="card-title">' + esc(p.name || "") + "</div>" +
      '<div class="card-sub"><bdi>' + esc(p.area || ops("areaNone")) + "</bdi> · <bdi>" + esc(OPSX.steps(p).length + " " + ops("stepsL")) + "</bdi> · <bdi>" + esc(opsNum(OPSX.standardMinutes(p), 0) + " " + ops("stdShort")) + "</bdi></div></div>" +
      '<div class="t-actions"><button class="btn-quiet" data-act="ops-sel" data-id="' + esc(p.id) + '" title="' + esc(ops("stepsL")) + '">' + icon("chevronLeft", 15) + "</button>" + rowActions("procedures", p.id) + "</div></div>" +
      '<div class="small muted" style="margin-top:8px">' + (bn ? "<bdi>" + esc(ops("longestL")) + ": " + esc(opsNum(bn.share, 0)) + "%</bdi> — <bdi>" + esc(bn.name) + "</bdi>" : esc(ops("s_untested"))) + "</div>" +
      "</section>";
  }).join("") + "</div>" : '<div class="note" style="margin-top:14px">' + icon("info", 15) + "<span>" + esc(ops("emptyP")) + "</span></div>";

  const runRows = runs.length ? runs.slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))).slice(0, 40).map((r) => {
    const p = procs.find((x) => x.id === r.procedureId);
    const mins = OPSX.runMinutes(r), q = OPSX.quantity(r);
    return "<tr><td>" + esc(r.date || "") + "</td><td>" + esc(p ? p.name : "—") + '</td><td style="text-align:end">' + esc(opsNum(q, 0)) + "</td>" +
      '<td style="text-align:end">' + esc(opsNum(OPSX.defects(r), 0)) + '</td><td style="text-align:end">' + esc(opsNum(mins, 0)) + "</td>" +
      '<td style="text-align:end">' + esc(q ? opsNum(mins / q, 1) : "—") + '</td><td><button class="btn-quiet" data-act="ops-rdel" data-id="' + esc(r.id) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 15) + "</button></td></tr>";
  }).join("") : '<tr><td colspan="7" class="muted small">' + esc(ops("emptyR")) + "</td></tr>";

  const runsCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(ops("runsL")) + "</b>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(ops("dateL")) + "</th><th>" + esc(ops("procsL")) +
    '</th><th style="text-align:end">' + esc(ops("qtyL")) + '</th><th style="text-align:end">' + esc(ops("defectL")) + '</th><th style="text-align:end">' + esc(APP.lang === "ar" ? "دقائق" : "Minutes") +
    '</th><th style="text-align:end">' + esc(ops("perUnitL")) + "</th><th></th></tr></thead><tbody>" + runRows + "</tbody></table></div></section>";

  const ceiling = '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(ops("ceiling")) + "</span></div>";
  return head + kpis + procCards + opsProcPanel(procs, runs) + runsCard + opsRunForm() + ceiling;
}

document.addEventListener("click", function (e) {
  if (!e.target.closest) return;
  const sel = e.target.closest("[data-act='ops-sel']");
  if (sel) { UI.opsSel = sel.dataset.id; renderPage(); return; }
  const pick = e.target.closest("[data-act='ops-pick']");
  if (pick) return;
  const del = e.target.closest("[data-act='ops-rdel']");
  if (del) {
    if (!DB.allow("delete")) return;
    const id = del.dataset.id;
    confirmDialog(t("common.confirm_delete"), t("common.confirm_delete_q"), function () {
      DB.remove("opsRuns", id);
      toast(ops("runDel"));
      renderPage();
    });
    return;
  }
  const add = e.target.closest("[data-act='ops-run']");
  if (!add) return;
  if (!DB.allow("write")) return;
  const pid = add.dataset.v;
  const proc = (DB.data.procedures || []).find((p) => p.id === pid);
  if (!proc) return;
  const steps = OPSX.steps(proc);
  const stageMin = steps.map((s, i) => {
    const el = document.getElementById("opsS" + i);
    return el ? OPSX.toNumber(el.value) : s.targetMin;
  });
  /* one check per step: the units found defective there, and whether the step passed */
  const checks = steps.map((s, i) => {
    const el = document.getElementById("opsQ" + i);
    const qty = el ? OPSX.toNumber(el.value) : 0;
    return { label: s.name, ok: !(qty > 0), qty: qty };
  });
  const rec = {
    id: uid("run"),
    procedureId: pid,
    date: (document.getElementById("opsDate") || {}).value || todayISO(),
    quantity: OPSX.toNumber((document.getElementById("opsQty") || {}).value),
    defectQty: checks.length ? checks.reduce((a, c) => a + (c.ok ? 0 : c.qty), 0) : OPSX.toNumber((document.getElementById("opsDef") || {}).value),
    stageMin: stageMin
  };
  if (checks.length) rec.checks = checks;
  DB.add("opsRuns", rec);
  toast(ops("runOk"), "ok");
  renderPage();
});
document.addEventListener("change", function (e) {
  const el = e.target.closest ? e.target.closest("[data-act='ops-pick']") : null;
  if (!el) return;
  UI.opsSel = el.value;
  renderPage();
});
