/* ==========================================================================
   NEXORA events and webhooks screen (module 7.4, own bundle assets/app.events.js).
   The event log comes from the change log the store already keeps, with a chained
   fingerprint so a hand-edited log shows up. Endpoints, rules, an outbox with
   retry and backoff, an inbound receiver and a local test receiver are all real
   and run on this device. An outbound HTTP call and calls from outside systems
   need a server: the screen says so on every attempt instead of pretending, and
   API.deliverWebhook() is the seam. The rules live in evtx.js.
   ========================================================================== */
const EV_T = {
  title: ["الأحداث والويب هوكس", "Events & webhooks"],
  sub: ["كل تغيير في بياناتك بيتسجل كحدث مكتوب (نوعه، وسجل، وبصمة مربوطة بالحدث اللي قبله). تقدر تعمل نقاط نهاية بقواعد، وتشوف طابور الإرسال ومحاولاته، وتستقبل حدث من برّه، وتشغّل سير عمل على حدث.", "Every change in your data is recorded as a typed event (its type, its record, and a fingerprint chained to the one before it). You can add endpoints with filters, watch the outbox and its attempts, receive an inbound event, and start a workflow from an event."],
  queue: ["جهّز إرسال للأحداث الجديدة", "Queue new events"],
  verify: ["افحص السلسلة", "Verify the chain"],
  verifyOk: ["السلسلة سليمة: كل بصمة مطابقة للحدث اللي قبلها.", "Chain intact: every fingerprint matches the event before it."],
  verifyBad: ["السلسلة مكسورة عند الحدث رقم", "Chain broken at event"],
  logL: ["سجل الأحداث", "Event log"],
  seqL: ["#", "#"], timeL: ["الوقت", "Time"], typeL: ["النوع", "Type"], refL: ["السجل", "Record"], fpL: ["البصمة", "Fingerprint"],
  filterL: ["الوحدة", "Module"], allM: ["كل الوحدات", "All modules"],
  logEmpty: ["مفيش أحداث مسجلة لسه. أي إضافة أو تعديل أو حذف في أي وحدة بيتسجل هنا تلقائيًا.", "No events recorded yet. Any create, edit or delete anywhere in the platform lands here automatically."],
  epsL: ["نقاط النهاية", "Endpoints"],
  epNew: ["نقطة نهاية جديدة", "New endpoint"],
  epName: ["الاسم", "Name"], epUrl: ["العنوان (https)", "URL (https)"], epSecret: ["المفتاح السري للتوقيع", "Signing secret"],
  epModule: ["أحداث أي وحدة", "Events from"], epAction: ["نوع الحركة", "Action"],
  save: ["احفظ", "Save"], cancel: ["إلغاء", "Cancel"], del: ["حذف", "Delete"],
  epsEmpty: ["مفيش نقاط نهاية. أضف واحدة، وحدد الوحدة والحركة اللي تهمك.", "No endpoints yet. Add one and choose the module and action you care about."],
  h_ok: ["شغالة", "Healthy"], h_waiting: ["في الطابور", "Waiting"], h_failing: ["بتفشل", "Failing"], h_idle: ["مستنية أحداث", "Idle"],
  tryL: ["جرّب إرسال", "Attempt delivery"], localL: ["المستقبل المحلي", "Local receiver"],
  localOk: ["المستقبل المحلي استلم الحدث وتوقيعه سليم.", "The local receiver accepted the event and its signature is valid."],
  localBad: ["المستقبل المحلي رفض الحدث", "The local receiver refused the event"],
  needServer: ["الإرسال بيخرج فعلًا من المتصفح لنقطة النهاية اللي ظبطتها. لو النقطة مش سامحة للأصل ده (CORS) أو مش https، المحاولة بتتسجل فاشلة بالخطأ الحقيقي زي ما رجع.", "The request really goes out from this browser to the endpoint you configured. If the endpoint does not allow this origin (CORS) or is not https, the attempt is recorded as failed with the real error that came back."],
  rulesL: ["قواعد تشغيل", "Trigger rules"],
  ruleNew: ["قاعدة جديدة", "New rule"],
  ruleName: ["اسم القاعدة", "Rule name"], ruleEp: ["على نقطة النهاية", "On endpoint"], ruleWf: ["تشغّل سير عمل", "Run workflow"],
  fireL: ["شغّل دلوقتي", "Fire now"], rulesEmpty: ["مفيش قواعد. القاعدة بتربط حدث بنقطة نهاية بسير عمل بيبدأ لما الحدث ييجي.", "No rules yet. A rule ties an event to an endpoint and to a workflow that starts when the event arrives."],
  noWf: ["مفيش سير عمل بالاسم ده. اعمله من شاشة سير العمل الأول.", "No workflow with that name. Create one on the Workflow screen first."],
  noRec: ["مفيش سجل يشغّل عليه السير ده.", "That workflow has no record to run on."],
  needWf: ["محرك سير العمل لسه بيتحمّل، جرّب تاني.", "The workflow engine is still loading, try again."],
  outboxL: ["طابور الإرسال", "Outbox"],
  obEmpty: ["الطابور فاضي. اضغط «جهّز إرسال للأحداث الجديدة» بعد ما تضيف نقطة نهاية.", "The outbox is empty. Press \"Queue new events\" after adding an endpoint."],
  st_queued: ["مستني", "Queued"], st_retrying: ["بيعيد", "Retrying"], st_delivered: ["اتسلّم", "Delivered"], st_failed: ["وقف", "Parked"],
  attemptsL: ["المحاولات", "Attempts"], nextL: ["الجاي", "Next try"], errL: ["آخر خطأ", "Last error"],
  retryDue: ["جرّب المستحق دلوقتي", "Attempt what is due"],
  inL: ["استقبال حدث", "Receive an event"],
  inHint: ["الصق حدث بصيغة JSON فيها type و id و at (زي finance.invoice.created).", "Paste an event as JSON with a type, an id and an at (like finance.invoice.created)."],
  inRecv: ["استقبل", "Receive"], inOk: ["الحدث مقبول", "Event accepted"], inBad: ["الحدث مرفوض", "Event refused"],
  r_json: ["مش JSON صحيح", "not valid JSON"], r_shape: ["شكله مش حدث", "not an event shape"], r_type: ["النوع لازم يكون وحدة.سجل.حركة", "the type must be module.record.action"],
  r_id: ["ناقص رقم الحدث", "the event id is missing"], r_time: ["الوقت مش مقروء", "the time is not readable"], r_signature: ["التوقيع مش مطابق", "the signature does not match"],
  inEmpty: ["مفيش أحداث واردة لسه.", "No inbound events yet."], routedL: ["قواعد اشتغلت", "rules matched"],
  ceiling: ["الحد الحقيقي: السجل والبصمة والطابور والمحاولات والتوقيع والتحقق حقيقيين على الجهاز ده، والإرسال بيخرج فعلًا من المتصفح بـPOST موقّع ونتيجته الحقيقية هي اللي بتتسجل. اللي محتاج سيرفر: نقطة نهاية تسمح للأصل ده (CORS) وتستقبل الحدث، ونظام عايز يبعت POST للسيرفر من غير متصفح. اللي بقى شغال من غير سيرفر: أي نظام يفتح لينك موقّع، والصفحة بتتحقق من التوقيع بنفس سر النقطة قبل ما تسجّل الحدث.", "The real ceiling: the log, the chain, the outbox, the attempts, signing and verification are real on this device, and the send really leaves this browser as a signed POST with its real outcome recorded. What needs a server: an endpoint that allows this origin (CORS) and accepts the event, and a system that must POST to you needs a server. What now works without one: any system that opens a signed link, and the page checks the signature against the endpoint's own secret before it records the event."],
  sumEvents: ["حدث", "events"], sumTypes: ["نوع", "types"], sumQueued: ["مستني", "waiting"], sumFailed: ["واقف", "stuck"], sumDelivered: ["اتسلّم", "delivered"],
  saved: ["اتحفظ", "Saved"], queuedN: ["حدث اتجهّز للإرسال", "events queued"], delivered: ["اتسلّم للمستقبل المحلي", "delivered to the local receiver"],
  fired: ["القاعدة اشتغلت", "Rule fired"], verified: ["الفحص تم", "Verified"], needEp: ["محتاج اسم وعنوان https ومفتاح ٨ حروف على الأقل.", "Needs a name, an https URL and a secret of 8 characters or more."],
  sigL: ["التوقيع", "Signature"], bodyL: ["الحمولة", "Payload"], onL: ["مفعّلة", "On"], offL: ["متوقفة", "Paused"],
  modL: ["الوحدة", "Module"], actL: ["الحركة", "Action"],
  linkL: ["لينك يفتحه نظام من برّه", "A link an outside system opens"],
  linkHint: ["أي نظام يقدر يفتح لينك (webhook relay، أو cron بيدرّب متصفح، أو لينك في إيميل) يوصّل الحدث للصفحة دي من غير سيرفر. الصفحة بتتحقق من التوقيع بنفس سر النقطة قبل ما تسجّل أي حاجة.", "Any system that can open a URL (a webhook relay, a cron job driving a browser, a link in an email) delivers the event into this page without a server. The page checks the signature with the endpoint's own secret before it records anything."],
  linkMake: ["اعمل لينك لحدث", "Make a link"], linkCopy: ["انسخ اللينك", "Copy the link"],
  linkGot: ["حدث وصل من برّه والتوقيع سليم", "An event arrived from outside, signature valid"],
  linkBad: ["اللينك مرفوض", "The link was refused"], linkNone: ["محتاج نقطة نهاية الأول", "Add an endpoint first"],
  r_endpoint: ["نقطة النهاية مش موجودة هنا", "the endpoint is not here"]
};
if (typeof I18N !== "undefined") {
  const EV_NOTE = {
    ar: "سجل أحداث مبني على التغييرات الحقيقية في بياناتك، ببصمة مربوطة بالحدث اللي قبله فلو حد عدّل السجل بايده يبان. نقاط نهاية بقواعد، وطابور إرسال بعدّاد محاولات وإعادة محاولة بمهل متزايدة، وتوقيع HMAC-SHA256، واستقبال حدث من برّه، وقواعد بتشغّل سير عمل. الإرسال حقيقي من المتصفح لنقطة النهاية اللي إنت ظبطتها، ونتيجته الحقيقية هي اللي بتتسجل. اللي محتاج سيرفر: نظام عايز يبعت POST للسيرفر. اللي بقى شغال من غير سيرفر: أي نظام يفتح لينك موقّع، والصفحة بتتحقق من التوقيع بنفس سر النقطة قبل ما تسجّل الحدث.",
    en: "An event log built from the real changes in your data, with a fingerprint chained to the event before it so a hand-edited log shows. Endpoints with filters, an outbox with attempt counting and backoff, HMAC-SHA256 signing, inbound events, and rules that start workflows. The send is a real request from this browser to the endpoint you configured, and its real outcome is what gets recorded. What needs a server: a system that must POST to you. What now works without one: any system that opens a signed link, with the page checking the signature against the endpoint's own secret before it records the event."
  };
  Object.keys(EV_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.events"] = EV_NOTE[lang]; });
}
function ev(k) { const v = EV_T[k]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : k; }
function evEsc(v) { return esc(String(v === undefined || v === null ? "" : v)); }
function evChip(st) { return '<span class="badge ' + (st === "delivered" ? "b-ok" : st === "failed" ? "b-danger" : st === "retrying" ? "b-warn" : "b-muted") + '">' + evEsc(ev("st_" + st)) + "</span>"; }

function evList(k) { if (!Array.isArray(DB.data[k])) DB.data[k] = []; return DB.data[k]; }
function evEps() { return evList("evtEps"); }
function evRules() { return evList("evtRules"); }
function evBox() { return evList("outbox"); }
function evIns() { return evList("evtIn"); }
function evRecvLog() { return evList("recvLog"); }
function evNewId(p) { return p + "_" + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36); }

