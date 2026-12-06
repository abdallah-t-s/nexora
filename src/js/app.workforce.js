/* ==========================================================================
   Module 5.7 on screen - the agent workforce.
   The judgement lives in awx.js, which the node tests run too. This file draws
   the request box, the lead agent's one report, and the permission each agent
   runs under. Nothing here computes a business figure.
   ========================================================================== */
if (typeof I18N !== "undefined") {
  const AWF_NOTE = {
    ar: "فريق من ١٣ وكيل متخصص على الجهاز: وكيل رئيسي بيقرا طلبك ويوزّعه على الوكلاء اللي يخصوه، وكل وكيل بيحسب من سجلاتك (الفواتير، الفرص، الحضور، الإجراءات والتشغيلات، المشروعات، أوامر الشراء، مهامك الشخصية) ويرجّع نتيجة معاها الرقم اللي طلّعها، ومصنّفة: حقيقة من سجلاتك، أو تقدير، أو اقتراح. كل وكيل ليه صلاحية تحددها: يشتغل ويقترح، أو يقرا بس، أو يتوقف — واللي بيتوقف بيتقال في التقرير بدل ما يختفي. الاقتراح مابيتنفّذش لوحده: بيتحوّل مهمة لما إنت تدوس، وكل تشغيل بيتسجل في سجل التدقيق. الحد الحقيقي: مفيش تشغيل في الخلفية ولا وكيل بيصحى لوحده، والوكلاء اللي محتاجين بيانات من برّه أو موديل لغوي بيقولوا كده على الشاشة — التشغيل المستقل في الخلفية محتاج سيرفر.",
    en: "A team of 13 specialised agents on this device: a lead agent reads your request, hands it to the agents it belongs to, and each agent computes from your own records (invoices, opportunities, attendance, procedures and runs, projects, purchase orders, your personal tasks) and returns a result with the number behind it, labelled as a fact from your records, an estimate, or a suggestion. Every agent has a permission you set: work and propose, read only, or stopped - and a stopped agent is named in the report instead of quietly disappearing. A suggestion never acts on its own: it becomes a task when you press the button, and every run is written to the audit trail. The real ceiling: there is no background execution and no agent that wakes on its own, and the agents that need outside data or a language model say so on the screen - autonomous background work needs a server."
  };
  Object.keys(AWF_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.workforce"] = AWF_NOTE[lang]; });
}

const AWF_T = {
  wfTitle: ["فريق الوكلاء", "Agent workforce"],
  wfSub: ["طلب واحد، وكيل رئيسي يوزّعه على المتخصصين، وتقرير واحد بالنتائج والأرقام.", "One request, a lead agent that hands it to the specialists, and one report with the findings and their figures."],
  wfReq: ["اكتب طلبك", "Your request"],
  wfReqPh: ["مثال: راجع المالية والمبيعات، وإيه اللي متأخر؟", "For example: check finance and sales, and what is late?"],
  wfRun: ["وزّع الطلب", "Distribute the request"],
  wfAll: ["شغّل كل الوكلاء", "Run every agent"],
  wfReport: ["تقرير الوكيل الرئيسي", "The lead agent's report"],
  wfNoReport: ["لسه مفيش تشغيل. اكتب طلبك واضغط «وزّع الطلب»، أو شغّل كل الوكلاء.", "Nothing has run yet. Write your request and press \"Distribute the request\", or run every agent."],
  wfNoRoute: ["مفيش وكيل متخصص في الطلب ده. جرّب كلمة زي: مالية، مبيعات، تسويق، موارد بشرية، تشغيل، مشروعات، بحث، استراتيجية، بيانات، دعم، مشتريات، شخصي، تحسين.", "No specialist agent covers that request. Try a word such as: finance, sales, marketing, HR, operations, projects, research, strategy, data, support, procurement, personal, optimization."],
  wfRan: ["وكيل اشتغل", "agents ran"],
  wfFound: ["نتيجة", "findings"],
  wfSevere: ["منها خطيرة", "of them severe"],
  wfKindFact: ["حقيقة من سجلاتك", "fact from your records"],
  wfKindEst: ["تقدير", "estimate"],
  wfKindSugg: ["اقتراح", "suggestion"],
  wfFacts: ["حقائق", "facts"],
  wfEstimates: ["تقديرات", "estimates"],
  wfSuggestions: ["اقتراحات", "suggestions"],
  wfMakeTask: ["حوّلها مهمة", "Make it a task"],
  wfTaskMade: ["اتعملت مهمة", "Task created"],
  wfDone: ["اتعملت", "Created"],
  wfRefused: ["الدور الحالي مش مسموحله بالكتابة.", "The current role is not allowed to write."],
  wfNodata: ["مفيش سجلات للقراءة عند الوكيل ده.", "This agent has no records to read."],
  wfBlocked: ["وكلاء متوقفين (مش هيشتغلوا): ", "Agents stopped (they will not run): "],
  wfPermTitle: ["صلاحيات الوكلاء", "Agent permissions"],
  wfPermHint: ["«يشتغل» يقرا ويقترح، «يقرا بس» يقرا من غير ما يقترح إجراء، «متوقف» مابيشتغلش خالص.", "\"Work\" reads and proposes, \"read only\" reads without proposing an action, \"stopped\" does not run at all."],
  wfPermOn: ["يشتغل", "Work"],
  wfPermRead: ["يقرا بس", "Read only"],
  wfPermOff: ["متوقف", "Stopped"],
  wfReads: ["بيقرا", "Reads"],
  wfAgentCol: ["الوكيل", "Agent"],
  wfLevelCol: ["الصلاحية", "Permission"],
  wfLog: ["آخر تشغيل", "Last run"],
  wfLogLine: ["{at} — طلب: «{q}» — {n} وكيل، {f} نتيجة.", "{at} — request: \"{q}\" — {n} agents, {f} findings."],
  wfCeiling: ["كل وكيل بيحسب من سجلاتك على الجهاز، ومفيش وكيل بيكتب كلام من عنده ولا بينفّذ حاجة لوحده. اللي بيحتاج سيرفر: تشغيل مستقل في الخلفية، وبيانات من برّه المنصة، وموديل لغوي بيكتب بنفسه.", "Every agent computes from your records on this device; no agent writes prose of its own and none acts on its own. What needs a server: autonomous background execution, data from outside the platform, and a language model that writes by itself."],
  /* the thirteen names, in the specification's own order */
  "ag.finance": ["وكيل المالية", "Financial agent"],
  "ag.sales": ["وكيل المبيعات", "Sales agent"],
  "ag.marketing": ["وكيل التسويق", "Marketing agent"],
  "ag.hr": ["وكيل الموارد البشرية", "HR agent"],
  "ag.operations": ["وكيل العمليات", "Operations agent"],
  "ag.projectmanager": ["وكيل إدارة المشروعات", "Project manager agent"],
  "ag.research": ["وكيل البحث", "Research agent"],
  "ag.strategy": ["وكيل الاستراتيجية", "Strategy agent"],
  "ag.dataanalyst": ["وكيل تحليل البيانات", "Data analyst agent"],
  "ag.support": ["وكيل دعم العملاء", "Customer support agent"],
  "ag.procurement": ["وكيل المشتريات", "Procurement agent"],
  "ag.productivity": ["وكيل الإنتاجية الشخصية", "Personal productivity agent"],
  "ag.optimization": ["وكيل التحسين", "Optimization agent"],
  /* what each agent is allowed to read, named on the permission card */
  "rd.finance": ["الفواتير والمصاريف", "invoices and expenses"],
  "rd.sales": ["الفرص", "opportunities"],
  "rd.marketing": ["الفرص والعملاء", "opportunities and customers"],
  "rd.hr": ["الموظفين والحضور والإجازات", "employees, attendance and leave"],
  "rd.operations": ["الإجراءات والتشغيلات", "procedures and runs"],
  "rd.projectmanager": ["المشروعات والمهام", "projects and tasks"],
  "rd.research": ["الملاحظات والمستندات والعقود", "notes, documents and contracts"],
  "rd.strategy": ["الفواتير والمشروعات", "invoices and projects"],
  "rd.dataanalyst": ["كل المجموعات الأساسية", "the main collections"],
  "rd.support": ["المهام والعملاء والفواتير", "tasks, customers and invoices"],
  "rd.procurement": ["أوامر الشراء والمخزون", "purchase orders and inventory"],
  "rd.productivity": ["مهامك الشخصية ومواعيدك", "your personal tasks and appointments"],
  "rd.optimization": ["المهام المفتوحة", "open tasks"],
  /* the honest ceiling of the agents that reach outside the platform */
  "out.marketing": ["الحد الحقيقي: مصاريف الحملات ونسبة إسناد كل قناة محتاجين بيانات من برّه المنصة — الوكيل بيحكم على المصادر المسجّلة عندك بس.", "The real ceiling: campaign spend and per-channel attribution need data from outside the platform - this agent judges the sources recorded on your device only."],
  "out.research": ["الحد الحقيقي: البحث في مصادر خارجية (الويب أو قواعد بيانات مدفوعة) محتاج سيرفر — الوكيل بيدوّر في سجلاتك إنت بس.", "The real ceiling: searching outside sources (the web or paid databases) needs a server - this agent searches your own records only."],
  "out.strategy": ["الحد الحقيقي: بيانات السوق والمنافسين من برّه محتاجة سيرفر — الأرقام هنا من سجلاتك.", "The real ceiling: market and competitor data live outside and need a server - the figures here come from your own records."],
  /* one sentence per finding, each carrying the figure that fired it */
  "f.fin_overdue": ["{figure} فاتورة متأخرة بقيمة {value} — أكبرها عند {customer}", "{figure} overdue invoices worth {value} - the largest is with {customer}"],
  "f.fin_chase": ["تحصيل أكبر فاتورة متأخرة: {number} عند {customer} بمبلغ {figure}", "Chase the largest overdue invoice: {number} with {customer}, {figure}"],
  "f.fin_collection": ["نسبة التحصيل {figure}% — محصّل {paid} من {invoiced}", "Collection rate {figure}% - {paid} collected of {invoiced}"],
  "f.fin_month_change": ["إيراد {month}: {now} مقابل {prev} الشهر اللي فات (الفرق {figure})", "Revenue for {month}: {now} against {prev} last month (change {figure})"],
  "f.fin_spend": ["مصاريف {month}: {figure}", "Spending for {month}: {figure}"],
  "f.sal_pipeline": ["{count} فرصة مفتوحة بوزن {figure} من أصل {gross}", "{count} open opportunities weighted at {figure} out of {gross}"],
  "f.sal_stale": ["{figure} فرصة فات ميعاد قرارها بقيمة {value}", "{figure} opportunities are past their decision date, worth {value}"],
  "f.sal_winrate": ["نسبة الفوز {figure}% ({won} من {decided})", "Win rate {figure}% ({won} of {decided})"],
  "f.sal_nohistory": ["{figure} صفقة محسومة فقط — مش كفاية لحساب نسبة فوز", "Only {figure} decided deals - not enough history for a win rate"],
  "f.mkt_best_source": ["أفضل مصدر: {source} — {figure} مكسوب من {leads} فرصة", "Best source: {source} - {figure} won from {leads} opportunities"],
  "f.mkt_dead_source": ["{source}: {figure} فرصة بدون أي كسب", "{source}: {figure} opportunities and no win"],
  "f.mkt_focus": ["اقتراح: ركّز على {source} — {leads} فرصة بقيمة {figure}", "Suggestion: concentrate on {source} - {leads} opportunities worth {figure}"],
  "f.hr_leaves_pending": ["{figure} طلب إجازة مستني قرار", "{figure} leave requests are waiting for a decision"],
  "f.hr_late": ["{figure} تأخير في {days} يوم حضور ({rate}%)", "{figure} late arrivals across {days} attendance days ({rate}%)"],
  "f.hr_no_checkout": ["{figure} يوم حضور بدون تسجيل انصراف", "{figure} attendance days with no check-out"],
  "f.hr_headcount": ["{figure} موظف على {depts} أقسام", "{figure} employees across {depts} departments"],
  "f.ops_defects": ["نسبة العيوب {figure}% ({defects} من {units} وحدة)", "Defect rate {figure}% ({defects} of {units} units)"],
  "f.ops_bottleneck": ["الاختناق: مرحلة «{stage}» شايلة {figure}% من الوقت ({minutes} دقيقة مقابل {standard} معياري)", "Bottleneck: \"{stage}\" carries {figure}% of the time ({minutes} minutes against a standard of {standard})"],
  "f.ops_over_standard": ["وقت فعلي {actual} دقيقة مقابل معياري {standard} (الفرق {figure})", "Actual time {actual} minutes against a standard of {standard} (gap {figure})"],
  "f.prj_late": ["{figure} مشروع متأخر — أقدمها «{name}» متأخر {days} يوم", "{figure} late projects - the oldest, \"{name}\", is {days} days late"],
  "f.prj_risk": ["{figure} مشروع بحالة «معرّض للخطر»", "{figure} projects are marked at risk"],
  "f.prj_over_budget": ["{figure} مشروع فوق ميزانيته — «{name}» بزيادة {over}", "{figure} projects are over budget - \"{name}\" is {over} over"],
  "f.prj_due_week": ["{figure} مهمة مستحقة خلال ٧ أيام", "{figure} tasks are due within seven days"],
  "f.res_hits": ["{figure} سجل عندك فيه كلام عن الموضوع — أقربها «{top}» ({terms})", "{figure} of your records mention this - the closest is \"{top}\" ({terms})"],
  "f.res_no_hits": ["مفيش سجل عندك فيه «{terms}»", "None of your records mention \"{terms}\""],
  "f.str_concentration": ["أكبر عميل ({customer}) شايل {figure}% من الإيراد (HHI {hhi})", "The largest customer ({customer}) carries {figure}% of revenue (HHI {hhi})"],
  "f.str_diversify": ["اقتراح: قلّل الاعتماد على {customer} ({figure}%)", "Suggestion: reduce the dependence on {customer} ({figure}%)"],
  "f.str_growth": ["الإيراد {now} مقابل {prev} الشهر اللي فات ({figure}%)", "Revenue {now} against {prev} last month ({figure}%)"],
  "f.an_counts": ["{figure} سجل في {collections} مجموعات", "{figure} records across {collections} collections"],
  "f.an_gaps": ["{figure} سجل ناقص ({field} — {n} منهم)", "{figure} records with a missing field ({field} - {n} of them)"],
  "f.an_dupes": ["{figure} اسم عميل مكرر — «{name}»", "{figure} duplicated customer names - \"{name}\""],
  "f.sup_aging": ["{figure} مهمة عميل مفتوحة بقالها أكتر من ٣٠ يوم (أقدمها {days} يوم)", "{figure} open customer tasks are more than 30 days old (the oldest is {days} days)"],
  "f.sup_churn": ["تقدير: {figure} عميل عنده متأخرات وشغل مفتوح — أكبرها {customer} ({owed} و{tasks} مهمة)", "Estimate: {figure} customers have overdue money and open work - the largest is {customer} ({owed} and {tasks} tasks)"],
  "f.sup_followup": ["اقتراح: كلّم {customer} بخصوص {figure}", "Suggestion: call {customer} about {figure}"],
  "f.prc_open_orders": ["{figure} أمر شراء مفتوح بكمية متبقية {outstanding}", "{figure} open purchase orders with {outstanding} still outstanding"],
  "f.prc_late": ["{figure} توريد متأخر — {supplier} متأخر {days} يوم", "{figure} late deliveries - {supplier} is {days} days late"],
  "f.prc_below_reorder": ["{figure} صنف عند حد إعادة الطلب أو تحته — «{item}» باقي {qty} والحد {reorder}", "{figure} items are at or below their reorder point - \"{item}\" is down to {qty} against a reorder point of {reorder}"],
  "f.prc_reorder": ["اقتراح: أمر شراء لـ«{item}» بكمية {figure} من {supplier}", "Suggestion: order {figure} of \"{item}\" from {supplier}"],
  "f.pro_overdue": ["{figure} مهمة شخصية متأخرة — أقربها «{title}»", "{figure} personal tasks are overdue - the first is \"{title}\""],
  "f.pro_today": ["{figure} مهمة شخصية مستحقة النهارده", "{figure} personal tasks are due today"],
  "f.pro_open": ["{figure} مهمة شخصية مفتوحة", "{figure} personal tasks are open"],
  "f.opt_load": ["أعلى حمل عند {who}: {figure} من {people} أشخاص", "The heaviest load is {who} at {figure} across {people} people"],
  "f.opt_move": ["اقتراح: انقل {figure} مهمة من {from} إلى {to} (فرق الحمل {gap})", "Suggestion: move {figure} tasks from {from} to {to} (the load gap is {gap})"]
};
function wfL(k, vars) {
  const v = AWF_T[k];
  let s = v ? (APP.lang === "ar" ? v[0] : v[1]) : k;
  if (vars) Object.keys(vars).forEach(function (x) { s = s.split("{" + x + "}").join(String(vars[x])); });
  return s;
}
function wfNum(n) { return (Math.round(Number(n || 0) * 100) / 100).toLocaleString("en-US"); }
function wfPerms() { return (DB.data && DB.data.agentPerms && typeof DB.data.agentPerms === "object") ? DB.data.agentPerms : {}; }
function wfCtx() {
  return { data: (DB.data || {}), personal: (DB.personal || {}), today: new Date().toISOString().slice(0, 10), now: new Date().toISOString() };
}
function wfToday() { return new Date().toISOString().slice(0, 10); }

/* the name of a record dropped into a sentence must not drag the surrounding
   words with it: isolate it so the English line keeps its order */
function wfIsolate(params) {
  const out = Object.assign({}, params);
  ["customer", "item", "supplier", "name", "stage", "from", "to", "source", "top", "who", "title", "number", "field", "terms"].forEach(function (k) {
    if (typeof out[k] === "string" && out[k]) out[k] = "\u2068" + out[k] + "\u2069";
  });
  return out;
}
function wfSentence(f) {
  const params = wfIsolate(Object.assign({}, f.params, { figure: wfNum(f.figure) }));
  /* a figure dropped into an Arabic sentence must keep its own direction: a minus
     sign at the end of "82,500-" reads as a different number, so every number and
     every month is isolated left-to-right */
  ["value", "gross", "paid", "invoiced", "now", "prev", "minutes", "standard", "actual", "over", "owed", "outstanding", "qty", "reorder", "gap", "days", "rate", "hhi", "people", "leads", "won", "decided", "tasks", "count"].forEach(function (k) {
    if (params[k] != null && params[k] !== "") params[k] = "\u2066" + wfNum(params[k]) + "\u2069";
  });
  /* a month and a field name are text, not quantities: formatting them as numbers
     turned "2026-12" into NaN on the screen */
  ["month", "field"].forEach(function (k) {
    if (params[k] != null && params[k] !== "") params[k] = "\u2066" + String(params[k]) + "\u2069";
  });
  params.figure = "\u2066" + params.figure + "\u2069";
  return wfL("f." + f.code, params);
}
function wfKindBadge(kind) {
  if (kind === "fact") return '<span class="badge b-cyan">' + esc(wfL("wfKindFact")) + "</span>";
  if (kind === "estimate") return '<span class="badge b-amber">' + esc(wfL("wfKindEst")) + "</span>";
  return '<span class="badge b-muted">' + esc(wfL("wfKindSugg")) + "</span>";
}

function wfSummary(r) {
  const s = r.summary;
  return '<div class="kpis">' +
    kpi(wfL("wfRan"), wfNum(s.ran)) +
    kpi(wfL("wfFound"), wfNum(s.findings), wfL("wfSevere") + " " + wfNum(s.severe)) +
    kpi(wfL("wfFacts"), wfNum(s.facts)) +
    kpi(wfL("wfEstimates"), wfNum(s.estimates)) +
    kpi(wfL("wfSuggestions"), wfNum(s.suggestions)) +
    "</div>";
}

function wfAgentCard(r) {
  const name = wfL("ag." + r.id);
  const done = (UI.wfDone || {});
  let body;
  if (r.status === "nodata") body = '<div class="small muted" style="margin-top:6px">' + esc(wfL("wfNodata")) + "</div>";
  else if (!r.findings.length) body = '<div class="small muted" style="margin-top:6px">' + esc(L("الوكيل قرا السجلات ومفيش حاجة محتاجة تدخل.", "The agent read the records and found nothing that needs attention.")) + "</div>";
  else {
    body = r.findings.map(function (f) {
      const key = r.id + ":" + f.code;
      const act = (f.action && r.mayAct && !done[key])
        ? '<button class="btn btn-ghost btn-sm" data-act="wf-task" data-agent="' + esc(r.id) + '" data-code="' + esc(f.code) + '" data-title="' + esc(f.action.title || "") + '" data-title-en="' + esc(f.action.titleEn || "") + '">' + esc(wfL("wfMakeTask")) + "</button>"
        : (f.action && done[key] ? '<span class="small muted">' + esc(wfL("wfDone")) + "</span>" : (f.action && !r.mayAct ? '<span class="small muted">' + esc(wfL("wfPermRead")) + "</span>" : ""));
      return '<div class="row-between" style="gap:10px;margin-top:10px;align-items:flex-start;flex-wrap:wrap">' +
        '<div style="flex:1;min-width:240px">' + wfKindBadge(f.kind) + " " +
        '<span style="margin-inline-start:6px">' + esc(wfSentence(f)) + "</span></div>" + act + "</div>";
    }).join("");
  }
  const level = r.level === "on" ? wfL("wfPermOn") : r.level === "read" ? wfL("wfPermRead") : wfL("wfPermOff");
  const outside = r.outside ? '<div class="small muted" style="margin-top:10px">' + esc(wfL("out." + r.id)) + "</div>" : "";
  return '<section class="card" style="margin-top:14px"><div class="row-between" style="gap:10px;align-items:center;flex-wrap:wrap">' +
    '<div class="card-title" style="margin:0">' + esc(name) + '</div>' +
    '<div class="small muted">' + esc(wfL("wfLevelCol")) + ": " + esc(level) + " · " + esc(wfL("wfReads")) + ": " + esc(wfL("rd." + r.id)) + "</div></div>" +
    body + outside + "</section>";
}

function wfReportCard(r) {
  const blocked = r.summary.blocked && r.summary.blocked.length
    ? '<div class="small muted" style="margin-top:10px">' + esc(wfL("wfBlocked")) + esc(r.summary.blocked.map(function (id) { return wfL("ag." + id); }).join(" · ")) + "</div>"
    : "";
  const head = '<div class="page-head" style="margin-bottom:0"><div><h2 style="margin:0">' + esc(wfL("wfReport")) + '</h2><p class="sub">' + esc("«" + (r.request || wfL("wfAll")) + "»") + "</p></div></div>";
  if (!r.routed) return '<section class="card" style="margin-top:14px">' + head + '<div class="note warn" style="margin-top:10px">' + icon("info", 16) + "<span>" + esc(wfL("wfNoRoute")) + "</span></div>" + blocked + "</section>";
  return '<section class="card" style="margin-top:14px">' + head + wfSummary(r) +
    r.agents.map(wfAgentCard).join("") + blocked + "</section>";
}

function wfPermCard() {
  const perms = wfPerms();
  const rows = AWX.AGENTS.map(function (a) {
    const lvl = AWX.permits(perms, a.id);
    const sel = '<select class="input" data-act="wf-perm" data-id="' + esc(a.id) + '" aria-label="' + esc(wfL("wfLevelCol") + " — " + wfL("ag." + a.id)) + '" style="max-width:170px">' +
      ["on", "read", "off"].map(function (k) {
        const label = k === "on" ? wfL("wfPermOn") : k === "read" ? wfL("wfPermRead") : wfL("wfPermOff");
        return '<option value="' + k + '"' + (lvl === k ? " selected" : "") + ">" + esc(label) + "</option>";
      }).join("") + "</select>";
    return '<tr><td>' + esc(wfL("ag." + a.id)) + '</td><td class="small muted">' + esc(wfL("rd." + a.id)) + "</td><td>" + sel + "</td></tr>";
  }).join("");
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(wfL("wfPermTitle")) + "</div>" +
    '<div class="small muted" style="margin-top:6px">' + esc(wfL("wfPermHint")) + "</div>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="table"><thead><tr><th>' + esc(wfL("wfAgentCol")) + "</th><th>" + esc(wfL("wfReads")) + "</th><th>" + esc(wfL("wfLevelCol")) + "</th></tr></thead><tbody>" + rows + "</tbody></table></div></section>";
}

function viewWorkforce() {
  const head = '<div class="page-head"><div><h1>' + esc(wfL("wfTitle")) + '</h1><p class="sub">' + esc(wfL("wfSub")) + "</p></div>" +
    '<div class="page-actions">' + badge(wfNum(AWX.AGENTS.length) + " " + L("وكيل", "agents"), "b-cyan") + "</div></div>";
  const box = '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(wfL("wfReq")) + "</div>" +
    '<div class="row-between" style="gap:10px;margin-top:10px;align-items:flex-end;flex-wrap:wrap">' +
    '<div style="flex:1;min-width:240px"><input class="input" id="wfReq" aria-label="' + esc(wfL("wfReq")) + '" placeholder="' + esc(wfL("wfReqPh")) + '" value="' + esc(UI.wfReq || "") + '"></div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" data-act="wf-run">' + esc(wfL("wfRun")) + "</button>" +
    '<button class="btn btn-ghost" data-act="wf-all">' + esc(wfL("wfAll")) + "</button></div></div></section>";
  const last = UI.wfLast
    ? '<div class="small muted" style="margin-top:10px">' + esc(wfL("wfLog")) + ": " + esc(wfL("wfLogLine", { at: String(UI.wfLast.at || "").slice(0, 16).replace("T", " "), q: (UI.wfLast.request || wfL("wfAll")).slice(0, 60), n: UI.wfLast.summary.ran, f: UI.wfLast.summary.findings })) + "</div>"
    : "";
  const report = UI.wfReport ? wfReportCard(UI.wfReport) : '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(wfL("wfReport")) + '</div><div class="small muted" style="margin-top:6px">' + esc(wfL("wfNoReport")) + "</div>" + last + "</section>";
  const ceiling = '<div class="note warn" style="margin-top:14px">' + icon("info", 16) + "<span>" + esc(wfL("wfCeiling")) + "</span></div>";
  return head + box + report + wfPermCard() + ceiling;
}

/* ------------------------------- the lead agent runs --------------------- */
function wfRun(request) {
  const r = AWX.coordinate(request, wfCtx(), wfPerms());
  UI.wfReport = r;
  UI.wfReq = request;
  UI.wfDone = UI.wfDone || {};
  UI.wfLast = { at: new Date().toISOString(), request: r.request, summary: r.summary };
  if (typeof DB.audit === "function") DB.audit("workforce.run", "agents", r.summary.routed + "", (r.request || "all").slice(0, 60) + " | " + r.summary.ran + " agents, " + r.summary.findings + " findings");
  if (typeof DB.flush === "function") DB.flush();
  renderPage();
}

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  const act = String(el.dataset.act || "");
  if (act === "wf-run") {
    e.preventDefault();
    const input = document.getElementById("wfReq");
    wfRun(input ? input.value : (UI.wfReq || ""));
    return;
  }
  if (act === "wf-all") {
    e.preventDefault();
    wfRun("");
    return;
  }
  if (act !== "wf-task") return;
  e.preventDefault();
  if (typeof DB.allow === "function" && !DB.allow("write")) { toast(wfL("wfRefused"), "err"); return; }
  const title = APP.lang === "ar" ? (el.dataset.title || "") : (el.dataset.titleEn || el.dataset.title || "");
  const rec = Store.add("tasks", {
    id: uid("tsk"), title: title, due: wfToday(), status: "todo",
    priority: "high", desc: wfL("ag." + el.dataset.agent) + " (5.7)"
  });
  if (!rec) { toast(wfL("wfRefused"), "err"); return; }
  if (typeof DB.audit === "function") DB.audit("agent.action", "tasks", rec.id, String(el.dataset.agent || "") + ":" + String(el.dataset.code || ""));
  if (typeof DB.flush === "function") DB.flush();
  UI.wfDone = UI.wfDone || {};
  UI.wfDone[String(el.dataset.agent) + ":" + String(el.dataset.code)] = 1;
  toast(wfL("wfTaskMade"), "ok");
  renderPage();
});

document.addEventListener("change", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act='wf-perm']") : null;
  if (!el) return;
  const id = String(el.dataset.id || "");
  if (!AWX.byId[id]) return;
  const v = String(el.value || "on");
  if (AWX.LEVELS.indexOf(v) === -1) return;
  if (typeof DB.allow === "function" && !DB.allow("write")) { toast(wfL("wfRefused"), "err"); renderPage(); return; }
  if (!DB.data.agentPerms || typeof DB.data.agentPerms !== "object") DB.data.agentPerms = {};
  DB.data.agentPerms[id] = v;
  if (typeof DB.audit === "function") DB.audit("agent.permission", "agents", id, v);
  if (typeof DB.flush === "function") DB.flush();
  renderPage();
});