/* The screen shows the newest 500 rows of the change log: the whole log can hold 2000,
   and the chain is verified over the same window so the result matches what is on screen. */
function evEvents() { return EVTX.build((DB.data.evlog || []).slice(-500), {}); }
function evEp(id) { return evEps().find(function (e) { return e.id === id; }) || null; }
function evWfName(id) {
  const d = (DB.data.workflows || []).find(function (x) { return x.id === id; });
  return d ? d.name : "";
}

function evSummary() { return EVTX.summary(evEvents(), evBox()); }

function evEndpointCard(ep) {
  const h = EVTX.health(evBox(), [ep])[0];
  const bits = [];
  if (ep.module) bits.push(ev("modL") + ": " + ep.module);
  if (ep.action) bits.push(ev("actL") + ": " + ep.action);
  return '<section class="card" style="padding:14px"><div class="row-between" style="gap:8px;align-items:flex-start"><div>' +
    '<div class="card-title">' + evEsc(ep.name) + '</div><div class="card-sub">' + evEsc(ep.url) + "</div>" +
    '<div class="small muted" style="margin-top:4px">' + evEsc(bits.join(" · ") || ev("allM")) + " · " + evEsc(ev("sigL")) + ": " + evEsc("••••" + String(ep.secret || "").slice(-2)) + "</div></div>" +
    '<div class="row" style="gap:6px;align-items:center"><span class="badge ' + (h.state === "failing" ? "b-danger" : h.state === "waiting" ? "b-warn" : h.state === "ok" ? "b-ok" : "b-muted") + '">' + evEsc(ev("h_" + h.state)) + "</span>" +
    '<button class="btn-quiet" data-act="evt-del-ep" data-id="' + evEsc(ep.id) + '" aria-label="' + evEsc(ev("del")) + '">' + icon("trash", 14) + "</button></div></div>" +
    '<div class="small" style="margin-top:8px">' + evEsc(ev("sumQueued")) + ": " + h.queued + " · " + evEsc(ev("sumFailed")) + ": " + h.failed + " · " + evEsc(ev("sumDelivered")) + ": " + h.delivered +
    (h.lastError ? ' · <span class="muted">' + evEsc(h.lastError) + "</span>" : "") + "</div>" +
    '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" data-act="evt-try-ep" data-id="' + evEsc(ep.id) + '">' + evEsc(ev("tryL")) + "</button>" +
    '<button class="btn btn-ghost btn-sm" data-act="evt-local-ep" data-id="' + evEsc(ep.id) + '">' + evEsc(ev("localL")) + "</button></div></section>";
}

function evEndpointForm() {
  return '<section class="card" style="padding:14px;margin-top:12px"><div class="grid g3" style="gap:10px">' +
    '<label class="small">' + evEsc(ev("epName")) + '<input class="input" id="ev_name" aria-label="' + evEsc(ev("epName")) + '"></label>' +
    '<label class="small">' + evEsc(ev("epUrl")) + '<input class="input" id="ev_url" aria-label="' + evEsc(ev("epUrl")) + '" placeholder="https://example.com/hook"></label>' +
    '<label class="small">' + evEsc(ev("epSecret")) + '<input class="input" id="ev_secret" aria-label="' + evEsc(ev("epSecret")) + '" autocomplete="off"></label>' +
    '<label class="small">' + evEsc(ev("epModule")) + '<select class="input" id="ev_mod"><option value="">' + evEsc(ev("allM")) + "</option>" + Object.keys(EVTX.MODULE_OF).map(function (k) { return EVTX.MODULE_OF[k]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort().map(function (m) { return '<option value="' + evEsc(m) + '">' + evEsc(m) + "</option>"; }).join("") + "</select></label>" +
    '<label class="small">' + evEsc(ev("epAction")) + '<select class="input" id="ev_act"><option value="">*</option><option value="created">created</option><option value="updated">updated</option><option value="deleted">deleted</option></select></label>' +
    "</div><div class=\"row\" style=\"gap:8px;margin-top:12px\"><button class=\"btn btn-primary\" data-act=\"evt-add-ep\">" + evEsc(ev("save")) + '</button><button class="btn btn-ghost" data-act="evt-cancel-ep">' + evEsc(ev("cancel")) + "</button></div></section>";
}

function evRuleCard(r) {
  const ep = evEp(r.epId);
  const bits = [];
  if (r.module) bits.push(r.module);
  if (r.action) bits.push(r.action);
  return '<section class="card" style="padding:14px"><div class="row-between" style="gap:8px;align-items:flex-start"><div>' +
    '<div class="card-title">' + evEsc(r.name) + '</div><div class="card-sub">' + evEsc(bits.join(" · ") || ev("allM")) + " → " + evEsc(ep ? ep.name : "?") + " → " + evEsc(evWfName(r.wfId) || "?") + "</div></div>" +
    '<div class="t-actions"><button class="btn-quiet" data-act="evt-fire" data-id="' + evEsc(r.id) + '" aria-label="' + evEsc(ev("fireL")) + '">' + icon("activity", 14) + "</button>" +
    '<button class="btn-quiet" data-act="evt-del-rule" data-id="' + evEsc(r.id) + '" aria-label="' + evEsc(ev("del")) + '">' + icon("trash", 14) + "</button></div></div></section>";
}

function evRuleForm() {
  const eps = evEps(), wfs = (DB.data.workflows || []);
  if (!eps.length) return "";
  return '<section class="card" style="padding:14px;margin-top:12px"><div class="grid g3" style="gap:10px">' +
    '<label class="small">' + evEsc(ev("ruleName")) + '<input class="input" id="evr_name" aria-label="' + evEsc(ev("ruleName")) + '"></label>' +
    '<label class="small">' + evEsc(ev("ruleEp")) + '<select class="input" id="evr_ep">' + eps.map(function (e) { return '<option value="' + evEsc(e.id) + '">' + evEsc(e.name) + "</option>"; }).join("") + "</select></label>" +
    '<label class="small">' + evEsc(ev("ruleWf")) + '<select class="input" id="evr_wf">' + (wfs.length ? wfs.map(function (w) { return '<option value="' + evEsc(w.id) + '">' + evEsc(w.name) + "</option>"; }).join("") : '<option value="">' + evEsc(ev("noWf")) + "</option>") + "</select></label>" +
    '<label class="small">' + evEsc(ev("modL")) + '<input class="input" id="evr_mod" aria-label="' + evEsc(ev("modL")) + '" placeholder="finance"></label>' +
    "</div><div class=\"row\" style=\"gap:8px;margin-top:12px\"><button class=\"btn btn-primary\" data-act=\"evt-add-rule\">" + evEsc(ev("save")) + '</button><button class="btn btn-ghost" data-act="evt-cancel-rule">' + evEsc(ev("cancel")) + "</button></div></section>";
}

function evEventRows() {
  const mod = UI.evtMod || "";
  const all = evEvents().slice().reverse();
  const list = mod ? all.filter(function (e) { return e.module === mod; }) : all;
  const rows = list.slice(0, 40);
  if (!rows.length) return '<tr><td colspan="5" class="muted small">' + evEsc(ev("logEmpty")) + "</td></tr>";
  return rows.map(function (e) {
    return "<tr><td>" + e.seq + "</td><td><bdi dir=\"ltr\">" + evEsc(String(e.at).replace("T", " ").slice(0, 19)) + "</bdi></td><td><code>" + evEsc(e.type) + '</code></td><td>' + evEsc(e.ref || "-") + '</td><td class="muted"><code>' + evEsc(e.fp) + "</code></td></tr>";
  }).join("");
}

function evOutboxRows() {
  const list = evBox().slice().reverse().slice(0, 30);
  if (!list.length) return '<tr><td colspan="6" class="muted small">' + evEsc(ev("obEmpty")) + "</td></tr>";
  return list.map(function (d) {
    const ep = evEp(d.epId);
    return "<tr><td><code>" + evEsc(d.type) + "</code></td><td>" + evEsc(ep ? ep.name : "?") + "</td><td>" + evChip(d.status) + "</td><td>" + (d.attempts || 0) +
      '</td><td class="small"><bdi dir="ltr">' + evEsc(d.nextAt ? String(d.nextAt).replace("T", " ").slice(0, 16) : "-") + '</bdi></td><td class="small muted">' + evEsc(d.lastError || "") + "</td></tr>";
  }).join("");
}

function evInRows() {
  const list = evIns().slice().reverse().slice(0, 8);
  if (!list.length) return '<tr><td colspan="4" class="muted small">' + evEsc(ev("inEmpty")) + "</td></tr>";
  return list.map(function (x) {
    return "<tr><td><bdi dir=\"ltr\">" + evEsc(String(x.at).replace("T", " ").slice(0, 19)) + "</bdi></td><td>" + (x.ok ? '<span class="badge b-ok">' + evEsc(ev("inOk")) + "</span>" : '<span class="badge b-danger">' + evEsc(ev("inBad")) + "</span>") +
      '</td><td><code>' + evEsc(x.type || "-") + '</code></td><td class="small muted">' + evEsc(x.ok ? (x.routed + " " + ev("routedL")) : ev("r_" + x.reason)) + "</td></tr>";
  }).join("");
}

/* A link that carries an event and its signature is a real arrival: verify it,
   record the outcome, start the rules that match, then take the query out of the
   address bar so a reload cannot deliver the same event twice. */
function evCheckLink() {
  if (UI.evtLinkDone) return;
  const q = String((typeof location !== "undefined" && location.search) || "");
  if (!/(^|[?&])in=/.test(q)) return;
  let seen = "";
  try { seen = sessionStorage.getItem("nexora.evtDone") || ""; } catch (e) { seen = ""; }
  if (seen === q) { UI.evtLinkDone = 1; return; }
  /* the store fills from the browser's database a moment after the first paint, so a
     link that arrives with the page waits for its endpoint instead of refusing it */
  let wantEp = "";
  try { wantEp = decodeURIComponent(EVTX.queryOf(q).ep || ""); } catch (e) { wantEp = ""; }
  const haveEp = evEps().some(function (x) { return x.id === wantEp; });
  if (!haveEp) {
    /* the wait follows the data, not a stopwatch: a link that opens the page has to
       check against the store the page is still loading, and on a slow device a timer
       can run out first and refuse a link that is perfectly valid. The store says when
       it has settled, so the check runs then, and only then is a missing endpoint real. */
    if (typeof DB !== "undefined" && DB && !DB.ready) {
      if (!UI.evtLinkWait) {
        UI.evtLinkWait = 1;
        if (typeof DB.onReady === "function") DB.onReady(function () { UI.evtLinkWait = 0; evCheckLink(); });
        else setTimeout(function () { UI.evtLinkWait = 0; evCheckLink(); }, 200);
      }
      return;
    }
    if (typeof DB === "undefined" || !DB) {
      if (!UI.evtLinkWait) { UI.evtLinkWait = 1; setTimeout(function () { UI.evtLinkWait = 0; evCheckLink(); }, 200); }
      return;
    }
  }
  try { sessionStorage.setItem("nexora.evtDone", q); } catch (e) {}
  UI.evtLinkDone = 1;
  const r = EVTX.fromLink(q, evEps());
  const log = evIns();
  const row = { at: r.ok ? r.event.at : new Date().toISOString(), ok: !!r.ok, reason: r.reason, type: r.ok ? r.event.type : "", routed: 0 };
  if (r.ok) {
    const hits = EVTX.route(r.event, evRules());
    row.routed = hits.length;
    log.push(row);
    DB.data.evtIn = log.slice(-50);
    DB.flush();
    hits.forEach(function (rule) { evFireRule(rule, r.event); });
  } else {
    log.push(row);
    DB.data.evtIn = log.slice(-50);
    DB.flush();
  }
  UI.evtLinkResult = { ok: !!r.ok, reason: r.reason };
  try { history.replaceState(null, "", location.pathname + "#/events"); } catch (e) {}
}

function viewEvents() {
  evCheckLink();
  const sum = evSummary();
  const mods = Object.keys(EVTX.MODULE_OF).map(function (k) { return EVTX.MODULE_OF[k]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort();
  const head = '<div class="page-head"><div><h1>' + evEsc(ev("title")) + '</h1><p class="sub">' + evEsc(ev("sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="evt-queue">' + icon("layers", 15) + evEsc(ev("queue")) + "</button></div></div>";
  const strip = '<div class="grid g4" style="gap:10px;margin-top:4px">' +
    [["sumEvents", sum.events], ["sumTypes", sum.types], ["sumQueued", sum.queued], ["sumFailed", sum.failed]].map(function (x) {
      /* one block, explicitly stacked: a label on one side and its number on the other
         reads as two unrelated items in a right-to-left layout */
      return '<section class="card" style="padding:12px"><div style="display:flex;flex-direction:column;align-items:flex-start;gap:2px"><div class="small muted">' + evEsc(ev(x[0])) + '</div><div style="font-size:20px;font-weight:600">' + x[1] + "</div></div></section>";
    }).join("") + "</div>";
  const log = '<section class="card" style="padding:14px;margin-top:14px"><div class="row-between" style="gap:8px;align-items:center"><b style="font-size:13px">' + evEsc(ev("logL")) + "</b>" +
    '<div class="row" style="gap:8px"><select class="input" id="evt_mod" aria-label="' + evEsc(ev("filterL")) + '" style="max-width:170px"><option value="">' + evEsc(ev("allM")) + "</option>" +
    mods.map(function (m) { return '<option value="' + evEsc(m) + '"' + (UI.evtMod === m ? " selected" : "") + ">" + evEsc(m) + "</option>"; }).join("") + "</select>" +
    '<button class="btn btn-ghost btn-sm" data-act="evt-verify">' + evEsc(ev("verify")) + "</button></div></div>" +
    (UI.evtVerify ? '<div class="small" style="margin-top:8px">' + (UI.evtVerify.ok ? '<span class="badge b-ok">' + evEsc(ev("verifyOk")) + "</span>" : '<span class="badge b-danger">' + evEsc(ev("verifyBad")) + " #" + UI.evtVerify.at + "</span>") + "</div>" : "") +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + evEsc(ev("seqL")) + "</th><th>" + evEsc(ev("timeL")) + "</th><th>" + evEsc(ev("typeL")) + "</th><th>" + evEsc(ev("refL")) + "</th><th>" + evEsc(ev("fpL")) + "</th></tr></thead><tbody>" +
    evEventRows() + "</tbody></table></div></section>";
  const eps = evEps();
  const epsCard = '<section class="card" style="padding:14px;margin-top:14px"><div class="row-between" style="align-items:center"><b style="font-size:13px">' + evEsc(ev("epsL")) + "</b>" +
    '<button class="btn btn-ghost btn-sm" data-act="evt-new-ep">' + icon("plus", 14) + evEsc(ev("epNew")) + "</button></div>" +
    (UI.evtEpDraft ? evEndpointForm() : "") +
    (eps.length ? '<div class="grid g2" style="gap:12px;margin-top:12px">' + eps.map(evEndpointCard).join("") + "</div>" : '<div class="small muted" style="margin-top:8px">' + evEsc(ev("epsEmpty")) + "</div>") + "</section>";
  const rules = evRules();
  const rulesCard = '<section class="card" style="padding:14px;margin-top:14px"><div class="row-between" style="align-items:center"><b style="font-size:13px">' + evEsc(ev("rulesL")) + "</b>" +
    (eps.length ? '<button class="btn btn-ghost btn-sm" data-act="evt-new-rule">' + icon("plus", 14) + evEsc(ev("ruleNew")) + "</button>" : "") + "</div>" +
    (UI.evtRuleDraft ? evRuleForm() : "") +
    (rules.length ? '<div class="grid g2" style="gap:12px;margin-top:12px">' + rules.map(evRuleCard).join("") + "</div>" : '<div class="small muted" style="margin-top:8px">' + evEsc(ev("rulesEmpty")) + "</div>") + "</section>";
  const outbox = '<section class="card" style="padding:14px;margin-top:14px"><div class="row-between" style="align-items:center"><b style="font-size:13px">' + evEsc(ev("outboxL")) + "</b>" +
    '<button class="btn btn-ghost btn-sm" data-act="evt-try-due">' + evEsc(ev("retryDue")) + "</button></div>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + evEsc(ev("typeL")) + "</th><th>" + evEsc(ev("ruleEp")) + "</th><th>" + evEsc(ev("st_queued")) + "</th><th>" + evEsc(ev("attemptsL")) + "</th><th>" + evEsc(ev("nextL")) + "</th><th>" + evEsc(ev("errL")) + "</th></tr></thead><tbody>" +
    evOutboxRows() + "</tbody></table></div></section>";
  const inbound = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + evEsc(ev("inL")) + '</b><div class="small muted" style="margin:6px 0 8px">' + evEsc(ev("inHint")) + "</div>" +
    '<div class="row" style="gap:8px;margin:2px 0 10px;flex-wrap:wrap;align-items:center">' +
      (eps.length ? '<select class="input" id="ev_link_ep" aria-label="' + evEsc(ev("linkL")) + '" style="max-width:240px">' + eps.map(function (x) { return '<option value="' + evEsc(x.id) + '">' + evEsc(x.name) + "</option>"; }).join("") + "</select>" : '<span class="small muted">' + evEsc(ev("linkNone")) + "</span>") +
      (eps.length ? '<button class="btn btn-ghost btn-sm" data-act="evt-link">' + evEsc(ev("linkMake")) + "</button>" : "") + "</div>" +
    (UI.evtLink ? '<div class="small muted" style="margin-bottom:6px">' + evEsc(ev("linkHint")) + "</div>" +
      '<input class="input" id="ev_link" readonly value="' + evEsc(UI.evtLink) + '" aria-label="' + evEsc(ev("linkL")) + '" style="font-family:ui-monospace,monospace;font-size:11px">' +
      '<div class="row" style="gap:8px;margin:8px 0 10px"><button class="btn btn-ghost btn-sm" data-act="evt-link-copy">' + evEsc(ev("linkCopy")) + "</button></div>" : "") +
    (UI.evtLinkResult ? '<div class="small" style="margin-bottom:8px">' + (UI.evtLinkResult.ok ? '<span class="badge b-ok">' + evEsc(ev("linkGot")) + "</span>" : '<span class="badge b-danger">' + evEsc(ev("linkBad")) + " · " + evEsc(ev("r_" + UI.evtLinkResult.reason)) + "</span>") + "</div>" : "") +
    '<textarea class="input" id="ev_in" rows="3" aria-label="' + evEsc(ev("inL")) + '" style="font-family:ui-monospace,monospace;font-size:12px">' + evEsc(UI.evtIn || "") + "</textarea>" +
    '<div class="row" style="gap:8px;margin-top:10px"><button class="btn btn-primary btn-sm" data-act="evt-recv">' + evEsc(ev("inRecv")) + "</button>" +
    (UI.evtInResult ? '<span class="small">' + (UI.evtInResult.ok ? '<span class="badge b-ok">' + evEsc(ev("inOk")) + " · " + UI.evtInResult.routed + " " + evEsc(ev("routedL")) + "</span>" : '<span class="badge b-danger">' + evEsc(ev("inBad")) + " · " + evEsc(ev("r_" + UI.evtInResult.reason)) + "</span>") + "</span>" : "") + "</div>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + evEsc(ev("timeL")) + "</th><th>" + evEsc(ev("inOk")) + "</th><th>" + evEsc(ev("typeL")) + "</th><th></th></tr></thead><tbody>" + evInRows() + "</tbody></table></div></section>";
  return head + strip + log + epsCard + rulesCard + outbox + inbound + '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + evEsc(ev("ceiling")) + "</span></div>";
}

/* ------------------------------- wiring ---------------------------------- */
function evVal(sel) { const el = document.querySelector(sel); return el ? el.value : ""; }
function evSave(kind) {
  /* the store keeps one business dataset per company; every write is flushed so a
     reload shows the same outbox and endpoints */
  DB.data[kind] = evList(kind);
  DB.flush();
}
/* One attempt through the seam: the request really goes out, and what comes back
   (a status, or the browser's own refusal) is what gets recorded. Nothing is
   marked delivered that the endpoint did not accept. */
function evAttempt(d, cb) {
  const ep = evEp(d.epId);
  if (!ep) { if (cb) cb(false); return; }
  const finish = function (ok, err) {
    const box = evBox();
    const i = box.findIndex(function (x) { return x.id === d.id; });
    if (i > -1) {
      box[i] = EVTX.attempt(box[i], ok, err, new Date().toISOString());
      DB.data.outbox = box;
      DB.flush();
    }
    if (cb) cb(ok);
  };
  if (typeof API !== "undefined" && typeof API.deliverWebhook === "function") {
    API.deliverWebhook(ep, d.body, d.sig)
      .then(function (r) { finish(!!(r && r.ok), (r && r.error) || ""); })
      .catch(function (e) { finish(false, String((e && e.message) || e)); });
  } else finish(false, "WEBHOOK_DELIVERY_NEEDS_A_SERVER");
}
document.addEventListener("change", function (e) {
  if (e.target && e.target.id === "evt_mod") { UI.evtMod = e.target.value; renderPage(); }
});
document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el || String(el.dataset.act).indexOf("evt-") !== 0) return;
  const act = el.dataset.act;
  e.preventDefault();
  if (act === "evt-new-ep") { UI.evtEpDraft = true; renderPage(); return; }
  if (act === "evt-cancel-ep") { UI.evtEpDraft = false; renderPage(); return; }
  if (act === "evt-add-ep") {
    const ep = { id: evNewId("ep"), name: evVal("#ev_name"), url: evVal("#ev_url"), secret: evVal("#ev_secret"), module: evVal("#ev_mod"), action: evVal("#ev_act"), on: true, created: new Date().toISOString() };
    const bad = EVTX.endpointProblem(ep);
    if (bad) { toast(ev("needEp"), "err"); return; }
    evEps().push(ep); evSave("evtEps");
    UI.evtEpDraft = false; toast(ev("saved"), "ok"); renderPage(); return;
  }
  if (act === "evt-del-ep") {
    DB.data.evtEps = evEps().filter(function (x) { return x.id !== el.dataset.id; });
    DB.data.evtRules = evRules().filter(function (r) { return r.epId !== el.dataset.id; });
    evSave("evtEps"); toast(ev("del"), "ok"); renderPage(); return;
  }
  if (act === "evt-new-rule") { UI.evtRuleDraft = true; renderPage(); return; }
  if (act === "evt-cancel-rule") { UI.evtRuleDraft = false; renderPage(); return; }
  if (act === "evt-add-rule") {
    const r = { id: evNewId("rl"), name: evVal("#evr_name"), epId: evVal("#evr_ep"), wfId: evVal("#evr_wf"), module: evVal("#evr_mod"), action: "", on: true };
    const bad = EVTX.ruleProblem(r);
    if (bad) { toast(bad === "wf" ? ev("noWf") : ev("saved"), "err"); return; }
    evRules().push(r); evSave("evtRules");
    UI.evtRuleDraft = false; toast(ev("saved"), "ok"); renderPage(); return;
  }
  if (act === "evt-del-rule") {
    DB.data.evtRules = evRules().filter(function (x) { return x.id !== el.dataset.id; });
    evSave("evtRules"); toast(ev("del"), "ok"); renderPage(); return;
  }
  if (act === "evt-queue") {
    /* one delivery per event per endpoint, so pressing twice does not duplicate */
    const evs = evEvents().slice(-60);
    const box = evBox();
    const subs = evEps().filter(function (x) { return x.on !== false; });
    const pairs = EVTX.fanout(evs, subs);
    const now = new Date().toISOString();
    let added = 0;
    pairs.forEach(function (p) {
      const ep = evEp(p.epId);
      if (!ep) return;
      if (box.some(function (d) { return d.epId === ep.id && d.evId === p.ev.id; })) return;
      box.push(EVTX.delivery(p.ev, ep, now));
      added++;
    });
    evSave("outbox");
    toast(added + " " + ev("queuedN"), added ? "ok" : "warn");
    renderPage(); return;
  }
  if (act === "evt-try-ep" || act === "evt-try-due") {
    const id = el.dataset.id;
    const now = new Date().toISOString();
    const mine = evBox().filter(function (d) { return id ? d.epId === id : EVTX.due(d, now); });
    if (!mine.length) { toast(ev("obEmpty"), "err"); return; }
    let left = mine.length, got = 0;
    mine.forEach(function (d) {
      evAttempt(d, function (ok) {
        if (ok) got++;
        if (--left === 0) { toast(got + " / " + mine.length + " " + ev("delivered"), got ? "ok" : "warn"); renderPage(); }
      });
    });
    return;
  }
  if (act === "evt-local-ep") {
    /* the local receiver proves the payload and the signature without a network */
    const ep = evEp(el.dataset.id);
    if (!ep) return;
    const mine = evBox().filter(function (d) { return d.epId === ep.id && d.status !== "delivered"; });
    if (!mine.length) { toast(ev("obEmpty"), "err"); return; }
    const d = mine[mine.length - 1];
    const res = EVTX.receive(ep, d.body, d.sig);
    const log = evRecvLog();
    log.push({ at: new Date().toISOString(), epId: ep.id, ok: res.ok, reason: res.reason || "", type: res.type || "" });
    DB.data.recvLog = log.slice(-50);
    if (res.ok) {
      const box = evBox();
      const i = box.findIndex(function (x) { return x.id === d.id; });
      if (i > -1) { box[i] = EVTX.attempt(box[i], true, "", new Date().toISOString()); box[i].local = true; }
      evSave("outbox");
      toast(ev("localOk"), "ok");
    } else {
      toast(ev("localBad") + " · " + ev("r_" + res.reason), "err");
    }
    renderPage(); return;
  }
  if (act === "evt-verify") {
    const evs = evEvents();
    UI.evtVerify = EVTX.verify(evs);
    toast(UI.evtVerify.ok ? ev("verifyOk") : ev("verifyBad") + " #" + UI.evtVerify.at, UI.evtVerify.ok ? "ok" : "err");
    renderPage(); return;
  }
  if (act === "evt-link") {
    const eps = evEps();
    const sel = document.getElementById("ev_link_ep");
    const ep = eps.filter(function (x) { return x.id === (sel && sel.value); })[0] || eps[0];
    if (!ep) { toast(ev("linkNone"), "err"); return; }
    const evs = evEvents();
    const evt = evs[0] || { id: "ev_link_" + Date.now(), type: "platform.events.test", at: new Date().toISOString(), seq: 0, ref: "", f: "" };
    UI.evtLink = EVTX.inboundLink(location.href.split(/[?#]/)[0], ep, evt);
    renderPage(); return;
  }
  if (act === "evt-link-copy") {
    const box = document.getElementById("ev_link");
    if (box) { box.focus(); box.select(); }
    const done = function () { toast(ev("linkCopy"), "ok"); };
    if (navigator.clipboard && navigator.clipboard.writeText && box) navigator.clipboard.writeText(box.value).then(done, function () {});
    return;
  }
  if (act === "evt-recv") {
    UI.evtIn = evVal("#ev_in");
    const res = EVTX.inbound(UI.evtIn);
    if (!res.ok) {
      UI.evtInResult = { ok: false, reason: res.reason, routed: 0 };
      const log = evIns(); log.push({ at: new Date().toISOString(), ok: false, reason: res.reason, type: "", routed: 0 });
      DB.data.evtIn = log.slice(-50); DB.flush();
      toast(ev("inBad") + " · " + ev("r_" + res.reason), "err");
      renderPage(); return;
    }
    const hits = EVTX.route(res.event, evRules());
    const log = evIns();
    log.push({ at: res.event.at, ok: true, reason: "", type: res.event.type, routed: hits.length });
    DB.data.evtIn = log.slice(-50);
    UI.evtInResult = { ok: true, reason: "", routed: hits.length };
    DB.flush();
    hits.forEach(function (r) { evFireRule(r, res.event); });
    toast(ev("inOk") + " · " + hits.length + " " + ev("routedL"), "ok");
    renderPage(); return;
  }
  if (act === "evt-fire") {
    const r = evRules().find(function (x) { return x.id === el.dataset.id; });
    if (r) evFireRule(r, null);
    return;
  }
});

/* A rule starts the workflow it names on the first record of that workflow's target,
   through the same engine the workflow screen uses. The workflow bundle loads on
   demand, because it is not part of this one. */
function evFireRule(rule, evObj) {
  loadBundle("workflow", function () {
    if (typeof WFX === "undefined" || typeof wfApply !== "function") { toast(ev("needWf"), "err"); return; }
    const def = (DB.data.workflows || []).find(function (d) { return d.id === rule.wfId; });
    if (!def) { toast(ev("noWf"), "err"); return; }
    const rec = (DB.data[def.target] || [])[0];
    if (!rec) { toast(ev("noRec"), "err"); return; }
    const run = WFX.run(def, rec, todayISO());
    run.trigger = "event";
    if (evObj) run.eventType = evObj.type;
    const runs = DB.data.wfRuns || []; runs.push(run); DB.data.wfRuns = runs.slice(-100);
    wfApply(run);
    const fires = evList("evtFires");
    fires.push({ at: new Date().toISOString(), ruleId: rule.id, runId: run.id, type: evObj ? evObj.type : "" });
    DB.data.evtFires = fires.slice(-100);
    DB.flush();
    toast(ev("fired"), "ok");
    renderPage();
  });
}
